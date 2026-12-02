import type { ReactNode } from "react";
import { connection } from "next/server";
import PocketMartSidebar from "@/components/ui/pocketmart-sidebar";

export default async function StaffLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  // Staff pages read the authenticated browser session. Keep this route
  // segment request-rendered instead of evaluating auth state at build time.
  await connection();

  return (
    <div className="min-h-screen">
      <PocketMartSidebar role="staff" showLogout={false} />
      <div className="pb-24 lg:pl-[104px] lg:pb-0">{children}</div>
    </div>
  );
}
