import type { Metadata } from "next";
import type { ReactNode } from "react";
import PocketMartSidebar from "@/components/ui/pocketmart-sidebar";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function CustomerLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <div className="min-h-screen">
      <PocketMartSidebar role="customer" />
      <div className="pm-role-content pb-24 lg:pl-[104px] lg:pb-0">{children}</div>
    </div>
  );
}
