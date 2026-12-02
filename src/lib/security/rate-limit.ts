import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

type RateLimitResult =
  | { allowed: true; unavailable?: false }
  | { allowed: false; unavailable: boolean };

export async function enforceUserRateLimit(
  supabase: SupabaseClient,
  action: string,
  maxRequests: number,
  windowSeconds: number
): Promise<RateLimitResult> {
  try {
    const { data, error } = await supabase
      .rpc("consume_api_rate_limit", {
        p_action: action,
        p_max_requests: maxRequests,
        p_window_seconds: windowSeconds,
      });

    if (error || typeof data !== "boolean") {
      console.error("Rate limiter unavailable:", error?.message ?? "Invalid response");
      return { allowed: false, unavailable: true };
    }

    return data ? { allowed: true } : { allowed: false, unavailable: false };
  } catch (error) {
    console.error("Rate limiter error:", error);
    return { allowed: false, unavailable: true };
  }
}
