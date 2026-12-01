import type { ReactNode } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireStaffRouteAuthorization } from "@/lib/supabase/staff-auth";

export const instant = false;
export const metadata: Metadata = {
  title: "Staff scanner",
  description: "Scan and verify PocketMart collection codes.",
  robots: { index: false, follow: false },
};

export default async function StaffScannerLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  const authorization = await requireStaffRouteAuthorization();

  if (!authorization.authorized) {
    redirect(authorization.redirectTo);
  }

  return children;
}
