import "server-only";

import { createClient } from "@/lib/supabase/server";
import { requireAdminAuthorization } from "@/lib/supabase/admin-auth";

export type StaffRouteAuthorizationResult =
  | { authorized: true; role: "staff" | "admin" }
  | {
      authorized: false;
      redirectTo: "/staff/login" | "/admin/login";
    };

export async function requireStaffRouteAuthorization(): Promise<StaffRouteAuthorizationResult> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { authorized: false, redirectTo: "/staff/login" };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || !profile) {
    return { authorized: false, redirectTo: "/staff/login" };
  }

  if (profile.role === "admin") {
    const adminAuthorization = await requireAdminAuthorization(supabase);

    if (!adminAuthorization.authorized) {
      return { authorized: false, redirectTo: "/admin/login" };
    }

    return { authorized: true, role: "admin" };
  }

  if (profile.role !== "staff") {
    return { authorized: false, redirectTo: "/staff/login" };
  }

  return { authorized: true, role: "staff" };
}
