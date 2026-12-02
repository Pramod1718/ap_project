import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { enforceUserRateLimit } from "@/lib/security/rate-limit";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { connected: false, message: "Authentication required." },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  const limit = await enforceUserRateLimit(supabase, "system:supabase-check", 20, 60);
  if (!limit.allowed) {
    return NextResponse.json(
      { connected: false, message: limit.unavailable ? "Security service temporarily unavailable." : "Too many requests." },
      {
        status: limit.unavailable ? 503 : 429,
        headers: { "Cache-Control": "no-store", "Retry-After": "60" },
      }
    );
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) {
    return NextResponse.json(
      { connected: false, message: "Environment variables missing." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const normalizedUrl = url.endsWith("/") ? url.slice(0, -1) : url;
    const response = await fetch(
      `${normalizedUrl}/auth/v1/settings`,
      {
        headers: { apikey: key },
        cache: "no-store",
      }
    );

    if (!response.ok) {
      return NextResponse.json(
        {
          connected: false,
          status: response.status,
          message: "Supabase connection test failed.",
        },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    return NextResponse.json(
      { connected: true, message: "PocketMart successfully connected to Supabase!" },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      { connected: false, message: "Could not reach Supabase." },
      { headers: { "Cache-Control": "no-store" } }
    );
  }
}
