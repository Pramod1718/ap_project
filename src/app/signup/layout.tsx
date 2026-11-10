import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "ScanKart | Create Account",
};

export default function SignupLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return children;
}
