import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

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
    return NextResponse.json({ error: "Request could not be verified." }, { status: 403 });
  }

  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || profile?.role !== "staff") {
    return NextResponse.json({ error: "Staff access required." }, { status: 403 });
  }

  const { data: allowed, error: limitError } = await supabase.rpc(
    "consume_api_rate_limit",
    { p_action: "staff:duty" }
  );
  if (limitError) {
    console.error("Staff duty rate-limit check failed:", limitError.message);
    return NextResponse.json({ error: "Staff duty schedule is temporarily unavailable." }, { status: 503 });
  }
  if (allowed !== true) {
    return NextResponse.json(
      { error: "Too many requests. Please wait before trying again." },
      { status: 429, headers: { "Retry-After": "60", "Cache-Control": "no-store" } }
    );
  }

  const { data, error: dutyError } = await supabase.rpc("get_my_active_staff_duty");
  if (dutyError) {
    return NextResponse.json({ error: "Staff duty schedule is unavailable. Contact an administrator." }, { status: 503 });
  }

  const active = Array.isArray(data) ? data[0] ?? null : data;
  return NextResponse.json(
    { duty: active?.duty ?? null, assignment: active },
    { headers: { "Cache-Control": "no-store" } }
  );
}
