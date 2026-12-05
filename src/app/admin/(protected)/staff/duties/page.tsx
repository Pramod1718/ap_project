import { createAdminClient } from "@/lib/supabase/admin";
import StaffDutyManagement from "./staff-duty-management";

export const metadata = {
  title: "Staff duty management | PocketMart Admin",
  description: "Schedule collection and counter duties for PocketMart staff.",
  robots: { index: false, follow: false },
};

export default async function StaffDutyPage() {
  let staff: Array<{ id: string; full_name: string; email: string }> = [];
  let loadError = "";
  try {
    const admin = createAdminClient();
    const [{ data: profiles, error: profilesError }, { data: users, error: usersError }] = await Promise.all([
      admin.from("profiles").select("id,full_name").eq("role", "staff").order("full_name"),
      admin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
    ]);
    if (profilesError) throw profilesError;
    if (usersError) throw usersError;
    const emailById = new Map((users?.users ?? []).map((user) => [user.id, user.email ?? ""]));
    staff = (profiles ?? []).map((profile) => ({
      id: profile.id,
      full_name: profile.full_name || "Staff member",
      email: emailById.get(profile.id) || "",
    }));
  } catch (error) {
    console.error("Staff duty directory could not load:", error);
    loadError = "The staff directory could not be loaded. Please refresh and try again.";
  }

  return <StaffDutyManagement staff={staff} loadError={loadError} />;
}
