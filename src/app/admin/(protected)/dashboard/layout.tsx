import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Admin dashboard",
  description: "Manage PocketMart operations and review store activity.",
  robots: { index: false, follow: false },
};

export default function AdminDashboardLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return children;
}
