import { NextResponse, type NextRequest } from "next/server";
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
  if (origin) {
    try {
      return new URL(origin).origin === new URL(request.url).origin;
    } catch {
      return false;
    }
  }

  return request.headers.get("sec-fetch-site") === "same-origin";
}

export async function GET(request: NextRequest) {
  if (!isSameOrigin(request)) {
    return json({ error: "Request could not be verified." }, 403);
  }

  const billId = request.nextUrl.searchParams.get("billId");
  if (!billId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(billId)) {
    return json({ error: "A valid bill is required." }, 400);
  }

  try {
    const supabase = await createClient();
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) {
      return json({ error: "Please sign in to check payment status." }, 401);
    }

    const admin = createAdminClient();
    const { data: bill, error: billError } = await admin
      .from("bills")
      .select("id,status")
      .eq("id", billId)
      .eq("customer_id", authData.user.id)
      .maybeSingle();

    if (billError || !bill) {
      return json({ error: "Bill not found for this customer." }, 404);
    }

    const { data: payment, error: paymentError } = await admin
      .from("payments")
      .select("status")
      .eq("bill_id", bill.id)
      .eq("provider", "razorpay")
      .eq("payment_channel", "online")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (paymentError) {
      return json({ error: "Payment status could not be loaded." }, 500);
    }

    return json({
      billStatus: bill.status,
      paymentStatus: payment?.status ?? "not_started",
      status: bill.status === "paid" ? "paid" : payment?.status ?? "not_started",
    });
  } catch (error) {
    console.error("Razorpay status lookup failed:", error);
    return json({ error: "Payment status is temporarily unavailable." }, 500);
  }
}
