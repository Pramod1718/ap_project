import type { Metadata } from "next";
import type { ReactNode } from "react";
import CustomerWorkspaceNav from "@/components/ui/customer-workspace-nav";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function CustomerLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <div className="min-h-screen">
      <CustomerWorkspaceNav />
      <div className="pm-customer-content">{children}</div>
    </div>
  );
}
