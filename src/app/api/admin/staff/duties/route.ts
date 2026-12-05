import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdminAuthorization } from "@/lib/supabase/admin-auth";

const json = (body: object, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
function sameOrigin(request: NextRequest) {
  const expectedOrigin = new URL(request.url).origin;
  const origin = request.headers.get("origin");
  if (origin) {
    try { return new URL(origin).origin === expectedOrigin; } catch { return false; }
  }
  // Browsers commonly omit Origin on same-origin GET requests.
  // Fetch Metadata still lets us reject cross-site reads safely.
  return request.method === "GET" && request.headers.get("sec-fetch-site") === "same-origin";
}
async function authorize(request: NextRequest) {
  if (!sameOrigin(request)) return { ok: false as const, response: json({ error: "Request could not be verified." }, 403) };
  const supabase = await createClient();
  const result = await requireAdminAuthorization(supabase);
  if (!result.authorized) return { ok: false as const, response: json({ error: "Admin MFA authorization required." }, result.status) };
  return { ok: true as const, user: result.user };
}

export async function GET(request: NextRequest) {
  const access = await authorize(request);
  if (!access.ok) return access.response;
  try {
    const admin = createAdminClient();
    const { data: assignments, error } = await admin.from("staff_assignments")
      .select("id,duty,starts_at,ends_at,status,created_at,staff_assignment_members(staff_id)")
      .order("starts_at", { ascending: false }).limit(300);
    if (error) throw error;
    const ids = [...new Set((assignments ?? []).flatMap((a: any) => (a.staff_assignment_members ?? []).map((m: any) => m.staff_id)))];
    const { data: profiles, error: profileError } = ids.length
      ? await admin.from("profiles").select("id,full_name").in("id", ids)
      : { data: [], error: null };
    if (profileError) throw profileError;
    const names = new Map((profiles ?? []).map((p: any) => [p.id, p.full_name || "Staff member"]));
    const result = (assignments ?? []).map((a: any) => ({
      id: a.id, duty: a.duty, starts_at: a.starts_at, ends_at: a.ends_at, status: a.status, created_at: a.created_at,
      staff: (a.staff_assignment_members ?? []).map((m: any) => ({ id: m.staff_id, name: names.get(m.staff_id) ?? "Staff member" })),
    }));
    return json({ assignments: result });
  } catch (error) {
    console.error("Duty schedule load failed:", error);
    return json({ error: "Could not load staff schedules. Confirm the duty migration has been applied." }, 503);
  }
}

export async function POST(request: NextRequest) {
  const access = await authorize(request);
  if (!access.ok) return access.response;
  let body: any;
  try { body = await request.json(); } catch { return json({ error: "Invalid request body." }, 400); }
  const duty = body?.duty;
  const staffIds: string[] = Array.isArray(body?.staff_ids)
    ? Array.from(new Set<string>(body.staff_ids.filter((v: unknown): v is string => typeof v === "string")))
    : [];
  const startsAt = new Date(body?.starts_at);
  const endsAt = new Date(body?.ends_at);
  if (!["collection", "counter"].includes(duty)) return json({ error: "Choose collection or counter duty." }, 400);
  if (!staffIds.length || staffIds.length > 100) return json({ error: "Select between 1 and 100 staff members." }, 400);
  if (!Number.isFinite(startsAt.getTime()) || !Number.isFinite(endsAt.getTime()) || endsAt <= startsAt) return json({ error: "Choose a valid schedule time range." }, 400);
  if (startsAt.getTime() < Date.now() - 60_000) return json({ error: "A new schedule must start in the future." }, 400);

  const admin = createAdminClient();
  try {
    const { data: staffRows, error: staffError } = await admin.from("profiles").select("id").eq("role", "staff").in("id", staffIds);
    if (staffError) throw staffError;
    if ((staffRows ?? []).length !== staffIds.length) return json({ error: "One or more selected accounts are not active staff accounts." }, 400);

    const { data: memberships, error: overlapError } = await admin.from("staff_assignment_members")
      .select("staff_id,staff_assignments!inner(starts_at,ends_at,status)")
      .in("staff_id", staffIds)
      .eq("staff_assignments.status", "scheduled")
      .lt("staff_assignments.starts_at", endsAt.toISOString())
      .gt("staff_assignments.ends_at", startsAt.toISOString());
    if (overlapError) throw overlapError;
    if ((memberships ?? []).length) return json({ error: "One or more staff members already have an overlapping scheduled duty." }, 409);

    const { data: assignment, error: insertError } = await admin.from("staff_assignments").insert({
      duty, starts_at: startsAt.toISOString(), ends_at: endsAt.toISOString(), created_by: access.user.id,
    }).select("id,duty,starts_at,ends_at,status,created_at").single();
    if (insertError || !assignment) throw insertError ?? new Error("Assignment could not be created.");

    const { error: memberError } = await admin.from("staff_assignment_members").insert(staffIds.map((staff_id: string) => ({ assignment_id: assignment.id, staff_id })));
    if (memberError) {
      await admin.from("staff_assignments").delete().eq("id", assignment.id);
      if (memberError.message.includes("overlapping")) return json({ error: "A selected staff member has an overlapping assignment." }, 409);
      throw memberError;
    }

    const historyRows = staffIds.map((staff_id: string) => ({
      assignment_id: assignment.id, staff_id, previous_duty: null, new_duty: duty,
      action: "created", changed_by: access.user.id, starts_at: assignment.starts_at, ends_at: assignment.ends_at,
    }));
    const { error: historyError } = await admin.from("staff_assignment_history").insert(historyRows);
    if (historyError) {
      await admin.from("staff_assignment_members").delete().eq("assignment_id", assignment.id);
      await admin.from("staff_assignments").delete().eq("id", assignment.id);
      throw historyError;
    }
    return json({ assignment: { ...assignment, staff_ids: staffIds } }, 201);
  } catch (error) {
    console.error("Duty assignment creation failed:", error);
    return json({ error: "Could not save this assignment. Check the database migration and try again." }, 503);
  }
}

export async function DELETE(request: NextRequest) {
  const access = await authorize(request);
  if (!access.ok) return access.response;
  let body: any;
  try { body = await request.json(); } catch { return json({ error: "Invalid request body." }, 400); }
  if (typeof body?.assignment_id !== "string") return json({ error: "Assignment ID is required." }, 400);
  const admin = createAdminClient();
  try {
    const { data: assignment, error } = await admin.from("staff_assignments")
      .select("id,duty,starts_at,ends_at,status,staff_assignment_members(staff_id)").eq("id", body.assignment_id).maybeSingle();
    if (error) throw error;
    if (!assignment) return json({ error: "Assignment not found." }, 404);
    if (assignment.status === "cancelled") return json({ success: true });
    if (new Date(assignment.starts_at).getTime() <= Date.now()) return json({ error: "An assignment that has started cannot be cancelled here. Create a replacement schedule instead." }, 409);
    const members = (assignment as any).staff_assignment_members ?? [];
    const { error: updateError } = await admin.from("staff_assignments").update({ status: "cancelled" }).eq("id", body.assignment_id);
    if (updateError) throw updateError;
    const historyRows = members.map((m: any) => ({
      assignment_id: assignment.id, staff_id: m.staff_id, previous_duty: assignment.duty, new_duty: null,
      action: "cancelled", changed_by: access.user.id, starts_at: assignment.starts_at, ends_at: assignment.ends_at,
    }));
    if (historyRows.length) {
      const { error: historyError } = await admin.from("staff_assignment_history").insert(historyRows);
      if (historyError) {
        await admin.from("staff_assignments").update({ status: "scheduled" }).eq("id", body.assignment_id);
        throw historyError;
      }
    }
    return json({ success: true });
  } catch (error) {
    console.error("Duty cancellation failed:", error);
    return json({ error: "Could not cancel this assignment." }, 503);
  }
}
