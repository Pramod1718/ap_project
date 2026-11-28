import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { requireAdminAuthorization } from "@/lib/supabase/admin-auth";
import { createClient } from "@/lib/supabase/server";

export default async function ProtectedAdminLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  const supabase = await createClient();
  const authorization = await requireAdminAuthorization(supabase);

  if (!authorization.authorized) {
    redirect("/admin/login");
  }

  return children;
}
