import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Staff sign in",
  description: "Secure sign-in for authorised PocketMart staff.",
  robots: { index: false, follow: false },
};

export default function StaffLoginLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return children;
}
