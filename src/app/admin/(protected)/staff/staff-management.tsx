"use client";

import { useMemo, useState, type FormEvent } from "react";

type StaffAccount = { id: string; full_name: string; email: string; phone: string | null; created_at: string };

const inputClass = "mt-2 w-full rounded-xl border border-[#DED8C9] bg-[#FFFEFA] px-4 py-3 text-sm text-[#26372D] outline-none transition placeholder:text-[#9A9A8D] focus:border-[#355E3B] focus:ring-2 focus:ring-[#355E3B]/10";

export default function StaffManagement({ initialStaff }: { initialStaff: StaffAccount[] }) {
  const [staff, setStaff] = useState(initialStaff);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const sortedStaff = useMemo(() => [...staff].sort((a, b) => a.full_name.localeCompare(b.full_name)), [staff]);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    if (password.length < 8) { setError("Use a password with at least 8 characters."); return; }
    if (password !== confirmPassword) { setError("The passwords do not match."); return; }
    setSubmitting(true);
    try {
      const response = await fetch("/api/admin/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ full_name: fullName, email, phone, password }),
      });
      const result = await response.json();
      if (!response.ok) { setError(result.error || "Staff account could not be created."); return; }
      setStaff((current) => [result.staff, ...current]);
      setFullName(""); setEmail(""); setPhone(""); setPassword(""); setConfirmPassword("");
      setSuccess("Staff account created. Share the login email and temporary password with the staff member securely.");
    } catch {
      setError("Unable to connect to the server. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#F7F5EE] px-4 py-6 text-[#26372D] sm:px-7 lg:px-10">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="rounded-[26px] bg-[#173B2F] px-6 py-7 text-[#F7F5EE] shadow-sm sm:px-8">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#D8C99F]">PocketMart · Admin</p>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">Staff accounts</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-white/75">Create authorised staff logins directly from the admin workspace and keep track of registered team members.</p>
        </header>

        <section className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(280px,.8fr)]">
          <div className="rounded-[24px] border border-[#E5E0D5] bg-white p-5 shadow-sm sm:p-7">
            <div className="mb-6">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#8D7137]">New team member</p>
              <h2 className="mt-2 text-lg font-semibold text-[#173B2F]">Create staff account</h2>
              <p className="mt-1 text-xs leading-5 text-[#73766E]">The account is created with the Staff role. It cannot access admin tools.</p>
            </div>
            <form onSubmit={handleCreate} className="space-y-4">
              <div><label htmlFor="staff-name" className="text-xs font-semibold text-[#455449]">Full name</label><input id="staff-name" className={inputClass} value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="name" required maxLength={100} placeholder="Enter staff member's name" /></div>
              <div><label htmlFor="staff-email" className="text-xs font-semibold text-[#455449]">Email address</label><input id="staff-email" type="email" className={inputClass} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required maxLength={254} placeholder="staff@example.com" /></div>
              <div><label htmlFor="staff-phone" className="text-xs font-semibold text-[#455449]">Phone number <span className="font-normal text-[#8A8D83]">(optional)</span></label><input id="staff-phone" type="tel" className={inputClass} value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" maxLength={20} placeholder="Enter phone number" /></div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div><label htmlFor="staff-password" className="text-xs font-semibold text-[#455449]">Temporary password</label><input id="staff-password" type="password" className={inputClass} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" minLength={8} required placeholder="At least 8 characters" /></div>
                <div><label htmlFor="staff-confirm-password" className="text-xs font-semibold text-[#455449]">Confirm password</label><input id="staff-confirm-password" type="password" className={inputClass} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} autoComplete="new-password" minLength={8} required placeholder="Re-enter password" /></div>
              </div>
              {error && <p role="alert" className="rounded-xl border border-[#E7C7BE] bg-[#FBF0EC] px-4 py-3 text-xs text-[#963F2F]">{error}</p>}
              {success && <p role="status" className="rounded-xl border border-[#C9DCC9] bg-[#EEF5EC] px-4 py-3 text-xs text-[#285C36]">{success}</p>}
              <button type="submit" disabled={submitting} className="w-full rounded-xl bg-[#355E3B] px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-[#244B31] disabled:cursor-not-allowed disabled:opacity-60">{submitting ? "Creating account..." : "Create staff account"}</button>
            </form>
          </div>

          <aside className="space-y-4">
            <div className="rounded-[24px] border border-[#E5E0D5] bg-white p-5 shadow-sm sm:p-6">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#8D7137]">Team overview</p>
              <p className="mt-3 text-4xl font-semibold tabular-nums text-[#173B2F]">{staff.length}</p>
              <p className="mt-1 text-xs text-[#73766E]">Registered staff accounts</p>
            </div>
            <div className="rounded-[24px] border border-[#E5E0D5] bg-[#F1EEE4] p-5 sm:p-6">
              <h2 className="text-sm font-semibold text-[#173B2F]">Account access</h2>
              <ul className="mt-3 space-y-2 text-xs leading-5 text-[#626B60]">
                <li>New accounts receive the staff role only.</li>
                <li>Staff sign in from the existing Staff Login page.</li>
                <li>Passwords are stored by Supabase Auth, not in the staff profile table.</li>
                <li>Use a unique temporary password and share it privately.</li>
              </ul>
            </div>
          </aside>
        </section>

        <section className="rounded-[24px] border border-[#E5E0D5] bg-white p-5 shadow-sm sm:p-7">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#8D7137]">Team directory</p><h2 className="mt-2 text-lg font-semibold text-[#173B2F]">Registered staff</h2></div>
            <span className="rounded-full bg-[#E5EFE3] px-3 py-1.5 text-[10px] font-semibold text-[#355E3B]">{staff.length} accounts</span>
          </div>
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[540px] text-left text-xs">
              <thead><tr className="border-b border-[#EAE6DC] text-[10px] uppercase tracking-wider text-[#85877D]"><th className="px-3 py-3 font-semibold">Name</th><th className="px-3 py-3 font-semibold">Email</th><th className="px-3 py-3 font-semibold">Phone</th><th className="px-3 py-3 font-semibold">Created</th></tr></thead>
              <tbody>{sortedStaff.map((member) => <tr key={member.id} className="border-b border-[#F0EDE5] last:border-0"><td className="px-3 py-4 font-semibold text-[#344238]">{member.full_name || "Staff member"}</td><td className="px-3 py-4 text-[#626B60]">{member.email}</td><td className="px-3 py-4 text-[#626B60]">{member.phone || "Not added"}</td><td className="px-3 py-4 text-[#626B60]">{new Date(member.created_at).toLocaleDateString("en-IN")}</td></tr>)}</tbody>
            </table>
            {staff.length === 0 && <p className="py-10 text-center text-xs text-[#73766E]">No staff accounts yet. Create the first account above.</p>}
          </div>
        </section>
      </div>
    </main>
  );
}
