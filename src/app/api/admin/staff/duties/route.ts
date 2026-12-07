import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdminAuthorization } from "@/lib/supabase/admin-auth";

const json = (body: object, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

type StaffAssignmentMember = { staff_id: string };
type StaffAssignmentRow = {
  id: string;
  duty: "collection" | "counter";
  starts_at: string;
  ends_at: string;
  status: "scheduled" | "cancelled";
  created_at?: string;
  staff_assignment_members: StaffAssignmentMember[] | null;
};
type StaffProfileRow = { id: string; full_name: string | null };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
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
  return { ok: true as const, user: result.user, supabase };
}

export async function GET(request: NextRequest) {
  const access = await authorize(request);
  if (!access.ok) return access.response;
  const { data: allowed, error: limitError } = await access.supabase.rpc("consume_api_rate_limit", { p_action: "admin:staff-duties" });
  if (limitError) return json({ error: "Staff scheduling is temporarily unavailable." }, 503);
  if (allowed !== true) return json({ error: "Too many requests. Please wait before trying again." }, 429);
  try {
    const admin = createAdminClient();
    const now = new Date().toISOString();
    const [{ data: assignments, error }, { data: profiles, error: profileError }] = await Promise.all([
      admin.from("staff_assignments")
        .select("id,duty,starts_at,ends_at,status,created_at,staff_assignment_members(staff_id)")
        .gte("ends_at", now)
        .order("starts_at", { ascending: true }).limit(100),
      admin.from("profiles")
        .select("id,full_name")
        .eq("role", "staff")
        .order("full_name", { ascending: true })
        .limit(250),
    ]);
    if (error) throw error;
    if (profileError) throw profileError;
    const profileRows = (profiles ?? []) as unknown as StaffProfileRow[];
    const assignmentRows = (assignments ?? []) as unknown as StaffAssignmentRow[];
    const names = new Map<string, string>(
      profileRows.map((profile) => [profile.id, profile.full_name || "Staff member"])
    );
    const result = assignmentRows.map((assignment) => ({
      id: assignment.id,
      duty: assignment.duty,
      starts_at: assignment.starts_at,
      ends_at: assignment.ends_at,
      status: assignment.status,
      created_at: assignment.created_at,
      staff: (assignment.staff_assignment_members ?? []).map((member) => ({
        id: member.staff_id,
        name: names.get(member.staff_id) ?? "Staff member",
      })),
    }));
    return json({
      assignments: result,
      staff: profileRows.map((profile) => ({
        id: profile.id,
        full_name: profile.full_name || "Staff member",
      })),
    });
  } catch (error) {
    console.error("Duty schedule load failed:", error);
    return json({ error: "Could not load staff schedules. Confirm the duty migration has been applied." }, 503);
  }
}

export async function POST(request: NextRequest) {
  const access = await authorize(request);
  if (!access.ok) return access.response;
  const { data: allowed, error: limitError } = await access.supabase.rpc("consume_api_rate_limit", { p_action: "admin:staff-duties" });
  if (limitError) return json({ error: "Staff scheduling is temporarily unavailable." }, 503);
  if (allowed !== true) return json({ error: "Too many requests. Please wait before trying again." }, 429);
  let body: unknown;
  try { body = await request.json(); } catch { return json({ error: "Invalid request body." }, 400); }
  if (!isRecord(body)) return json({ error: "Invalid staff schedule." }, 400);
  const duty = body.duty;
  const staffIds: string[] = Array.isArray(body.staff_ids)
    ? Array.from(new Set(body.staff_ids.filter((value): value is string => typeof value === "string")))
    : [];
  const startsAt = new Date(typeof body.starts_at === "string" ? body.starts_at : "");
  const endsAt = new Date(typeof body.ends_at === "string" ? body.ends_at : "");
  if (duty !== "collection" && duty !== "counter") return json({ error: "Choose collection or counter duty." }, 400);
  if (!staffIds.length || staffIds.length > 100) return json({ error: "Select between 1 and 100 staff members." }, 400);
  if (!Number.isFinite(startsAt.getTime()) || !Number.isFinite(endsAt.getTime()) || endsAt <= startsAt) return json({ error: "Choose a valid schedule time range." }, 400);
  if (startsAt.getTime() < Date.now() - 60_000) return json({ error: "A new schedule must start in the future." }, 400);

  const admin = createAdminClient();
  try {
    const { data: staffRows, error: staffError } = await admin.from("profiles").select("id").eq("role", "staff").in("id", staffIds);
    if (staffError) throw staffError;
    if ((staffRows ?? []).length !== staffIds.length) return json({ error: "One or more selected accounts are not active staff accounts." }, 400);

    // The database trigger checks overlapping shifts during member insertion,
    // avoiding a separate preflight query while keeping the constraint authoritative.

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


export async function PUT(request: NextRequest) {
  const access = await authorize(request);
  if (!access.ok) return access.response;
  const { data: allowed, error: limitError } = await access.supabase.rpc("consume_api_rate_limit", { p_action: "admin:staff-duties" });
  if (limitError) return json({ error: "Staff scheduling is temporarily unavailable." }, 503);
  if (allowed !== true) return json({ error: "Too many requests. Please wait before trying again." }, 429);
  let body: unknown;
  try { body = await request.json(); } catch { return json({ error: "Invalid request body." }, 400); }
  if (!isRecord(body) || typeof body.assignment_id !== "string") return json({ error: "Assignment ID is required." }, 400);
  const duty = body.duty;
  const startsAt = new Date(typeof body.starts_at === "string" ? body.starts_at : "");
  const endsAt = new Date(typeof body.ends_at === "string" ? body.ends_at : "");
  if (duty !== "collection" && duty !== "counter") return json({ error: "Choose collection or counter duty." }, 400);
  if (!Number.isFinite(startsAt.getTime()) || !Number.isFinite(endsAt.getTime()) || endsAt <= startsAt) return json({ error: "Choose a valid schedule time range." }, 400);
  if (startsAt.getTime() < Date.now() - 60_000) return json({ error: "An edited schedule must still start in the future." }, 400);
  const admin = createAdminClient();
  try {
    const { data: current, error: readError } = await admin.from("staff_assignments")
      .select("id,duty,starts_at,ends_at,status,staff_assignment_members(staff_id)")
      .eq("id", body.assignment_id).maybeSingle();
    if (readError) throw readError;
    if (!current) return json({ error: "Assignment not found." }, 404);
    if (current.status !== "scheduled" || new Date(current.starts_at).getTime() <= Date.now()) {
      return json({ error: "Only upcoming scheduled assignments can be edited." }, 409);
    }
    const currentRow = current as unknown as StaffAssignmentRow;
    const oldStaffIds = (currentRow.staff_assignment_members ?? []).map((member) => member.staff_id);
    const requestedStaffIds: string[] = Array.isArray(body.staff_ids)
      ? Array.from(new Set(body.staff_ids.filter((value): value is string => typeof value === "string")))
      : oldStaffIds;
    if (!requestedStaffIds.length || requestedStaffIds.length > 100) return json({ error: "Keep at least one staff member assigned." }, 400);
    const { data: validStaff, error: validStaffError } = await admin.from("profiles")
      .select("id").eq("role", "staff").in("id", requestedStaffIds);
    if (validStaffError) throw validStaffError;
    if ((validStaff ?? []).length !== requestedStaffIds.length) return json({ error: "One or more selected accounts are not active staff accounts." }, 400);
    const { data: overlaps, error: overlapError } = await admin.from("staff_assignment_members")
      .select("staff_id,staff_assignments!inner(id,starts_at,ends_at,status)")
      .in("staff_id", requestedStaffIds)
      .neq("assignment_id", body.assignment_id)
      .eq("staff_assignments.status", "scheduled")
      .lt("staff_assignments.starts_at", endsAt.toISOString())
      .gt("staff_assignments.ends_at", startsAt.toISOString());
    if (overlapError) throw overlapError;
    if ((overlaps ?? []).length) return json({ error: "The updated time overlaps another duty for one or more selected staff members." }, 409);
    const { data: updated, error: updateError } = await admin.from("staff_assignments")
      .update({ duty, starts_at: startsAt.toISOString(), ends_at: endsAt.toISOString() })
      .eq("id", body.assignment_id).eq("status", "scheduled")
      .select("id,duty,starts_at,ends_at,status,created_at").single();
    if (updateError || !updated) throw updateError ?? new Error("Schedule update failed.");

    const oldSet = new Set(oldStaffIds);
    const newSet = new Set(requestedStaffIds);
    const removed = oldStaffIds.filter((id: string) => !newSet.has(id));
    const added = requestedStaffIds.filter((id: string) => !oldSet.has(id));
    if (removed.length) {
      const { error: removeError } = await admin.from("staff_assignment_members")
        .delete().eq("assignment_id", updated.id).in("staff_id", removed);
      if (removeError) throw removeError;
    }
    if (added.length) {
      const { error: addError } = await admin.from("staff_assignment_members")
        .insert(added.map((staff_id) => ({ assignment_id: updated.id, staff_id })));
      if (addError) throw addError;
    }
    const historyRows = requestedStaffIds.map((staff_id: string) => ({
      assignment_id: updated.id, staff_id, previous_duty: current.duty, new_duty: duty,
      action: "edited", changed_by: access.user.id, starts_at: updated.starts_at, ends_at: updated.ends_at,
    }));
    const { error: historyError } = await admin.from("staff_assignment_history").insert(historyRows);
    if (historyError) throw historyError;
    return json({ assignment: { ...updated, staff_ids: requestedStaffIds } });
  } catch (error) {
    console.error("Duty schedule update failed:", error);
    return json({ error: "Could not update this assignment." }, 503);
  }
}

export async function DELETE(request: NextRequest) {
  const access = await authorize(request);
  if (!access.ok) return access.response;
  const { data: allowed, error: limitError } = await access.supabase.rpc("consume_api_rate_limit", { p_action: "admin:staff-duties" });
  if (limitError) return json({ error: "Staff scheduling is temporarily unavailable." }, 503);
  if (allowed !== true) return json({ error: "Too many requests. Please wait before trying again." }, 429);
  let body: unknown;
  try { body = await request.json(); } catch { return json({ error: "Invalid request body." }, 400); }
  if (!isRecord(body) || typeof body.assignment_id !== "string") return json({ error: "Assignment ID is required." }, 400);
  const admin = createAdminClient();
  try {
    const { data: assignment, error } = await admin.from("staff_assignments")
      .select("id,duty,starts_at,ends_at,status,staff_assignment_members(staff_id)").eq("id", body.assignment_id).maybeSingle();
    if (error) throw error;
    if (!assignment) return json({ error: "Assignment not found." }, 404);
    if (assignment.status === "cancelled") return json({ success: true });
    if (new Date(assignment.starts_at).getTime() <= Date.now()) return json({ error: "An assignment that has started cannot be cancelled here. Create a replacement schedule instead." }, 409);
    const assignmentRow = assignment as unknown as StaffAssignmentRow;
    const members = assignmentRow.staff_assignment_members ?? [];
    const { error: updateError } = await admin.from("staff_assignments").update({ status: "cancelled" }).eq("id", body.assignment_id);
    if (updateError) throw updateError;
    const historyRows = members.map((member) => ({
      assignment_id: assignment.id, staff_id: member.staff_id, previous_duty: assignment.duty, new_duty: null,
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
