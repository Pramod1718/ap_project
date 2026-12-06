import { NextResponse, type NextRequest } from "next/server";
import crypto from "node:crypto";
import Razorpay from "razorpay";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

function json(body: object, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

function isSameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!origin) return false;

  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

function safeEqualHex(left: string, right: string) {
  if (!/^[a-f0-9]{64}$/i.test(left) || !/^[a-f0-9]{64}$/i.test(right)) {
    return false;
  }

  const a = Buffer.from(left, "hex");
  const b = Buffer.from(right, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function paymentMethod(method: string | null | undefined) {
  if (method === "upi" || method === "card" || method === "netbanking") {
    return method;
  }
  return null;
}

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) {
    return json({ error: "Request could not be verified." }, 403);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid payment response." }, 400);
  }

  const input = typeof body === "object" && body !== null && !Array.isArray(body)
    ? body as Record<string, unknown>
    : {};
  const billId = typeof input.billId === "string" ? input.billId : "";
  const orderId = typeof input.razorpay_order_id === "string" ? input.razorpay_order_id : "";
  const paymentId = typeof input.razorpay_payment_id === "string" ? input.razorpay_payment_id : "";
  const signature = typeof input.razorpay_signature === "string" ? input.razorpay_signature : "";

  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(billId) ||
    !/^order_[A-Za-z0-9]+$/.test(orderId) ||
    !/^pay_[A-Za-z0-9]+$/.test(paymentId) ||
    !/^[a-f0-9]{64}$/i.test(signature)
  ) {
    return json({ error: "The payment response is incomplete." }, 400);
  }

  try {
    const supabase = await createClient();
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) {
      return json({ error: "Please sign in to verify this payment." }, 401);
    }

    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) {
      return json({ error: "Online payments are not configured yet." }, 503);
    }

    const expectedSignature = crypto
      .createHmac("sha256", keySecret)
      .update(`${orderId}|${paymentId}`)
      .digest("hex");

    if (!safeEqualHex(signature, expectedSignature)) {
      return json({ error: "Payment signature verification failed." }, 400);
    }

    const admin = createAdminClient();
    const { data: bill, error: billError } = await admin
      .from("bills")
      .select("id,customer_id,total_amount,currency,status")
      .eq("id", billId)
      .eq("customer_id", authData.user.id)
      .maybeSingle();

    if (billError || !bill) {
      return json({ error: "Bill not found for this customer." }, 404);
    }

    const { data: payment, error: paymentError } = await admin
      .from("payments")
      .select("id,bill_id,amount,currency,provider,provider_order_id,provider_payment_id,status,payment_channel")
      .eq("bill_id", bill.id)
      .eq("provider", "razorpay")
      .eq("provider_order_id", orderId)
      .eq("payment_channel", "online")
      .maybeSingle();

    if (paymentError || !payment) {
      return json({ error: "The matching payment order could not be found." }, 404);
    }

    if (payment.status === "success") {
      if (payment.provider_payment_id === paymentId && bill.status === "paid") {
        return json({ success: true, alreadyProcessed: true });
      }
      return json({ error: "This bill has already been paid or processed." }, 409);
    }

    if (payment.status !== "pending") {
      return json({ error: "This payment attempt is no longer active. Start a new payment attempt." }, 409);
    }

    const expectedAmount = Math.round(Number(bill.total_amount) * 100);
    if (
      Math.round(Number(payment.amount) * 100) !== expectedAmount ||
      payment.currency !== bill.currency
    ) {
      return json({ error: "The payment amount does not match the bill." }, 409);
    }

    const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
    const providerPayment = await razorpay.payments.fetch(paymentId);

    if (
      providerPayment.order_id !== orderId ||
      providerPayment.amount !== expectedAmount ||
      providerPayment.currency !== bill.currency
    ) {
      return json({ error: "Razorpay payment details do not match this bill." }, 409);
    }

    if (providerPayment.status === "failed") {
      await admin
        .from("payments")
        .update({ status: "failed", provider_payment_id: paymentId })
        .eq("id", payment.id)
        .eq("status", "pending");

      return json({ error: "The payment was not completed. You can start a new online payment." }, 402);
    }

    if (providerPayment.status !== "captured") {
      return json({
        success: false,
        pending: true,
        message: "Payment is awaiting final confirmation. Please do not pay again.",
      }, 202);
    }

    const method = paymentMethod(providerPayment.method);
    if (!method) {
      console.error("Unsupported captured Razorpay method:", providerPayment.method);
      return json({
        success: false,
        pending: true,
        message: "Payment was received and is being reconciled. Please do not pay again.",
      }, 202);
    }

    const { data, error } = await admin.rpc("confirm_razorpay_payment", {
      p_payment_id: payment.id,
      p_provider_order_id: orderId,
      p_provider_payment_id: paymentId,
      p_payment_method: method,
    });

    if (error || !data?.success) {
      console.error("Razorpay payment confirmation failed:", error?.message);
      return json({
        success: false,
        pending: true,
        message: "Payment was received but confirmation is still processing. Please do not pay again.",
      }, 202);
    }

    return json({ success: true, alreadyProcessed: Boolean(data.already_processed) });
  } catch (error) {
    console.error("Razorpay verification failed:", error);
    return json({
      success: false,
      pending: true,
      error: "Payment confirmation is pending. Please do not pay again.",
    }, 202);
  }
}
