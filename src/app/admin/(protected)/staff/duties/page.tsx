import { createAdminClient } from "@/lib/supabase/admin";
import StaffDutyManagement from "./staff-duty-management";

export const metadata = {
  title: "Staff duty management | PocketMart Admin",
  description: "Schedule collection and counter duties for PocketMart staff.",
  robots: { index: false, follow: false },
};

export default async function StaffDutyPage() {
  let staff: Array<{ id: string; full_name: string }> = [];
  let loadError = "";
  try {
    const admin = createAdminClient();
    const { data: profiles, error } = await admin
      .from("profiles")
      .select("id,full_name")
      .eq("role", "staff")
      .order("full_name")
      .limit(250);
    if (error) throw error;
    staff = (profiles ?? []).map((profile) => ({
      id: profile.id,
      full_name: profile.full_name || "Staff member",
    }));
  } catch (error) {
    console.error("Staff duty directory could not load:", error);
    loadError = "The staff directory could not be loaded. Please refresh and try again.";
  }

  return <StaffDutyManagement staff={staff} loadError={loadError} />;
}
