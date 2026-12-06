
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next");

  if (code) {
    const supabase = await createClient();

    const { error } =
      await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      if (next === "/reset-password") {
        return NextResponse.redirect(
          `${origin}/reset-password`
        );
      }

      return NextResponse.redirect(`${origin}/`);
    }
  }

  if (next === "/reset-password") {
    return NextResponse.redirect(
      `${origin}/reset-password?error=recovery_failed`
    );
  }

  return NextResponse.redirect(
    `${origin}/login?error=confirmation_failed`
  );
}
