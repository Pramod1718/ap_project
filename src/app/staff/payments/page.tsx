"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

type PaymentBill = {
  bill_id: string;
  bill_number: number;
  customer_id: string;
  cart_id: string;
  total_amount: number | string;
  currency: string;
  item_count: number;
  collection_counter: string | null;
};

export default function StaffPaymentsPage() {
  const router = useRouter();
  const [bills, setBills] = useState<PaymentBill[]>([]);
  const [methods, setMethods] = useState<Record<string, "cash" | "upi">>({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadQueue = useCallback(async () => {
    const supabase = createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      router.replace("/staff/login");
      return;
    }
    const { data: profile, error: profileError } = await supabase
      .from("profiles").select("role").eq("id", user.id).single();
    if (profileError || !profile || !["staff", "admin"].includes(profile.role)) {
      router.replace("/staff/login");
      return;
    }
    if (profile.role === "admin") {
      const { data: assurance } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (assurance?.currentLevel !== "aal2") {
        router.replace("/admin/login");
        return;
      }
    }
    const { data, error: queueError } = await supabase.rpc("get_staff_counter_payment_queue");
    if (queueError) {
      setError("Could not load the payment queue. Please refresh and try again.");
      setBills([]);
    } else {
      setError("");
      setBills((data || []) as PaymentBill[]);
    }
    setLoading(false);
  }, [router]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- start the async queue refresh when this view mounts.
    void loadQueue();
    const interval = window.setInterval(() => void loadQueue(), 10000);
    return () => window.clearInterval(interval);
  }, [loadQueue]);

  async function confirmPayment(bill: PaymentBill) {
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
      setError("Payment could not be recorded. Please retry or contact an administrator.");
    } else {
      setMessage(`Payment recorded for bill #${bill.bill_number}. The customer can now collect the verified products.`);
      await loadQueue();
    }
    setSavingId(null);
  }

  const money = (amount: number | string, currency: string) =>
    new Intl.NumberFormat("en-IN", { style: "currency", currency: currency || "INR" }).format(Number(amount));

  return (
    <main className="min-h-screen bg-[#F7F5EE] px-4 py-8 text-[#173B2F] sm:px-6">
      <div className="mx-auto max-w-5xl">
        <header data-gsap-dashboard className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#765F2D]">Staff operations</p>
            <h1 className="mt-2 text-3xl font-bold">Counter payments</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-[#66736A]">Bills appear here only after the customer confirms shopping is complete and every requested product has been scanned and verified.</p>
          </div>
          <div className="flex gap-2">
            <Link href="/staff/dashboard" className="rounded-full border border-[#B6A58A] bg-white px-4 py-2 text-sm font-semibold">Dashboard</Link>
            <button onClick={() => void loadQueue()} className="rounded-full bg-[#355E3B] px-4 py-2 text-sm font-semibold text-white">Refresh</button>
          </div>
        </header>

        {error && <p role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</p>}
        {message && <p role="status" className="mb-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">{message}</p>}

        {loading ? (
          <div className="rounded-2xl border border-[#D9D1C1] bg-white p-8 text-sm">Loading counter bills…</div>
        ) : bills.length === 0 ? (
          <section className="rounded-2xl border border-[#D9D1C1] bg-white px-6 py-14 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#E5EFE3] text-2xl text-[#355E3B]">✓</div>
            <h2 className="text-xl font-semibold">No payments waiting</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#66736A]">When a customer completes shopping and all their requested products are verified, their bill will appear here.</p>
          </section>
        ) : (
          <div className="space-y-4">
            {bills.map((bill) => (
              <article data-gsap-dashboard key={bill.bill_id} className="rounded-2xl border border-[#D9D1C1] bg-white p-5 shadow-sm sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#765F2D]">Bill #{bill.bill_number}</p>
                    <h2 className="mt-1 text-2xl font-bold">{money(bill.total_amount, bill.currency)}</h2>
                    <p className="mt-1 text-sm text-[#66736A]">{bill.item_count} verified product request(s) · {bill.collection_counter || "Counter to be confirmed"}</p>
                  </div>
                  <span className="rounded-full bg-[#F5F1E7] px-3 py-1 text-xs font-semibold text-[#765F2D]">Awaiting counter payment</span>
                </div>
                <div className="mt-5 flex flex-col gap-3 border-t border-[#EEE8DC] pt-5 sm:flex-row sm:items-end sm:justify-between">
                  <label className="block text-sm font-medium">
                    Payment received as
                    <select
                      value={methods[bill.bill_id] || "cash"}
                      onChange={(event) => setMethods((current) => ({ ...current, [bill.bill_id]: event.target.value as "cash" | "upi" }))}
                      className="mt-2 block min-w-48 rounded-xl border border-[#CFC5B2] bg-white px-3 py-3 text-[#173B2F]"
                    >
                      <option value="cash">Cash</option>
                      <option value="upi">UPI at counter</option>
                    </select>
                  </label>
                  <button
                    type="button"
                    onClick={() => void confirmPayment(bill)}
                    disabled={savingId !== null}
                    className="rounded-full bg-[#355E3B] px-6 py-3 font-semibold text-white transition hover:bg-[#173B2F] disabled:cursor-wait disabled:opacity-60"
                  >
                    {savingId === bill.bill_id ? "Recording payment…" : "Confirm payment received"}
                  </button>
                </div>
                <p className="mt-3 text-xs leading-5 text-[#7A817B]">Only select UPI after checking the customer&apos;s successful UPI payment in your store&apos;s payment app. PocketMart records the in-store confirmation; it does not independently verify an external UPI transfer.</p>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
