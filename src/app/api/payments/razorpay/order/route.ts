import { NextResponse } from "next/server";
import Razorpay from "razorpay";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

type PaymentMethod = "upi" | "card";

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
      { p_action: "payments:razorpay-order" }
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
    const paymentMethod = body?.paymentMethod;

    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(billId) ||
      !["upi", "card"].includes(paymentMethod)
    ) {
      return NextResponse.json({ error: "A valid bill and payment method are required." }, { status: 400 });
    }

    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (!keyId || !keySecret) {
      console.error("Razorpay server credentials are not configured.");
      return NextResponse.json({ error: "Online payment is not configured yet. You can still pay at the store counter." }, { status: 503 });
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

    if (bill.status !== "pending") {
      return NextResponse.json({ error: "This bill is no longer awaiting payment." }, { status: 409 });
    }

    const amount = Math.round(Number(bill.total_amount) * 100);
    const currency = bill.currency || "INR";

    if (!Number.isSafeInteger(amount) || amount <= 0 || currency !== "INR") {
      return NextResponse.json({ error: "This bill cannot be paid online. Please pay at the counter." }, { status: 400 });
    }

    const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });

    const { data: existingPayment, error: existingError } = await admin
      .from("payments")
      .select("id, amount, currency, provider_order_id, status")
      .eq("bill_id", bill.id)
      .eq("provider", "razorpay")
      .eq("payment_channel", "online")
      .eq("status", "pending")
      .maybeSingle();

    if (existingError) {
      console.error("Pending payment lookup failed:", existingError);
      return NextResponse.json({ error: "Could not prepare payment. Please try again." }, { status: 500 });
    }

    let paymentId = existingPayment?.id;

    if (existingPayment) {
      if (
        Math.round(Number(existingPayment.amount) * 100) !== amount ||
        existingPayment.currency !== currency
      ) {
        return NextResponse.json({ error: "The saved payment amount does not match this bill." }, { status: 409 });
      }

      const { error: methodError } = await admin
        .from("payments")
        .update({ payment_method: paymentMethod })
        .eq("id", existingPayment.id)
        .eq("status", "pending");

      if (methodError) {
        console.error("Payment method update failed:", methodError);
        return NextResponse.json({ error: "Could not prepare payment. Please try again." }, { status: 500 });
      }

      if (existingPayment.provider_order_id) {
        return NextResponse.json({
          keyId,
          orderId: existingPayment.provider_order_id,
          amount,
          currency,
        });
      }
    } else {
      const { data: newPayment, error: insertError } = await admin
        .from("payments")
        .insert({
          bill_id: bill.id,
          amount: Number(bill.total_amount),
          currency,
          payment_method: paymentMethod as PaymentMethod,
          provider: "razorpay",
          status: "pending",
          payment_channel: "online",
        })
        .select("id")
        .single();

      if (insertError || !newPayment) {
        console.error("Payment record creation failed:", insertError);
        return NextResponse.json({ error: "Could not prepare payment. Please try again." }, { status: 500 });
      }

      paymentId = newPayment.id;
    }

    if (!paymentId) {
      return NextResponse.json({ error: "Could not prepare payment. Please try again." }, { status: 500 });
    }

    try {
      const order = await razorpay.orders.create({
        amount,
        currency,
        receipt: `pm_${bill.id.replace(/-/g, "").slice(0, 32)}`,
        notes: {
          bill_id: bill.id,
          payment_id: paymentId,
        },
      });

      const { error: updateError } = await admin
        .from("payments")
        .update({ provider_order_id: order.id })
        .eq("id", paymentId)
        .eq("status", "pending");

      if (updateError) {
        console.error("Razorpay order mapping failed:", updateError);
        await admin
          .from("payments")
          .update({ status: "failed" })
          .eq("id", paymentId)
          .eq("status", "pending");
        return NextResponse.json({ error: "The payment order could not be linked to your bill. You can use the counter payment option." }, { status: 500 });
      }

      return NextResponse.json({
        keyId,
        orderId: order.id,
        amount,
        currency,
      });
    } catch (error) {
      console.error("Razorpay order creation failed:", error);
      await admin
        .from("payments")
        .update({ status: "failed" })
        .eq("id", paymentId)
        .eq("status", "pending");

      return NextResponse.json({ error: "Razorpay could not create the payment order. You can retry or pay at the counter." }, { status: 502 });
    }
  } catch (error) {
    console.error("Online payment order route error:", error);
    return NextResponse.json({ error: "Unable to start online payment." }, { status: 500 });
  }
}
