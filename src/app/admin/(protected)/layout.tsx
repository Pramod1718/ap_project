import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { requireAdminAuthorization } from "@/lib/supabase/admin-auth";
import { createClient } from "@/lib/supabase/server";
import PocketMartSidebar from "@/components/ui/pocketmart-sidebar";

export default async function ProtectedAdminLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  const supabase = await createClient();
  const authorization = await requireAdminAuthorization(supabase);

  if (!authorization.authorized) {
    redirect("/admin/login");
  }

  return (
    <div className="min-h-screen">
      <PocketMartSidebar role="admin" />
      <div className="pm-role-content pb-24 lg:pl-[104px] lg:pb-0">{children}</div>
    </div>
  );
}
