import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdminAuthorization } from "@/lib/supabase/admin-auth";


function json(body: object, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

function sameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin) {
    try {
      return new URL(origin).origin === new URL(request.url).origin;
    } catch {
      return false;
    }
  }

  // Same-origin GET requests may omit Origin. Fetch Metadata confirms the
  // browser initiated the request from this site.
  return request.method === "GET" &&
    request.headers.get("sec-fetch-site") === "same-origin";
}

async function authorize(request: NextRequest) {
  if (!sameOrigin(request)) return { ok: false as const, response: json({ error: "Request could not be verified." }, 403) };
  const supabase = await createClient();
  const result = await requireAdminAuthorization(supabase);
  if (!result.authorized) return { ok: false as const, response: json({ error: "Admin authorization required." }, result.status) };
  return { ok: true as const, supabase };
}

export async function GET(request: NextRequest) {
  const access = await authorize(request);
  if (!access.ok) return access.response;
  const { data: allowed, error: limitError } = await access.supabase.rpc("consume_api_rate_limit", { p_action: "admin:staff" });
  if (limitError) return json({ error: "Staff service is temporarily unavailable." }, 503);
  if (allowed !== true) return json({ error: "Too many requests. Please wait before trying again." }, 429);
  try {
    const admin = createAdminClient();
    const [{ data: profileRows, error: profileError }, { data: usersData, error: usersError }] = await Promise.all([
      admin.from("profiles").select("id,full_name,phone,created_at").eq("role", "staff").order("created_at", { ascending: false }),
      admin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
    ]);
    if (profileError || usersError) return json({ error: "Staff accounts could not be loaded." }, 500);
    const emails = new Map((usersData.users ?? []).map((user) => [user.id, user.email ?? ""]));
    const staff = (profileRows ?? []).map((profile) => ({
      id: profile.id,
      full_name: profile.full_name ?? "Staff member",
      phone: profile.phone,
      created_at: profile.created_at,
      email: emails.get(profile.id) ?? "",
    }));
    return json({ staff });
  } catch {
    return json({ error: "Staff service is not configured." }, 503);
  }
}

export async function POST(request: NextRequest) {
  const access = await authorize(request);
  if (!access.ok) return access.response;
  const { data: allowed, error: limitError } = await access.supabase.rpc("consume_api_rate_limit", { p_action: "admin:staff" });
  if (limitError) return json({ error: "Staff service is temporarily unavailable." }, 503);
  if (allowed !== true) return json({ error: "Too many requests. Please wait before trying again." }, 429);
  let body: unknown;
  try { body = await request.json(); } catch { return json({ error: "Invalid request body." }, 400); }
  if (typeof body !== "object" || body === null || Array.isArray(body)) return json({ error: "Invalid staff details." }, 400);

  const input = body as Record<string, unknown>;
  const fullName = typeof input.full_name === "string" ? input.full_name.trim() : "";
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  const phone = typeof input.phone === "string" ? input.phone.trim() : "";
  const password = typeof input.password === "string" ? input.password : "";

  if (fullName.length < 2 || fullName.length > 100) return json({ error: "Enter a staff name between 2 and 100 characters." }, 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return json({ error: "Enter a valid email address." }, 400);
  if (phone.length > 20) return json({ error: "Phone number is too long." }, 400);
  if (password.length < 8 || password.length > 128) return json({ error: "Password must be between 8 and 128 characters." }, 400);

  try {
    const admin = createAdminClient();
    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    });
    if (createError || !created.user) {
      const duplicate = createError?.message.toLowerCase().includes("already") || createError?.code === "email_exists";
      return json({ error: duplicate ? "An account with this email already exists." : "Supabase could not create this staff login. Check the Auth configuration." }, 400);
    }

    const { error: profileError } = await admin.from("profiles").upsert({
      id: created.user.id,
      full_name: fullName,
      phone: phone || null,
      role: "staff",
    }, { onConflict: "id" });

    if (profileError) {
      await admin.auth.admin.deleteUser(created.user.id);
      console.error("Staff profile creation failed:", profileError.message);
      return json({ error: "The staff profile could not be saved. The new login was rolled back." }, 500);
    }

    return json({
      message: "Staff account created.",
      staff: {
        id: created.user.id,
        full_name: fullName,
        email,
        phone: phone || null,
        created_at: created.user.created_at,
      },
    }, 201);
  } catch (error) {
    console.error("Staff account creation failed:", error);
    return json({ error: "Staff account creation is temporarily unavailable." }, 503);
  }
}
