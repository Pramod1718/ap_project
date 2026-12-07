"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";

type Staff = { id: string; full_name: string };
type Assignment = {
  id: string;
  duty: "collection" | "counter";
  starts_at: string;
  ends_at: string;
  status: string;
  staff: { id: string; name: string }[];
};

const input =
  "mt-2 min-h-11 w-full rounded-xl border border-[#DCD6C8] bg-[#FFFEFA] px-3.5 py-3 text-sm text-[#26372D]";
const dateText = (value: string) =>
  new Date(value).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });

const skeletonRows = [0, 1, 2];

export default function StaffDutyManagement() {
  const [staff, setStaff] = useState<Staff[]>([]);
  const [duty, setDuty] = useState<"collection" | "counter">("collection");
  const [selected, setSelected] = useState<string[]>([]);
  const [starts, setStarts] = useState("");
  const [ends, setEnds] = useState("");
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Assignment | null>(null);
  const [now, setNow] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/staff/duties", {
        cache: "no-store",
      });
      const body = await response.json();
      if (!response.ok) {
        throw new Error(body.error || "Could not load staff schedules.");
      }
      setAssignments(Array.isArray(body.assignments) ? body.assignments : []);
      setStaff(Array.isArray(body.staff) ? body.staff : []);
      setError("");
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Could not load staff schedules. Please refresh and try again."
      );
    } finally {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- the async fetch completes after the effect and updates its loading indicator.
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const updateTime = () => setNow(Date.now());
    updateTime();
    const interval = window.setInterval(updateTime, 60_000);
    return () => window.clearInterval(interval);
  }, []);

  const counts = useMemo(() => {
    const currentTime = now;
    return {
      collection: assignments
        .filter(
          (assignment) =>
            assignment.status === "scheduled" &&
            assignment.duty === "collection" &&
            new Date(assignment.ends_at).getTime() > currentTime
        )
        .reduce((total, assignment) => total + assignment.staff.length, 0),
      counter: assignments
        .filter(
          (assignment) =>
            assignment.status === "scheduled" &&
            assignment.duty === "counter" &&
            new Date(assignment.ends_at).getTime() > now
        )
        .reduce((total, assignment) => total + assignment.staff.length, 0),
    };
  }, [assignments, now]);

  function beginEdit(assignment: Assignment) {
    setEditing(assignment);
    setSelected(assignment.staff.map((member) => member.id));
    setDuty(assignment.duty);
    const start = new Date(assignment.starts_at);
    const end = new Date(assignment.ends_at);
    setStarts(
      new Date(start.getTime() - start.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16)
    );
    setEnds(
      new Date(end.getTime() - end.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16)
    );
    setError("");
    setNotice("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function resetForm() {
    setEditing(null);
    setDuty("collection");
    setSelected([]);
    setStarts("");
    setEnds("");
  }

  async function saveSchedule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");

    if (!selected.length) {
      setError("Keep at least one staff member assigned.");
      return;
    }

    const startDate = new Date(starts);
    const endDate = new Date(ends);
    if (
      !Number.isFinite(startDate.getTime()) ||
      !Number.isFinite(endDate.getTime()) ||
      endDate <= startDate
    ) {
      setError("Choose a valid start and end time.");
      return;
    }

    setBusy(true);
    const wasEditing = Boolean(editing);
    try {
      const response = await fetch("/api/admin/staff/duties", {
        method: wasEditing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assignment_id: editing?.id,
          duty,
          staff_ids: selected,
          starts_at: startDate.toISOString(),
          ends_at: endDate.toISOString(),
        }),
      });
      const body = await response.json();
      if (!response.ok) {
        throw new Error(body.error || "Could not save schedule.");
      }

      resetForm();
      setNotice(
        wasEditing
          ? "Staff duty schedule updated."
          : "Staff duty schedule saved."
      );
      await load();
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Could not save schedule."
      );
    } finally {
      setBusy(false);
    }
  }

  async function cancelSchedule(assignmentId: string) {
    if (!window.confirm("Cancel this upcoming staff assignment?")) return;

    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/admin/staff/duties", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assignment_id: assignmentId }),
      });
      const body = await response.json();
      if (!response.ok) {
        throw new Error(body.error || "Could not cancel schedule.");
      }
      setNotice("Schedule cancelled.");
      await load();
    } catch (cancelError) {
      setError(
        cancelError instanceof Error
          ? cancelError.message
          : "Could not cancel schedule."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#F7F5EE] px-4 py-6 text-[#26372D] sm:px-7 lg:px-10">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="rounded-[26px] bg-[#173B2F] px-6 py-7 text-[#F7F5EE] sm:px-8">
          <p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#D8C99F]">
            PocketMart · Workforce
          </p>
          <h1 className="mt-3 text-3xl font-semibold">Staff duty management</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-white/75">
            Schedule multiple staff members for collection or counter work.
            Assignments activate automatically at their scheduled time.
          </p>
        </header>

        <section className="grid gap-4 sm:grid-cols-3">
          <article className="rounded-2xl border border-[#E5E0D5] bg-white p-5">
            <p className="text-xs text-[#85877D]">Registered staff</p>
            <strong className="mt-2 block text-3xl">{loading ? "…" : staff.length}</strong>
          </article>
          <article className="rounded-2xl border border-[#E5E0D5] bg-white p-5">
            <p className="text-xs text-[#85877D]">Collection assignments</p>
            <strong className="mt-2 block text-3xl text-[#355E3B]">
              {loading ? "…" : counts.collection}
            </strong>
          </article>
          <article className="rounded-2xl border border-[#E5E0D5] bg-white p-5">
            <p className="text-xs text-[#85877D]">Counter assignments</p>
            <strong className="mt-2 block text-3xl text-[#8D7137]">
              {loading ? "…" : counts.counter}
            </strong>
          </article>
        </section>

        {error && (
          <p
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"
          >
            {error}
          </p>
        )}
        {notice && (
          <p
            role="status"
            className="rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800"
          >
            {notice}
          </p>
        )}

        <section className="grid items-start gap-5 xl:grid-cols-[1fr_.85fr]">
          <form
            onSubmit={saveSchedule}
            className="rounded-3xl border border-[#E5E0D5] bg-white p-5 sm:p-7"
          >
            <p className="text-xs font-bold uppercase tracking-wider text-[#8D7137]">
              {editing ? "Edit schedule" : "New schedule"}
            </p>
            <h2 className="mt-2 text-xl font-semibold">
              {editing ? "Update duty and shift times" : "Assign staff members"}
            </h2>
            {editing && (
              <p className="mt-2 text-xs leading-5 text-[#73766E]">
                Change the duty, shift times, or assigned staff below. Uncheck a
                staff member to remove them from this assignment.
              </p>
            )}

            <div className="mt-5 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setDuty("collection")}
                aria-pressed={duty === "collection"}
                className={[
                  "min-h-11 rounded-xl border p-4 text-left",
                  duty === "collection"
                    ? "border-[#355E3B] bg-[#EAF1E7]"
                    : "border-[#E5E0D5]",
                ].join(" ")}
              >
                <strong className="block text-sm">Collection</strong>
                <span className="mt-1 block text-xs text-[#73766E]">
                  Pick, scan and verify products
                </span>
              </button>
              <button
                type="button"
                onClick={() => setDuty("counter")}
                aria-pressed={duty === "counter"}
                className={[
                  "min-h-11 rounded-xl border p-4 text-left",
                  duty === "counter"
                    ? "border-[#A68A45] bg-[#F5F1E7]"
                    : "border-[#E5E0D5]",
                ].join(" ")}
              >
                <strong className="block text-sm">Counter</strong>
                <span className="mt-1 block text-xs text-[#73766E]">
                  Bills, payments and handover
                </span>
              </button>
            </div>

            <div className="mt-5 flex items-center justify-between gap-3">
              <label className="text-sm font-semibold">
                {editing ? "Change assigned staff" : "Select staff"}
              </label>
              <span className="text-xs text-[#73766E]">
                {selected.length} selected
              </span>
            </div>
            <div className="mt-2 max-h-64 overflow-y-auto rounded-xl border border-[#E5E0D5]">
              {loading ? (
                <div className="space-y-3 p-4" aria-label="Loading staff directory">
                  {skeletonRows.map((row) => (
                    <div
                      key={row}
                      className="h-9 animate-pulse rounded-lg bg-[#F0EDE5]"
                    />
                  ))}
                </div>
              ) : (
                <>
                  {staff.map((member) => (
                    <label
                      key={member.id}
                      className="flex min-h-11 items-center gap-3 border-b border-[#F0EDE5] px-4 py-3 last:border-0"
                    >
                      <input
                        type="checkbox"
                        checked={selected.includes(member.id)}
                        onChange={() =>
                          setSelected((current) =>
                            current.includes(member.id)
                              ? current.filter((id) => id !== member.id)
                              : [...current, member.id]
                          )
                        }
                        className="h-4 w-4 accent-[#355E3B]"
                      />
                      <span className="min-w-0">
                        <strong className="block text-xs">{member.full_name}</strong>
                        <span className="block text-[10px] text-[#85877D]">
                          {selected.includes(member.id)
                            ? "Assigned to this shift"
                            : "Not assigned"}
                        </span>
                      </span>
                    </label>
                  ))}
                  {!staff.length && (
                    <p className="p-5 text-sm text-[#73766E]">
                      No staff accounts found.
                    </p>
                  )}
                </>
              )}
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="text-xs font-semibold">
                Starts at
                <input
                  className={input}
                  type="datetime-local"
                  value={starts}
                  onChange={(event) => setStarts(event.target.value)}
                  required
                />
              </label>
              <label className="text-xs font-semibold">
                Ends at
                <input
                  className={input}
                  type="datetime-local"
                  value={ends}
                  onChange={(event) => setEnds(event.target.value)}
                  required
                />
              </label>
            </div>

            <button
              disabled={busy || loading || !staff.length}
              className="mt-6 min-h-11 w-full rounded-xl bg-[#355E3B] px-5 py-3.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy
                ? "Saving…"
                : editing
                  ? "Update schedule"
                  : "Save staff schedule"}
            </button>
            {editing && (
              <button
                type="button"
                onClick={resetForm}
                className="mt-2 min-h-11 w-full rounded-xl border border-[#DCD6C8] px-5 py-3 text-sm font-semibold"
              >
                Stop editing
              </button>
            )}
          </form>

          <aside className="rounded-3xl border border-[#DCD6C8] bg-[#F1EEE4] p-6">
            <h2 className="font-semibold">How automatic switching works</h2>
            <ol className="mt-3 list-decimal space-y-2 pl-4 text-sm leading-6 text-[#626B60]">
              <li>Schedules become active at their start time.</li>
              <li>Staff sign-in routes to the active Collection or Counter dashboard.</li>
              <li>When a shift ends, the next active schedule takes over.</li>
              <li>Staff cannot choose or change their own duty.</li>
              <li>Overlapping assignments for one staff member are rejected.</li>
            </ol>
            <p className="mt-5 rounded-xl bg-white/70 p-4 text-xs leading-5 text-[#766D58]">
              Only administrators with completed MFA can create or cancel
              schedules. All changes are recorded in assignment history.
            </p>
          </aside>
        </section>

        <section className="rounded-3xl border border-[#E5E0D5] bg-white p-5 sm:p-7">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#8D7137]">
                Roster
              </p>
              <h2 className="mt-2 text-xl font-semibold">
                Scheduled assignments
              </h2>
            </div>
            <button
              type="button"
              disabled={loading || busy}
              onClick={() => void load()}
              className="min-h-11 rounded-full border border-[#DCD6C8] px-4 py-2 text-xs font-semibold disabled:cursor-wait disabled:opacity-50"
            >
              {loading ? "Loading…" : "Refresh roster"}
            </button>
          </div>

          <div className="mt-5 space-y-3" aria-live="polite">
            {loading ? (
              skeletonRows.map((row) => (
                <div
                  key={row}
                  className="h-28 animate-pulse rounded-2xl border border-[#E5E0D5] bg-[#F7F5EE]"
                />
              ))
            ) : (
              <>
                {assignments.map((assignment) => {
                  const startTime = new Date(assignment.starts_at).getTime();
                  const endTime = new Date(assignment.ends_at).getTime();
                  const isUpcoming =
                    now > 0 && assignment.status === "scheduled" && startTime > now;
                  const isActive =
                    now > 0 && assignment.status === "scheduled" &&
                    startTime <= now &&
                    endTime > now;
                  const isExpired = now > 0 && endTime <= now;
                  const stateLabel = isActive
                    ? "Active"
                    : now === 0
                      ? "Checking schedule…"
                      : isExpired
                        ? "Expired"
                      : assignment.status === "cancelled"
                        ? "Cancelled"
                        : "Upcoming";

                  return (
                    <article
                      key={assignment.id}
                      className="rounded-2xl border border-[#E5E0D5] p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <span
                            className={[
                              "rounded-full px-3 py-1 text-xs font-semibold",
                              assignment.duty === "collection"
                                ? "bg-[#EAF1E7] text-[#355E3B]"
                                : "bg-[#F5F1E7] text-[#765F2D]",
                            ].join(" ")}
                          >
                            {assignment.duty === "collection"
                              ? "Collection"
                              : "Counter"}
                          </span>
                          <p className="mt-3 break-words text-sm font-semibold">
                            {assignment.staff.map((member) => member.name).join(", ") ||
                              "No members"}
                          </p>
                          <p className="mt-1 text-xs text-[#73766E]">
                            {dateText(assignment.starts_at)} to{" "}
                            {dateText(assignment.ends_at)}
                          </p>
                          <p className="mt-1 text-[10px] uppercase tracking-wider text-[#85877D]">
                            {assignment.status} · {stateLabel}
                          </p>
                        </div>

                        {assignment.status === "scheduled" && (
                          <div className="flex flex-wrap gap-2">
                            <button
                              disabled={busy || loading || now === 0 || !isUpcoming}
                              type="button"
                              onClick={() => beginEdit(assignment)}
                              title={
                                isUpcoming
                                  ? "Edit this upcoming assignment"
                                  : "Only upcoming assignments can be edited"
                              }
                              aria-label={
                                "Edit " +
                                (assignment.duty === "collection"
                                  ? "collection"
                                  : "counter") +
                                " assignment"
                              }
                              className="min-h-11 rounded-lg border border-[#DCD6C8] px-4 text-xs font-semibold text-[#355E3B] disabled:cursor-not-allowed disabled:opacity-45"
                            >
                              Edit
                            </button>
                            {isUpcoming && (
                              <button
                                disabled={busy}
                                type="button"
                                onClick={() => void cancelSchedule(assignment.id)}
                                className="min-h-11 rounded-lg border border-red-200 px-4 text-xs font-semibold text-red-700 disabled:opacity-50"
                              >
                                Cancel schedule
                              </button>
                            )}
                            {isActive && (
                              <span className="self-center text-xs text-[#73766E]">
                                In progress
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
                {!assignments.length && (
                  <p className="rounded-xl bg-[#F7F5EE] p-7 text-center text-sm text-[#73766E]">
                    No current or upcoming schedules. Create a new schedule above.
                  </p>
                )}
              </>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
