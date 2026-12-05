"use client";

import { useMemo, useState, type FormEvent } from "react";

type StaffMember = { id: string; full_name: string; email: string };
type Duty = "collection" | "counter";
type DraftAssignment = {
  id: string;
  duty: Duty;
  staffIds: string[];
  startAt: string;
  endAt: string;
};

const fieldClass = "mt-2 w-full rounded-xl border border-[#DCD6C8] bg-[#FFFEFA] px-3.5 py-3 text-sm text-[#26372D] outline-none focus:border-[#355E3B] focus:ring-2 focus:ring-[#355E3B]/10";
const formatDate = (value: string) => new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });

export default function StaffDutyManagement({ staff, loadError }: { staff: StaffMember[]; loadError: string }) {
  const [duty, setDuty] = useState<Duty>("collection");
  const [selected, setSelected] = useState<string[]>([]);
  const [startAt, setStartAt] = useState("");
  const [endAt, setEndAt] = useState("");
  const [drafts, setDrafts] = useState<DraftAssignment[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const selectedStaff = useMemo(() => staff.filter((member) => selected.includes(member.id)), [staff, selected]);
  const collectionCount = drafts.filter((item) => item.duty === "collection").reduce((n, item) => n + item.staffIds.length, 0);
  const counterCount = drafts.filter((item) => item.duty === "counter").reduce((n, item) => n + item.staffIds.length, 0);

  function toggleStaff(id: string) {
    setSelected((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
  }

  function addDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    if (!selected.length) { setError("Select at least one staff member."); return; }
    if (!startAt || !endAt || new Date(endAt) <= new Date(startAt)) { setError("Choose a valid start and end time."); return; }
    const duplicate = drafts.some((item) => item.staffIds.some((id) => selected.includes(id)) &&
      new Date(startAt) < new Date(item.endAt) && new Date(endAt) > new Date(item.startAt));
    if (duplicate) { setError("One or more selected staff members already have an overlapping draft assignment."); return; }
    setDrafts((current) => [...current, { id: crypto.randomUUID(), duty, staffIds: selected, startAt, endAt }]);
    setSelected([]);
    setNotice("Assignment added to this preview schedule. It has not been saved to the database.");
  }

  function removeDraft(id: string) {
    setDrafts((current) => current.filter((item) => item.id !== id));
  }

  return (
    <main className="min-h-screen bg-[#F7F5EE] px-4 py-6 text-[#26372D] sm:px-7 lg:px-10">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="rounded-[26px] bg-[#173B2F] px-6 py-7 text-[#F7F5EE] shadow-sm sm:px-8 sm:py-8">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#D8C99F]">PocketMart · Workforce</p>
          <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
            <div><h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Staff duty management</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-white/75">Plan who works on customer collection and who operates the checkout counters. Multiple staff can share the same duty.</p></div>
            <span className="rounded-full border border-white/20 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#E6D7AE]">Schedule planner</span>
          </div>
        </header>

        <section className="grid gap-4 sm:grid-cols-3">
          <article className="rounded-2xl border border-[#E5E0D5] bg-white p-5"><p className="text-[10px] font-bold uppercase tracking-wider text-[#85877D]">Registered staff</p><p className="mt-2 text-3xl font-semibold tabular-nums text-[#173B2F]">{staff.length}</p><p className="mt-1 text-xs text-[#73766E]">Available staff accounts</p></article>
          <article className="rounded-2xl border border-[#E5E0D5] bg-white p-5"><p className="text-[10px] font-bold uppercase tracking-wider text-[#85877D]">Collection draft slots</p><p className="mt-2 text-3xl font-semibold tabular-nums text-[#355E3B]">{collectionCount}</p><p className="mt-1 text-xs text-[#73766E]">Staff assigned in this preview</p></article>
          <article className="rounded-2xl border border-[#E5E0D5] bg-white p-5"><p className="text-[10px] font-bold uppercase tracking-wider text-[#85877D]">Counter draft slots</p><p className="mt-2 text-3xl font-semibold tabular-nums text-[#8D7137]">{counterCount}</p><p className="mt-1 text-xs text-[#73766E]">Staff assigned in this preview</p></article>
        </section>

        {loadError && <p role="alert" className="rounded-xl border border-[#E7C7BE] bg-[#FBF0EC] px-4 py-3 text-sm text-[#963F2F]">{loadError}</p>}
        {error && <p role="alert" className="rounded-xl border border-[#E7C7BE] bg-[#FBF0EC] px-4 py-3 text-sm text-[#963F2F]">{error}</p>}
        {notice && <p role="status" className="rounded-xl border border-[#C9DCC9] bg-[#EEF5EC] px-4 py-3 text-sm text-[#285C36]">{notice}</p>}

        <section className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(330px,.85fr)]">
          <form onSubmit={addDraft} className="rounded-[24px] border border-[#E5E0D5] bg-white p-5 shadow-sm sm:p-7">
            <div className="mb-6"><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#8D7137]">Create schedule</p><h2 className="mt-2 text-xl font-semibold text-[#173B2F]">Assign staff members</h2><p className="mt-1 text-xs leading-5 text-[#73766E]">Choose a duty, select one or more people, then set the active date and time.</p></div>
            <fieldset>
              <legend className="text-xs font-semibold text-[#455449]">Duty type</legend>
              <div className="mt-2 grid grid-cols-2 gap-3">
                <button type="button" onClick={() => setDuty("collection")} aria-pressed={duty === "collection"} className={"rounded-xl border p-4 text-left transition " + (duty === "collection" ? "border-[#355E3B] bg-[#EAF1E7] ring-1 ring-[#355E3B]" : "border-[#E5E0D5] bg-[#FFFEFA]")}>
                  <span className="block text-sm font-semibold text-[#244B31]">Collection</span><span className="mt-1 block text-[11px] leading-4 text-[#73766E]">Pick, scan and verify customer products</span>
                </button>
                <button type="button" onClick={() => setDuty("counter")} aria-pressed={duty === "counter"} className={"rounded-xl border p-4 text-left transition " + (duty === "counter" ? "border-[#A68A45] bg-[#F5F1E7] ring-1 ring-[#A68A45]" : "border-[#E5E0D5] bg-[#FFFEFA]")}>
                  <span className="block text-sm font-semibold text-[#765F2D]">Counter</span><span className="mt-1 block text-[11px] leading-4 text-[#73766E]">Bills, payments and customer handover</span>
                </button>
              </div>
            </fieldset>

            <div className="mt-5">
              <div className="flex items-center justify-between gap-3"><label className="text-xs font-semibold text-[#455449]">Select staff members</label><span className="text-[10px] text-[#85877D]">{selected.length} selected</span></div>
              <div className="mt-2 max-h-64 overflow-y-auto rounded-xl border border-[#E5E0D5]">
                {staff.length ? staff.map((member) => <label key={member.id} className="flex cursor-pointer items-center gap-3 border-b border-[#F0EDE5] px-4 py-3 last:border-0 hover:bg-[#FAF9F4]">
                  <input type="checkbox" checked={selected.includes(member.id)} onChange={() => toggleStaff(member.id)} className="h-4 w-4 accent-[#355E3B]"/>
                  <span className="min-w-0 flex-1"><span className="block text-xs font-semibold text-[#344238]">{member.full_name}</span><span className="mt-0.5 block truncate text-[10px] text-[#85877D]">{member.email || "Email unavailable"}</span></span>
                </label>) : <p className="px-4 py-8 text-center text-xs text-[#73766E]">No staff accounts found.</p>}
              </div>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div><label htmlFor="duty-start" className="text-xs font-semibold text-[#455449]">Start date and time</label><input id="duty-start" type="datetime-local" className={fieldClass} value={startAt} onChange={(event) => setStartAt(event.target.value)} required /></div>
              <div><label htmlFor="duty-end" className="text-xs font-semibold text-[#455449]">End date and time</label><input id="duty-end" type="datetime-local" className={fieldClass} value={endAt} onChange={(event) => setEndAt(event.target.value)} required /></div>
            </div>
            <button type="submit" disabled={!staff.length || !!loadError} className="mt-6 w-full rounded-xl bg-[#355E3B] px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-[#244B31] disabled:cursor-not-allowed disabled:opacity-50">Add to preview schedule</button>
          </form>

          <aside className="space-y-4">
            <div className="rounded-[24px] border border-[#E5E0D5] bg-white p-5 sm:p-6">
              <div className="flex items-center justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#8D7137]">Selected team</p><h2 className="mt-2 text-lg font-semibold text-[#173B2F]">{duty === "collection" ? "Collection team" : "Counter team"}</h2></div><span className="rounded-full bg-[#F1EEE4] px-3 py-1.5 text-[10px] font-semibold text-[#765F2D]">{selected.length} selected</span></div>
              <div className="mt-4 space-y-2">{selectedStaff.length ? selectedStaff.map((member) => <div key={member.id} className="flex items-center justify-between gap-3 rounded-xl bg-[#F7F5EE] px-3 py-3"><span className="text-xs font-semibold">{member.full_name}</span><button type="button" onClick={() => toggleStaff(member.id)} className="text-[10px] font-semibold text-[#8D7137]">Remove</button></div>) : <p className="rounded-xl bg-[#F7F5EE] px-3 py-5 text-center text-xs text-[#85877D]">Select staff from the list to build this team.</p>}</div>
            </div>
            <div className="rounded-[24px] border border-[#DCD6C8] bg-[#F1EEE4] p-5 sm:p-6">
              <h2 className="text-sm font-semibold text-[#173B2F]">How switching will work</h2>
              <ol className="mt-3 list-decimal space-y-2 pl-4 text-xs leading-5 text-[#626B60]"><li>Admin schedules the duty dates and times.</li><li>At the start time, the staff member sees the assigned dashboard.</li><li>When the schedule ends, the next active assignment takes over.</li><li>Existing customer tasks remain recorded during a duty change.</li></ol>
            </div>
            <div className="rounded-[24px] border border-[#E7D9B7] bg-[#FBF7EA] p-5">
              <p className="text-xs font-semibold text-[#765F2D]">Preview stage</p>
              <p className="mt-1 text-xs leading-5 text-[#766D58]">Assignments created here are temporary browser drafts. Database saving, schedule history and automatic staff dashboard switching will be connected in the next implementation stage.</p>
            </div>
          </aside>
        </section>

        <section className="rounded-[24px] border border-[#E5E0D5] bg-white p-5 shadow-sm sm:p-7">
          <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#8D7137]">Upcoming work</p><h2 className="mt-2 text-xl font-semibold text-[#173B2F]">Preview schedule</h2></div><span className="text-[10px] text-[#85877D]">{drafts.length} draft assignment(s)</span></div>
          {drafts.length ? <div className="mt-5 grid gap-3 lg:grid-cols-2">{drafts.map((item) => {
            const names = staff.filter((member) => item.staffIds.includes(member.id)).map((member) => member.full_name);
            return <article key={item.id} className="rounded-2xl border border-[#E5E0D5] p-4">
              <div className="flex items-start justify-between gap-3"><div><span className={"rounded-full px-3 py-1 text-[10px] font-semibold " + (item.duty === "collection" ? "bg-[#EAF1E7] text-[#355E3B]" : "bg-[#F5F1E7] text-[#765F2D]")}>{item.duty === "collection" ? "Collection" : "Counter"}</span><p className="mt-3 text-xs font-semibold text-[#344238]">{names.join(", ")}</p></div><button type="button" onClick={() => removeDraft(item.id)} className="text-[10px] font-semibold text-[#963F2F]">Remove</button></div>
              <p className="mt-3 text-[10px] leading-5 text-[#73766E]">{formatDate(item.startAt)} to {formatDate(item.endAt)}</p>
            </article>;
          })}</div> : <p className="mt-5 rounded-xl bg-[#F7F5EE] px-4 py-8 text-center text-xs text-[#85877D]">Your preview schedule is empty. Add a duty assignment above.</p>}
        </section>
      </div>
    </main>
  );
}
