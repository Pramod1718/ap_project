import { NextResponse, type NextRequest } from "next/server";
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

function validUuid(value: unknown): value is string {
  return typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) {
    return json({ error: "Request could not be verified." }, 403);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid request body." }, 400);
  }

  const billId = typeof body === "object" && body !== null && !Array.isArray(body)
    ? (body as Record<string, unknown>).billId
    : null;

  if (!validUuid(billId)) {
    return json({ error: "A valid bill is required." }, 400);
  }

  try {
    const supabase = await createClient();
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) {
      return json({ error: "Please sign in before paying." }, 401);
    }

    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) {
      return json({ error: "Online payments are not configured yet. Please use Pay at Counter." }, 503);
    }

    const admin = createAdminClient();
    const { data: bill, error: billError } = await admin
      .from("bills")
      .select("id,bill_number,cart_id,customer_id,total_amount,currency,status")
      .eq("id", billId)
      .eq("customer_id", authData.user.id)
      .maybeSingle();

    if (billError || !bill) {
      return json({ error: "Bill not found for this customer." }, 404);
    }
    if (bill.status !== "pending") {
      return json({ error: "This bill is no longer awaiting payment." }, 409);
    }
    if (bill.currency !== "INR") {
      return json({ error: "Only INR payments are supported." }, 400);
    }

    const { data: cart, error: cartError } = await admin
      .from("carts")
      .select("id,status,shopping_session_id")
      .eq("id", bill.cart_id)
      .maybeSingle();

    if (cartError || !cart || cart.status !== "active") {
      return json({ error: "The shopping cart is no longer active." }, 409);
    }

    const { data: session, error: sessionError } = await admin
      .from("shopping_sessions")
      .select("id,customer_id,status")
      .eq("id", cart.shopping_session_id)
      .maybeSingle();

    if (sessionError || !session || session.customer_id !== authData.user.id || session.status !== "active") {
      return json({ error: "This shopping session is not available for payment." }, 403);
    }

    const { data: cartItems, error: itemsError } = await admin
      .from("cart_items")
      .select("id")
      .eq("cart_id", cart.id);

    if (itemsError || !cartItems?.length) {
      return json({ error: "No verified products were found for this bill." }, 409);
    }

    const cartItemIds = cartItems.map((item) => item.id);
    const { data: tasks, error: tasksError } = await admin
      .from("staff_tasks")
      .select("cart_item_id,customer_id,status")
      .in("cart_item_id", cartItemIds)
      .neq("status", "cancelled");

    if (tasksError) {
      return json({ error: "Collection verification could not be checked." }, 500);
    }

    const verifiedItems = new Set(
      (tasks ?? [])
        .filter((task) => task.status === "verified" && task.customer_id === authData.user.id)
        .map((task) => task.cart_item_id)
    );
    if (
      (tasks ?? []).length !== cartItemIds.length ||
      verifiedItems.size !== cartItemIds.length ||
      cartItemIds.some((id) => !verifiedItems.has(id))
    ) {
      return json({ error: "Every product must be scanned and verified by staff before online payment." }, 409);
    }

    const amount = Math.round(Number(bill.total_amount) * 100);
    if (!Number.isSafeInteger(amount) || amount <= 0) {
      return json({ error: "This bill has an invalid payment amount." }, 400);
    }

    const { data: existingPayment, error: existingError } = await admin
      .from("payments")
      .select("id,amount,currency,provider_order_id,status")
      .eq("bill_id", bill.id)
      .eq("provider", "razorpay")
      .eq("payment_channel", "online")
      .eq("status", "pending")
      .maybeSingle();

    if (existingError) {
      return json({ error: "Payment status could not be loaded." }, 500);
    }

    if (existingPayment?.provider_order_id) {
      if (
        Math.round(Number(existingPayment.amount) * 100) !== amount ||
        existingPayment.currency !== bill.currency
      ) {
        return json({ error: "The existing payment amount does not match this bill." }, 409);
      }

      return json({
        keyId,
        orderId: existingPayment.provider_order_id,
        amount,
        currency: bill.currency,
      });
    }

    const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
    const order = await razorpay.orders.create({
      amount,
      currency: bill.currency,
      receipt: `pm-${String(bill.bill_number)}-${bill.id.slice(0, 8)}`,
      payment: { capture: "automatic" },
      notes: {
        pocketmart_bill_id: bill.id,
        pocketmart_customer_id: authData.user.id,
      },
    });

    if (existingPayment) {
      const { error: updateError } = await admin
        .from("payments")
        .update({
          provider_order_id: order.id,
          payment_method: "razorpay",
        })
        .eq("id", existingPayment.id)
        .eq("status", "pending");

      if (updateError) {
        console.error("Razorpay payment row update failed:", updateError.message);
        return json({ error: "The payment order could not be saved. Please retry." }, 500);
      }
    } else {
      const { error: insertError } = await admin.from("payments").insert({
        bill_id: bill.id,
        amount: bill.total_amount,
        currency: bill.currency,
        payment_method: "razorpay",
        payment_channel: "online",
        provider: "razorpay",
        provider_order_id: order.id,
        status: "pending",
      });

      if (insertError) {
        const { data: racedPayment } = await admin
          .from("payments")
          .select("provider_order_id,amount,currency")
          .eq("bill_id", bill.id)
          .eq("provider", "razorpay")
          .eq("payment_channel", "online")
          .eq("status", "pending")
          .maybeSingle();

        if (!racedPayment?.provider_order_id) {
          console.error("Razorpay payment row insert failed:", insertError.message);
          return json({ error: "The payment order could not be saved. Please retry." }, 500);
        }

        return json({
          keyId,
          orderId: racedPayment.provider_order_id,
          amount: Math.round(Number(racedPayment.amount) * 100),
          currency: racedPayment.currency,
        });
      }
    }

    return json({
      keyId,
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
    });
  } catch (error) {
    console.error("Razorpay order creation failed:", error);
    return json({ error: "Could not start online payment. Please try again." }, 500);
  }
}
