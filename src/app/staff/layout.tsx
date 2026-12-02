import type { ReactNode } from "react";
import PocketMartSidebar from "@/components/ui/pocketmart-sidebar";

export default function StaffLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <div className="min-h-screen">
      <PocketMartSidebar role="staff" showLogout={false} />
      <div className="pm-role-content pb-24 lg:pl-[104px] lg:pb-0">{children}</div>
    </div>
  );
}
