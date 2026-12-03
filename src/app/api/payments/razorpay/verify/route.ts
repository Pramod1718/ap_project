import { NextResponse } from "next/server";

// PocketMart currently supports in-store counter payment only.
// The legacy online payment endpoints are intentionally disabled.
export async function POST() {
  return NextResponse.json(
    { error: "Online checkout is disabled. Please complete shopping and pay at the store counter." },
    { status: 410 }
  );
}
