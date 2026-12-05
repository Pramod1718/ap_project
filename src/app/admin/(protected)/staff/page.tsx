import { createAdminClient } from "@/lib/supabase/admin";
import StaffManagement from "./staff-management";

export const metadata = {
  title: "Staff accounts | PocketMart Admin",
  description: "Create and manage PocketMart staff login accounts.",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function StaffAccountsPage() {
  let staff: Array<{ id: string; full_name: string; email: string; phone: string | null; created_at: string }> = [];
  try {
    const admin = createAdminClient();
    const [{ data: profiles }, { data: users }] = await Promise.all([
      admin.from("profiles").select("id,full_name,phone,created_at").eq("role", "staff").order("created_at", { ascending: false }),
      admin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
    ]);
    const emailById = new Map((users?.users ?? []).map((user) => [user.id, user.email ?? ""]));
    staff = (profiles ?? []).map((profile) => ({
      id: profile.id,
      full_name: profile.full_name ?? "Staff member",
      email: emailById.get(profile.id) ?? "",
      phone: profile.phone,
      created_at: profile.created_at,
    }));
  } catch (error) {
    console.error("Staff directory could not load:", error);
  }
  return <StaffManagement initialStaff={staff} />;
}
