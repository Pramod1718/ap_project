
import { NextResponse } from "next/server";
import Razorpay from "razorpay";
import crypto from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { enforceUserRateLimit } from "@/lib/security/rate-limit";

export async function POST(request: Request) {
  try {
    // 1. Authenticate customer.
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Please log in to continue." },
        { status: 401 }
      );
    }

    const limit = await enforceUserRateLimit(supabase, "payments:razorpay-verify", 10, 300);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: limit.unavailable ? "Security service temporarily unavailable." : "Too many verification attempts. Please wait before trying again." },
        { status: limit.unavailable ? 503 : 429, headers: { "Retry-After": "300" } }
      );
    }

    // 2. Validate request fields.
    const body = await request.json();

    const orderId =
      typeof body.razorpay_order_id === "string"
        ? body.razorpay_order_id.trim()
        : "";

    const paymentId =
      typeof body.razorpay_payment_id === "string"
        ? body.razorpay_payment_id.trim()
        : "";

    const signature =
      typeof body.razorpay_signature === "string"
        ? body.razorpay_signature.trim()
        : "";

    const billId =
      typeof body.billId === "string" ? body.billId.trim() : "";

    if (!orderId || !paymentId || !signature || !billId) {
      return NextResponse.json(
        { error: "Payment verification details are incomplete." },
        { status: 400 }
      );
    }

    // 3. Verify bill ownership.
    const { data: bill, error: billError } = await supabase
      .from("bills")
      .select("id, customer_id, status")
      .eq("id", billId)
      .eq("customer_id", user.id)
      .maybeSingle();

    if (billError || !bill) {
      return NextResponse.json(
        { error: "Bill not found or access denied." },
        { status: 404 }
      );
    }

    const admin = createAdminClient();

    // 4. Find the matching pending payment.
    const { data: payment, error: paymentError } = await admin
      .from("payments")
      .select("id, bill_id, amount, currency, status, provider_order_id")
      .eq("bill_id", bill.id)
      .eq("provider", "razorpay")
      .eq("provider_order_id", orderId)
      .maybeSingle();

    if (paymentError || !payment) {
      return NextResponse.json(
        { error: "Matching payment order not found." },
        { status: 404 }
      );
    }

    // 5. Verify Razorpay signature.
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    const keyId = process.env.RAZORPAY_KEY_ID;

    if (!keySecret || !keyId) {
      return NextResponse.json(
        { error: "Payment service is not configured." },
        { status: 500 }
      );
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
      return NextResponse.json(
        { error: "Payment signature verification failed." },
        { status: 400 }
      );
    }

    // 6. Confirm payment directly with Razorpay.
    const razorpay = new Razorpay({
      key_id: keyId,
      key_secret: keySecret,
    });

    const razorpayPayment = await razorpay.payments.fetch(paymentId);

    if (
      razorpayPayment.order_id !== orderId ||
      razorpayPayment.status !== "captured" ||
      razorpayPayment.amount !== Math.round(Number(payment.amount) * 100) ||
      razorpayPayment.currency !== payment.currency
    ) {
      return NextResponse.json(
        { error: "Payment details could not be confirmed." },
        { status: 400 }
      );
    }

    const method = razorpayPayment.method;

    const paymentMethod =
      method === "upi"
        ? "upi"
        : method === "card"
          ? "card"
          : method === "netbanking"
            ? "netbanking"
            : null;

    if (!paymentMethod) {
      return NextResponse.json(
        { error: "This payment method is not supported." },
        { status: 400 }
      );
    }

    // 7. Atomically confirm payment and bill in Supabase.
    const { data: confirmation, error: confirmationError } =
      await admin.rpc("confirm_razorpay_payment", {
        p_payment_id: payment.id,
        p_provider_order_id: orderId,
        p_provider_payment_id: paymentId,
        p_payment_method: paymentMethod,
      });

    if (confirmationError || !confirmation?.success) {
      console.error("Payment confirmation failed:", confirmationError);

      return NextResponse.json(
        { error: "Payment was received but confirmation is pending. Please contact support." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Payment verified successfully.",
      billId: bill.id,
    });
  } catch (error) {
    console.error("Razorpay verification failed:", error);

    return NextResponse.json(
      { error: "Unable to verify payment." },
      { status: 500 }
    );
  }
}
