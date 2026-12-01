import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Create a customer account",
  description: "Create a PocketMart account for your in-store shopping visits.",
  robots: { index: false, follow: false },
};

export default function SignupLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return children;
}
