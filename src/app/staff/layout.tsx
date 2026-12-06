"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import PocketMartSidebar from "@/components/ui/pocketmart-sidebar";

export default function StaffLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  const pathname = usePathname();
  const isStaffLogin = pathname === "/staff/login";

  if (isStaffLogin) return <>{children}</>;

  return (
    <div className="min-h-screen">
      <PocketMartSidebar role="staff" />
      <div className="pm-role-content pb-24 lg:pl-[104px] lg:pb-0">{children}</div>
    </div>
  );
}
