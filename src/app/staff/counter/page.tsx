"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

type CounterBill = {
  bill_id: string;
  bill_number: number;
  customer_id: string;
  cart_id: string;
  total_amount: number | string;
  currency: string;
  item_count: number;
  collection_counter: string | null;
};

type CounterFilter = "All counters" | "Counter 1" | "Counter 2" | "Counter 3";

const filters: CounterFilter[] = ["All counters", "Counter 1", "Counter 2", "Counter 3"];

export default function CounterDashboardPage() {
  const router = useRouter();
  const [bills, setBills] = useState<CounterBill[]>([]);
  const [filter, setFilter] = useState<CounterFilter>("All counters");
  const [methods, setMethods] = useState<Record<string, "cash" | "upi">>({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadQueue = useCallback(async () => {
    const supabase = createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) { router.replace("/staff/login"); return; }

    const { data: profile, error: profileError } = await supabase
      .from("profiles").select("role").eq("id", user.id).single();
    if (profileError || !profile || !["staff", "admin"].includes(profile.role)) {
      router.replace("/staff/login");
      return;
    }
    if (profile.role === "admin") {
      const { data: assurance } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (assurance?.currentLevel !== "aal2") { router.replace("/admin/login"); return; }
    }

    const { data, error: queueError } = await supabase.rpc("get_staff_counter_payment_queue");
    if (queueError) {
      setError(queueError.message);
      setBills([]);
    } else {
      setError("");
      setBills((data || []) as CounterBill[]);
    }
    setLoading(false);
  }, [router]);

  useEffect(() => {
    void loadQueue();
    const interval = window.setInterval(() => void loadQueue(), 10000);
    return () => window.clearInterval(interval);
  }, [loadQueue]);

  const visibleBills = useMemo(
    () => filter === "All counters" ? bills : bills.filter((bill) => bill.collection_counter === filter),
    [bills, filter],
  );

  const totals = useMemo(() => ({
    all: bills.length,
    counter1: bills.filter((bill) => bill.collection_counter === "Counter 1").length,
    counter2: bills.filter((bill) => bill.collection_counter === "Counter 2").length,
    counter3: bills.filter((bill) => bill.collection_counter === "Counter 3").length,
    value: bills.reduce((sum, bill) => sum + Number(bill.total_amount || 0), 0),
  }), [bills]);

  async function confirmPayment(bill: CounterBill) {
    if (savingId) return;
    setSavingId(bill.bill_id);
    setError("");
    setMessage("");
    const supabase = createClient();
    const { data, error: paymentError } = await supabase.rpc("confirm_counter_payment", {
      p_bill_id: bill.bill_id,
      p_payment_method: methods[bill.bill_id] || "cash",
      p_counter_reference: null,
    });
    if (paymentError || !data?.success) {
      setError(paymentError?.message || "Payment could not be recorded.");
    } else {
      setMessage(`Payment recorded for bill #${bill.bill_number}. The verified products can now be handed to the customer.`);
      await loadQueue();
    }
    setSavingId(null);
  }

  const money = (amount: number | string, currency = "INR") =>
    new Intl.NumberFormat("en-IN", { style: "currency", currency: currency || "INR" }).format(Number(amount));

  return (
    <main className="min-h-screen bg-[#F7F5EE] px-4 py-7 text-[#173B2F] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#A68A45]">PocketMart · Store operations</p>
            <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight sm:text-4xl">Counter dashboard</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[#687368]">Review verified customer bills, select the receiving method, and record payment at the checkout counter.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/staff/dashboard" className="rounded-full border border-[#CFC5B2] bg-white px-4 py-2.5 text-sm font-semibold">Staff workspace</Link>
            <button type="button" onClick={() => void loadQueue()} className="rounded-full bg-[#173B2F] px-5 py-2.5 text-sm font-semibold text-white">Refresh queue</button>
          </div>
        </header>

        <section aria-label="Counter summary" className="mb-7 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            { label: "Bills waiting", value: totals.all },
            { label: "Counter 1", value: totals.counter1 },
            { label: "Counter 2", value: totals.counter2 },
            { label: "Counter 3", value: totals.counter3 },
          ].map((item) => (
            <article key={item.label} className="rounded-2xl border border-[#DED7C8] bg-white p-4 shadow-sm sm:p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#7A817B]">{item.label}</p>
              <p className="mt-2 text-3xl font-semibold tabular-nums">{item.value}</p>
            </article>
          ))}
        </section>

        <section className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DED7C8] bg-[#F0EDE3] p-4">
          <div>
            <p className="text-sm font-semibold">Outstanding bill value</p>
            <p className="mt-1 text-2xl font-semibold">{money(totals.value)}</p>
          </div>
          <p className="max-w-md text-xs leading-5 text-[#687368]">This total includes only bills currently returned by the verified counter-payment queue.</p>
        </section>

        {error && <p role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</p>}
        {message && <p role="status" className="mb-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">{message}</p>}

        <div className="mb-4 flex flex-wrap items-center gap-2" aria-label="Filter by counter">
          {filters.map((item) => (
            <button key={item} type="button" onClick={() => setFilter(item)} aria-pressed={filter === item}
              className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${filter === item ? "border-[#173B2F] bg-[#173B2F] text-white" : "border-[#CFC5B2] bg-white text-[#355E3B] hover:bg-[#E5EFE3]"}`}>
              {item}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="rounded-2xl border border-[#DED7C8] bg-white p-8 text-sm text-[#687368]">Loading counter queue…</div>
        ) : visibleBills.length === 0 ? (
          <section className="rounded-2xl border border-[#DED7C8] bg-white px-6 py-14 text-center">
            <h2 className="text-xl font-semibold">No bills waiting at this counter</h2>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-[#687368]">Bills will appear after customers finish shopping and staff verify every requested product.</p>
          </section>
        ) : (
          <div className="grid gap-4 xl:grid-cols-2">
            {visibleBills.map((bill) => (
              <article key={bill.bill_id} className="rounded-2xl border border-[#DED7C8] bg-white p-5 shadow-sm sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-[#A68A45]">Bill #{bill.bill_number}</p>
                    <p className="mt-2 text-3xl font-semibold">{money(bill.total_amount, bill.currency)}</p>
                    <p className="mt-1 text-sm text-[#687368]">{bill.item_count} verified product request(s)</p>
                  </div>
                  <span className="rounded-full bg-[#F5F1E7] px-3 py-1.5 text-xs font-bold text-[#765F2D]">{bill.collection_counter || "Counter unassigned"}</span>
                </div>
                <div className="mt-5 border-t border-[#EEE8DC] pt-4">
                  <label className="block text-sm font-semibold">
                    Payment received as
                    <select value={methods[bill.bill_id] || "cash"} onChange={(event) => setMethods((current) => ({ ...current, [bill.bill_id]: event.target.value as "cash" | "upi" }))}
                      className="mt-2 block min-h-12 w-full rounded-xl border border-[#CFC5B2] bg-white px-3 text-[#173B2F]">
                      <option value="cash">Cash</option>
                      <option value="upi">UPI at counter</option>
                    </select>
                  </label>
                  <button type="button" onClick={() => void confirmPayment(bill)} disabled={savingId !== null}
                    className="mt-4 min-h-12 w-full rounded-full bg-[#355E3B] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#173B2F] disabled:cursor-wait disabled:opacity-60">
                    {savingId === bill.bill_id ? "Recording payment…" : "Confirm payment received"}
                  </button>
                  <p className="mt-3 text-xs leading-5 text-[#7A817B]">For UPI, confirm the successful transfer in the store payment app first. PocketMart records the in-store confirmation.</p>
                </div>
              </article>
            ))}
          </div>
        )}
        <p className="mt-6 text-center text-xs text-[#7A817B]">Queue refreshes automatically every 10 seconds.</p>
      </div>
    </main>
  );
}
