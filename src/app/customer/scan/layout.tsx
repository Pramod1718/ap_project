import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Scan products",
  description: "Scan supermarket products and add them to your PocketMart order.",
};

export default function CustomerScanLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return children;
}
