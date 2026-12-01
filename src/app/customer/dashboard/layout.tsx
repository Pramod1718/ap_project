import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "My shopping dashboard",
  description: "View your PocketMart shopping session and collection updates.",
};

export default function CustomerDashboardLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return children;
}
