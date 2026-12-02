
import { NextResponse } from "next/server";
import Razorpay from "razorpay";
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

    const limit = await enforceUserRateLimit(supabase, "payments:razorpay-order", 5, 60);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: limit.unavailable ? "Security service temporarily unavailable." : "Too many payment requests. Please wait before trying again." },
        { status: limit.unavailable ? 503 : 429, headers: { "Retry-After": "60" } }
      );
    }

    // 2. Accept only the bill ID from the browser.
    const body = await request.json();
    const billId =
      typeof body.billId === "string" ? body.billId.trim() : "";

    if (!billId) {
      return NextResponse.json(
        { error: "A valid bill ID is required." },
        { status: 400 }
      );
    }

    // 3. Verify bill ownership using the customer session.
    const { data: bill, error: billError } = await supabase
      .from("bills")
      .select("id, bill_number, customer_id, total_amount, currency, status")
      .eq("id", billId)
      .eq("customer_id", user.id)
      .maybeSingle();

    if (billError || !bill) {
      return NextResponse.json(
        { error: "Bill not found or access denied." },
        { status: 404 }
      );
    }

    if (bill.status !== "pending") {
      return NextResponse.json(
        { error: "This bill is not awaiting payment." },
        { status: 409 }
      );
    }

    const amountRupees = Number(bill.total_amount);
    const amountPaise = Math.round(amountRupees * 100);

    if (
      !Number.isFinite(amountRupees) ||
      !Number.isSafeInteger(amountPaise) ||
      amountPaise <= 0
    ) {
      return NextResponse.json(
        { error: "Invalid bill amount." },
        { status: 400 }
      );
    }

    if (bill.currency !== "INR") {
      return NextResponse.json(
        { error: "Unsupported bill currency." },
        { status: 400 }
      );
    }

    // 4. Check server-only credentials.
    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (!keyId || !keySecret) {
      console.error("Razorpay server credentials are missing.");

      return NextResponse.json(
        { error: "Payment service is not configured." },
        { status: 500 }
      );
    }

    const admin = createAdminClient();

    // 5. Reuse an existing pending Razorpay order, if available.
    const { data: existingPayment, error: existingError } =
      await admin
        .from("payments")
        .select("id, provider_order_id, amount, currency")
        .eq("bill_id", bill.id)
        .eq("provider", "razorpay")
        .eq("payment_channel", "online")
        .eq("status", "pending")
        .maybeSingle();

    if (existingError) {
      console.error("Pending payment lookup failed:", existingError);

      return NextResponse.json(
        { error: "Unable to check existing payment." },
        { status: 500 }
      );
    }

    if (existingPayment) {
      if (
        Number(existingPayment.amount) !== amountRupees ||
        existingPayment.currency !== "INR"
      ) {
        return NextResponse.json(
          { error: "Existing payment amount does not match this bill." },
          { status: 409 }
        );
      }

      if (existingPayment.provider_order_id) {
        return NextResponse.json({
          keyId,
          orderId: existingPayment.provider_order_id,
          amount: amountPaise,
          currency: "INR",
          billId: bill.id,
          billNumber: bill.bill_number,
        });
      }

    }

    const responseForOrder = (orderId: string) =>
      NextResponse.json({
        keyId,
        orderId,
        amount: amountPaise,
        currency: "INR",
        billId: bill.id,
        billNumber: bill.bill_number,
      });

    // 6. Create a new Razorpay order.
    const razorpay = new Razorpay({
      key_id: keyId,
      key_secret: keySecret,
    });

    const order = await razorpay.orders.create({
      amount: amountPaise,
      currency: "INR",
      receipt: `bill_${bill.bill_number}`,
      notes: {
        bill_id: bill.id,
        customer_id: user.id,
      },
    });

    // 7. Claim the order using the database's per-bill unique constraint.
    if (existingPayment) {
      const { data: claimedPayment, error: claimError } = await admin
        .from("payments")
        .update({ provider_order_id: order.id })
        .eq("id", existingPayment.id)
        .is("provider_order_id", null)
        .select("provider_order_id")
        .maybeSingle();

      if (claimError) {
        console.error("Pending payment order update failed:", claimError);
        return NextResponse.json(
          { error: "Unable to save payment order. Please try again." },
          { status: 500 }
        );
      }

      if (claimedPayment?.provider_order_id) {
        return responseForOrder(claimedPayment.provider_order_id);
      }

      const { data: concurrentPayment, error: concurrentLookupError } =
        await admin
          .from("payments")
          .select("provider_order_id, amount, currency")
          .eq("bill_id", bill.id)
          .eq("provider", "razorpay")
          .eq("payment_channel", "online")
          .eq("status", "pending")
          .maybeSingle();

      if (
        concurrentLookupError ||
        !concurrentPayment?.provider_order_id ||
        Number(concurrentPayment.amount) !== amountRupees ||
        concurrentPayment.currency !== "INR"
      ) {
        console.error(
          "Concurrent pending payment lookup failed:",
          concurrentLookupError
        );
        return NextResponse.json(
          { error: "Unable to confirm the pending payment order." },
          { status: 500 }
        );
      }

      return responseForOrder(concurrentPayment.provider_order_id);
    }

    const { error: insertError } = await admin.from("payments").insert({
        bill_id: bill.id,
        amount: amountRupees,
        currency: "INR",
        payment_method: "razorpay",
        payment_channel: "online",
        provider: "razorpay",
        provider_order_id: order.id,
        status: "pending",
      });

    if (insertError) {
      if (insertError.code === "23505") {
        const { data: concurrentPayment, error: concurrentLookupError } =
          await admin
            .from("payments")
            .select("provider_order_id, amount, currency")
            .eq("bill_id", bill.id)
            .eq("provider", "razorpay")
            .eq("payment_channel", "online")
            .eq("status", "pending")
            .maybeSingle();

        if (
          !concurrentLookupError &&
          concurrentPayment?.provider_order_id &&
          Number(concurrentPayment.amount) === amountRupees &&
          concurrentPayment.currency === "INR"
        ) {
          return responseForOrder(concurrentPayment.provider_order_id);
        }
      }

      console.error("Pending payment insert failed:", insertError);

      return NextResponse.json(
        { error: "Unable to save payment order. Please try again." },
        { status: 500 }
      );
    }

    // 8. Return checkout details.
    return responseForOrder(order.id);
  } catch (error) {
    console.error("Razorpay order creation failed:", error);

    return NextResponse.json(
      { error: "Unable to create payment order." },
      { status: 500 }
    );
  }
}
