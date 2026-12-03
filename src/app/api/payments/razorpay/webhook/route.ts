
import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  try {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    const signature = request.headers.get("x-razorpay-signature");
    const contentLength = Number(request.headers.get("content-length") ?? 0);

    if (contentLength > 64 * 1024) {
      return NextResponse.json(
        { error: "Webhook payload is too large." },
        { status: 413 }
      );
    }

    if (!webhookSecret || !signature || !/^[a-f0-9]{64}$/i.test(signature)) {
      return NextResponse.json(
        { error: "Webhook authentication failed." },
        { status: 401 }
      );
    }

    const rawBody = await request.text();

    if (new TextEncoder().encode(rawBody).byteLength > 64 * 1024) {
      return NextResponse.json(
        { error: "Webhook payload is too large." },
        { status: 413 }
      );
    }

    const expectedSignature = crypto
      .createHmac("sha256", webhookSecret)
      .update(rawBody)
      .digest("hex");

    const received = Buffer.from(signature, "hex");
    const expected = Buffer.from(expectedSignature, "hex");

    if (
      received.length !== expected.length ||
      !crypto.timingSafeEqual(received, expected)
    ) {
      return NextResponse.json(
        { error: "Invalid webhook signature." },
        { status: 401 }
      );
    }

    let event: unknown;
    try {
      event = JSON.parse(rawBody) as unknown;
    } catch {
      return NextResponse.json(
        { error: "Invalid webhook payload." },
        { status: 400 }
      );
    }

    if (
      typeof event !== "object" ||
      event === null ||
      Array.isArray(event)
    ) {
      return NextResponse.json(
        { error: "Invalid webhook payload." },
        { status: 400 }
      );
    }

    const webhookEvent = event as {
      event?: unknown;
      payload?: {
        payment?: {
          entity?: {
            id?: unknown;
            order_id?: unknown;
            status?: unknown;
            amount?: unknown;
            currency?: unknown;
            method?: unknown;
          };
        };
      };
    };

    if (
      webhookEvent.event !== "payment.captured" &&
      webhookEvent.event !== "payment.failed"
    ) {
      return NextResponse.json({ received: true });
    }

    const paymentData = webhookEvent.payload?.payment?.entity;

    if (
      typeof paymentData?.id !== "string" ||
      typeof paymentData?.order_id !== "string" ||
      typeof paymentData?.status !== "string" ||
      !["captured", "failed"].includes(paymentData.status)
    ) {
      return NextResponse.json(
        { error: "Invalid payment event." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();

    const { data: payment, error: paymentError } = await admin
      .from("payments")
      .select("id, bill_id, amount, currency, status")
      .eq("provider", "razorpay")
      .eq("provider_order_id", paymentData.order_id)
      .eq("payment_channel", "online")
      .maybeSingle();

    if (paymentError || !payment) {
      console.error("Webhook payment lookup failed:", paymentError);

      return NextResponse.json(
        { error: "Matching payment record not found." },
        { status: 404 }
      );
    }

    if (webhookEvent.event === "payment.failed") {
      return NextResponse.json({ received: true });
    }

    if (
      Math.round(Number(payment.amount) * 100) !== paymentData.amount ||
      payment.currency !== paymentData.currency
    ) {
      return NextResponse.json(
        { error: "Payment amount or currency mismatch." },
        { status: 400 }
      );
    }

    const method =
      paymentData.method === "upi" ? "upi" :
      paymentData.method === "card" ? "card" :
      paymentData.method === "netbanking" ? "netbanking" :
      null;

    if (!method) {
      return NextResponse.json(
        { error: "Unsupported payment method." },
        { status: 400 }
      );
    }

    const { data, error } = await admin.rpc(
      "confirm_razorpay_payment",
      {
        p_payment_id: payment.id,
        p_provider_order_id: paymentData.order_id,
        p_provider_payment_id: paymentData.id,
        p_payment_method: method,
      }
    );

    if (error || !data?.success) {
      console.error("Webhook confirmation failed:", error);

      return NextResponse.json(
        { error: "Payment confirmation failed." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      received: true,
      success: true,
    });
  } catch (error) {
    console.error("Razorpay webhook error:", error);

    return NextResponse.json(
      { error: "Unable to process webhook." },
      { status: 500 }
    );
  }
}
