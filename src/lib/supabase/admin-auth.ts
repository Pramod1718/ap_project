import "server-only";

import type { User } from "@supabase/supabase-js";
import type { createClient } from "@/lib/supabase/server";

type ServerSupabaseClient = Awaited<ReturnType<typeof createClient>>;

export type AdminAuthorizationResult =
  | { authorized: true; user: User }
  | {
      authorized: false;
      status: 401 | 403;
      reason: "unauthenticated" | "not_admin" | "mfa_required";
    };

export async function requireAdminAuthorization(
  supabase: ServerSupabaseClient
): Promise<AdminAuthorizationResult> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { authorized: false, status: 401, reason: "unauthenticated" };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || profile?.role !== "admin") {
    return { authorized: false, status: 403, reason: "not_admin" };
  }

  const { data: assurance, error: assuranceError } =
    await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

  if (assuranceError || assurance?.currentLevel !== "aal2") {
    return { authorized: false, status: 403, reason: "mfa_required" };
  }

  return { authorized: true, user };
}
