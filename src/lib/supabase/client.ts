import { createBrowserClient } from "@supabase/ssr";
import type { User } from "@supabase/supabase-js";

type BrowserSupabaseClient = ReturnType<typeof createBrowserClient>;

let browserClient: BrowserSupabaseClient | undefined;
let currentUserRequest:
  | ReturnType<BrowserSupabaseClient["auth"]["getUser"]>
  | undefined;

// Reuse one browser client so auth state and its storage listener are shared.
export function createClient(): BrowserSupabaseClient {
  if (!browserClient) {
    browserClient = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    );
  }

  return browserClient;
}

// Share concurrent getUser() calls made by the header, profile and sidebars.
// This cache is intentionally in-flight only, so auth changes are never hidden
// behind a long-lived user cache.
export function getCurrentUser() {
  if (!currentUserRequest) {
    currentUserRequest = createClient().auth.getUser().finally(() => {
      currentUserRequest = undefined;
    });
  }

  return currentUserRequest;
}
