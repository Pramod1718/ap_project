import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Product management",
  description: "Manage products in the PocketMart store catalogue.",
  robots: { index: false, follow: false },
};

export default function AdminProductsLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return children;
}
