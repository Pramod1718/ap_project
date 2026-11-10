import { NextResponse } from "next/server";

export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) {
    return NextResponse.json(
      { connected: false, message: "Environment variables missing." },
      { status: 500 }
    );
  }

  try {
    const response = await fetch(
      `${url.replace(/\/$/, "")}/auth/v1/settings`,
      {
        headers: {
          apikey: key,
        },
        cache: "no-store",
      }
    );

    if (!response.ok) {
      return NextResponse.json({
        connected: false,
        status: response.status,
        message: "Supabase connection test failed.",
      });
    }

    return NextResponse.json({
      connected: true,
      message: "PocketMart successfully connected to Supabase!",
    });
  } catch {
    return NextResponse.json({
      connected: false,
      message: "Could not reach Supabase.",
    });
  }
}