import StaffDutyManagement from "./staff-duty-management";

export const metadata = {
  title: "Staff duty management | PocketMart Admin",
  description: "Schedule collection and counter duties for PocketMart staff.",
  robots: { index: false, follow: false },
};

export default function StaffDutyPage() {
  return <StaffDutyManagement />;
}
