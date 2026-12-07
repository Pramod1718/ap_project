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
    return NextResponse.json({ connected: false, message: "Request could not be verified." }, { status: 403 });
  }

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ connected: false, message: "Sign in required." }, { status: 401 });
  }

  const { data: allowed, error: limitError } = await supabase.rpc(
    "consume_api_rate_limit",
    { p_action: "system:supabase-check" }
  );
  if (limitError) {
    console.error("Supabase health-check rate limit failed:", limitError.message);
    return NextResponse.json({ connected: false, message: "Health check is temporarily unavailable." }, { status: 503 });
  }
  if (allowed !== true) {
    return NextResponse.json(
      { connected: false, message: "Too many requests. Please wait before trying again." },
      { status: 429, headers: { "Retry-After": "60", "Cache-Control": "no-store" } }
    );
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) {
    return NextResponse.json(
      { connected: false, message: "Environment variables missing." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const response = await fetch(
      `${url.replace(/\/$/, "")}/auth/v1/settings`,
      {
        headers: { apikey: key },
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      }
    );

    if (!response.ok) {
      return NextResponse.json(
        { connected: false, message: "Supabase connection test failed." },
        { status: 503, headers: { "Cache-Control": "no-store" } }
      );
    }

    return NextResponse.json(
      { connected: true, message: "PocketMart successfully connected to Supabase." },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      { connected: false, message: "Could not reach Supabase." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
}
