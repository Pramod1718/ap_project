import type { Metadata } from "next";
import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import PocketMartSidebar from "@/components/ui/pocketmart-sidebar";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function CustomerLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || profile?.role !== "customer") {
    redirect(profile?.role === "admin" ? "/admin/login" : "/staff/login");
  }

  return (
    <div className="min-h-screen">
      <PocketMartSidebar role="customer" />
      <div className="pb-24 lg:pl-[104px] lg:pb-0">{children}</div>
    </div>
  );
}
