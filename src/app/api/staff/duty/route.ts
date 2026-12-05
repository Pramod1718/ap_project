import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (profile?.role !== "staff") return NextResponse.json({ error: "Staff access required." }, { status: 403 });
  const { data, error: dutyError } = await supabase.rpc("get_my_active_staff_duty");
  if (dutyError) return NextResponse.json({ error: "Staff duty schedule is unavailable. Contact an administrator." }, { status: 503 });
  const active = Array.isArray(data) ? data[0] ?? null : data;
  return NextResponse.json({ duty: active?.duty ?? null, assignment: active }, { headers: { "Cache-Control": "no-store" } });
}
