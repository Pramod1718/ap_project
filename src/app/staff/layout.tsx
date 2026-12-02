import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import PocketMartSidebar from "@/components/ui/pocketmart-sidebar";
import { requireStaffRouteAuthorization } from "@/lib/supabase/staff-auth";

export default async function StaffLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  const authorization = await requireStaffRouteAuthorization();

  if (!authorization.authorized) {
    redirect(authorization.redirectTo);
  }

  return (
    <div className="min-h-screen">
      <PocketMartSidebar role="staff" showLogout={false} />
      <div className="pb-24 lg:pl-[104px] lg:pb-0">{children}</div>
    </div>
  );
}
