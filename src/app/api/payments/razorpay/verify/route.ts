import { NextResponse } from "next/server";
import crypto from "node:crypto";
import Razorpay from "razorpay";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

function isSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: "Request could not be verified." }, { status: 403 });
  }

  const contentLength = Number(request.headers.get("content-length") || "0");
  if (Number.isFinite(contentLength) && contentLength > 16 * 1024) {
    return NextResponse.json({ error: "Request is too large." }, { status: 413 });
  }

  try {
    const supabase = await createServerClient();
    const { data: authData, error: authError } = await supabase.auth.getUser();

    if (authError || !authData.user) {
      return NextResponse.json({ error: "Please sign in to continue." }, { status: 401 });
    }

    const { data: rateLimitAllowed, error: rateLimitError } = await supabase.rpc(
      "consume_api_rate_limit",
      { p_action: "payments:razorpay-verify" }
    );

    if (rateLimitError) {
      console.error("Payment rate-limit check failed:", rateLimitError);
      return NextResponse.json({ error: "Payment service is temporarily unavailable." }, { status: 503 });
    }

    if (!rateLimitAllowed) {
      return NextResponse.json(
        { error: "Too many payment requests. Please wait a moment and try again." },
        { status: 429, headers: { "Retry-After": "60" } }
      );
    }

    const body = await request.json().catch(() => null);
    const billId = typeof body?.billId === "string" ? body.billId : "";
    const orderId = typeof body?.razorpay_order_id === "string" ? body.razorpay_order_id : "";
    const paymentId = typeof body?.razorpay_payment_id === "string" ? body.razorpay_payment_id : "";
    const signature = typeof body?.razorpay_signature === "string" ? body.razorpay_signature : "";

    if (!billId || !orderId || !paymentId || !/^[a-f0-9]{64}$/i.test(signature)) {
      return NextResponse.json({ error: "Payment verification details are incomplete." }, { status: 400 });
    }

    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (!keyId || !keySecret) {
      return NextResponse.json({ error: "Payment verification is not configured." }, { status: 503 });
    }

    const expectedSignature = crypto
      .createHmac("sha256", keySecret)
      .update(`${orderId}|${paymentId}`)
      .digest("hex");
    const receivedBuffer = Buffer.from(signature, "hex");
    const expectedBuffer = Buffer.from(expectedSignature, "hex");

    if (
      receivedBuffer.length !== expectedBuffer.length ||
      !crypto.timingSafeEqual(receivedBuffer, expectedBuffer)
    ) {
      return NextResponse.json({ error: "Payment signature verification failed." }, { status: 400 });
    }

    const admin = createAdminClient();
    const { data: bill, error: billError } = await admin
      .from("bills")
      .select("id, customer_id, total_amount, currency, status")
      .eq("id", billId)
      .eq("customer_id", authData.user.id)
      .maybeSingle();

    if (billError || !bill) {
      return NextResponse.json({ error: "Bill not found." }, { status: 404 });
    }

    const { data: payment, error: paymentError } = await admin
      .from("payments")
      .select("id, bill_id, amount, currency, status")
      .eq("bill_id", bill.id)
      .eq("provider", "razorpay")
      .eq("provider_order_id", orderId)
      .eq("payment_channel", "online")
      .maybeSingle();

    if (paymentError || !payment) {
      return NextResponse.json({ error: "The payment order does not match this bill." }, { status: 404 });
    }

    if (payment.status === "success" && bill.status === "paid") {
      return NextResponse.json({ success: true, alreadyProcessed: true });
    }

    if (payment.status !== "pending" || bill.status !== "pending") {
      return NextResponse.json({ error: "This bill is no longer awaiting payment." }, { status: 409 });
    }

    const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
    const providerPayment = await razorpay.payments.fetch(paymentId);
    const expectedAmount = Math.round(Number(payment.amount) * 100);

    if (
      providerPayment.order_id !== orderId ||
      providerPayment.amount !== expectedAmount ||
      providerPayment.currency !== payment.currency ||
      providerPayment.currency !== "INR" ||
      Math.round(Number(bill.total_amount) * 100) !== expectedAmount
    ) {
      return NextResponse.json({ error: "The payment details do not match the bill." }, { status: 400 });
    }

    if (providerPayment.status !== "captured") {
      return NextResponse.json({
        success: false,
        pending: true,
        message: "Payment is awaiting capture confirmation. Please do not pay again.",
      }, { status: 202 });
    }

    const method = providerPayment.method;
    if (method !== "upi" && method !== "card" && method !== "netbanking") {
      return NextResponse.json({ error: "This payment method is not supported for this checkout." }, { status: 400 });
    }

    const { data, error } = await admin.rpc("confirm_razorpay_payment", {
      p_payment_id: payment.id,
      p_provider_order_id: orderId,
      p_provider_payment_id: paymentId,
      p_payment_method: method,
    });

    if (error || !data?.success) {
      console.error("Razorpay payment confirmation failed:", error);
      return NextResponse.json({
        success: false,
        pending: true,
        error: "Payment received but confirmation is still processing. Please do not pay again.",
      }, { status: 202 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Razorpay payment verification route error:", error);
    return NextResponse.json({
      success: false,
      pending: true,
      error: "Payment status could not be confirmed. Please do not pay again.",
    }, { status: 202 });
  }
}
