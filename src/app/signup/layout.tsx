import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "PocketMart | Create account",
};

export default function SignupLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return children;
}
