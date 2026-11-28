import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { requireStaffRouteAuthorization } from "@/lib/supabase/staff-auth";

export const instant = false;

export default async function StaffDashboardLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  const authorization = await requireStaffRouteAuthorization();

  if (!authorization.authorized) {
    redirect(authorization.redirectTo);
  }

  return children;
}
