import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "My shopping cart",
  description: "Review your PocketMart order and choose a payment option.",
};

export default function CustomerCartLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return children;
}
