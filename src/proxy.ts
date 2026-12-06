import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // Refresh server-rendered sessions only where the route tree performs
  // server-side authorization. API handlers authenticate their own requests,
  // and customer/staff utility pages use the browser Supabase client.
  matcher: ["/admin/:path*", "/staff/dashboard/:path*", "/staff/scanner/:path*"],
};
