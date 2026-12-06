"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type TaskStatus = "pending" | "accepted" | "verified" | "delivered" | "cancelled";
type CounterTask = {
  id: string;
  customer_id: string;
  assigned_staff_id: string | null;
  status: TaskStatus;
  collection_counter: string | null;
  requested_at: string;
  cart_items: {
    cart_id: string;
    quantity: number;
    price_at_addition: number | string;
    products: { name: string; barcode: string; brand: string | null } | null;
  } | null;
};
type Bill = {
  id: string;
  bill_number: number;
  cart_id: string;
  customer_id: string;
  subtotal: number | string;
  gst_total: number | string;
  total_amount: number | string;
  currency: string;
  status: string;
  created_at: string;
};
type BillItem = {
  id: string;
  bill_id: string;
  product_name: string;
  quantity: number;
  unit_price: number | string;
  gst_rate: number | string;
  gst_amount: number | string;
  line_total: number | string;
};
type Payment = {
  bill_id: string;
  status: string;
  payment_method: string;
  payment_channel: string;
  paid_at: string | null;
};
type PaymentQueueBill = {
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

const money = (amount: number | string, currency = "INR") =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: currency || "INR" }).format(Number(amount || 0));

function paymentLabel(payment?: Payment) {
  if (!payment) return "Awaiting payment";
  if (payment.status !== "success") return "Payment not completed";
  if (payment.payment_method?.toLowerCase() === "cash") return "Paid in cash";
  if (payment.payment_method?.toLowerCase() === "upi" || payment.payment_channel === "online") return "Paid online";
  return `Paid · ${payment.payment_method || payment.payment_channel || "Recorded"}`;
}

export default function CounterDashboardPage() {
  const router = useRouter();
  const [tasks, setTasks] = useState<CounterTask[]>([]);
  const [bills, setBills] = useState<Bill[]>([]);
  const [billItems, setBillItems] = useState<BillItem[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [paymentQueue, setPaymentQueue] = useState<PaymentQueueBill[]>([]);
  const [customers, setCustomers] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState<CounterFilter>("All counters");
  const [methods, setMethods] = useState<Record<string, "cash" | "upi">>({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadDashboard = useCallback(async () => {
    const supabase = createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) { router.replace("/staff/login"); return; }

    const { data: profile, error: profileError } = await supabase
      .from("profiles").select("role").eq("id", user.id).single();
    if (profileError || !profile || !["staff", "admin"].includes(profile.role)) {
      router.replace("/staff/login");
      return;
    }
    if (profile.role === "staff") {
      const { data: dutyRows, error: dutyError } = await supabase.rpc("get_my_active_staff_duty");
      if (dutyError) { setError("Your duty assignment could not be verified."); setLoading(false); return; }
      const activeDuty = Array.isArray(dutyRows) ? dutyRows[0] : dutyRows;
      if (activeDuty?.duty !== "counter") { router.replace(activeDuty?.duty === "collection" ? "/staff/dashboard" : "/staff/no-duty"); return; }
    }
    if (profile.role === "admin") {
      const { data: assurance } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (assurance?.currentLevel !== "aal2") { router.replace("/admin/login"); return; }
    }

    const [taskResult, queueResult] = await Promise.all([
      supabase.from("staff_tasks").select(`
        id,customer_id,assigned_staff_id,status,collection_counter,requested_at,
        cart_items (cart_id,quantity,price_at_addition,products (name,barcode,brand))
      `).in("status", ["pending", "accepted", "verified", "delivered", "cancelled"])
        .order("requested_at", { ascending: false }).limit(250),
      supabase.rpc("get_staff_counter_payment_queue"),
    ]);

    if (taskResult.error) setError(taskResult.error.message);
    else setTasks((taskResult.data || []) as unknown as CounterTask[]);
    if (queueResult.error) setError(queueResult.error.message);
    else setPaymentQueue((queueResult.data || []) as PaymentQueueBill[]);

    const taskRows = (taskResult.data || []) as unknown as CounterTask[];
    const cartIds = [...new Set(taskRows.map((task) => task.cart_items?.cart_id).filter((id): id is string => Boolean(id)))];
    const customerIds = [...new Set(taskRows.map((task) => task.customer_id))];

    if (customerIds.length) {
      const { data: profileRows } = await supabase.from("profiles").select("id,full_name").in("id", customerIds);
      const names: Record<string, string> = {};
      (profileRows || []).forEach((row) => { names[row.id] = row.full_name || "Customer"; });
      setCustomers(names);
    } else setCustomers({});

    if (cartIds.length) {
      const { data: billRows, error: billError } = await supabase.from("bills")
        .select("id,bill_number,cart_id,customer_id,subtotal,gst_total,total_amount,currency,status,created_at")
        .in("cart_id", cartIds).order("created_at", { ascending: false });
      if (billError) setError(billError.message);
      const foundBills = (billRows || []) as Bill[];
      setBills(foundBills);
      const billIds = foundBills.map((bill) => bill.id);
      if (billIds.length) {
        const [itemsResult, paymentResult] = await Promise.all([
          supabase.from("bill_items").select("id,bill_id,product_name,quantity,unit_price,gst_rate,gst_amount,line_total").in("bill_id", billIds),
          supabase.from("payments").select("bill_id,status,payment_method,payment_channel,paid_at").in("bill_id", billIds).order("created_at", { ascending: false }),
        ]);
        if (itemsResult.error) setError(itemsResult.error.message);
        else setBillItems((itemsResult.data || []) as BillItem[]);
        if (paymentResult.error) setError(paymentResult.error.message);
        else {
          const latestByBill = new Map<string, Payment>();
          ((paymentResult.data || []) as Payment[]).forEach((payment) => {
            if (!latestByBill.has(payment.bill_id)) latestByBill.set(payment.bill_id, payment);
          });
          setPayments([...latestByBill.values()]);
        }
      } else { setBillItems([]); setPayments([]); }
    } else { setBills([]); setBillItems([]); setPayments([]); }

    setLoading(false);
  }, [router]);

  useEffect(() => {
    void loadDashboard();
    const interval = window.setInterval(() => void loadDashboard(), 10000);
    return () => window.clearInterval(interval);
  }, [loadDashboard]);

  const visibleTasks = useMemo(
    () => filter === "All counters" ? tasks : tasks.filter((task) => task.collection_counter === filter),
    [tasks, filter],
  );
  const visibleBills = useMemo(
    () => filter === "All counters" ? paymentQueue : paymentQueue.filter((bill) => bill.collection_counter === filter),
    [paymentQueue, filter],
  );
  const billByCart = useMemo(() => new Map(bills.map((bill) => [bill.cart_id, bill])), [bills]);
  const paymentByBill = useMemo(() => new Map(payments.map((payment) => [payment.bill_id, payment])), [payments]);
  const stats = {
    requests: tasks.filter((task) => ["pending", "accepted", "verified"].includes(task.status)).length,
    ready: tasks.filter((task) => task.status === "verified").length,
    waiting: paymentQueue.length,
    completed: tasks.filter((task) => task.status === "delivered").length,
  };
  const outstanding = paymentQueue.reduce((sum, bill) => sum + Number(bill.total_amount || 0), 0);

  async function confirmPayment(bill: PaymentQueueBill) {
    if (savingId) return;
    setSavingId(bill.bill_id);
    setError(""); setMessage("");
    const supabase = createClient();
    const { data, error: paymentError } = await supabase.rpc("confirm_counter_payment", {
      p_bill_id: bill.bill_id,
      p_payment_method: methods[bill.bill_id] || "cash",
      p_counter_reference: null,
    });
    if (paymentError || !data?.success) setError(paymentError?.message || "Payment could not be recorded.");
    else {
      setMessage(`Payment recorded for bill #${bill.bill_number}. You can now mark each handed-over product as collected.`);
      await loadDashboard();
    }
    setSavingId(null);
  }

  async function markCollected(task: CounterTask) {
    if (savingId) return;
    setSavingId(task.id);
    setError(""); setMessage("");
    const supabase = createClient();
    const { data, error: updateError } = await supabase.rpc("mark_staff_task_delivered_at_counter", { p_task_id: task.id });
    if (updateError || !data?.success) setError(updateError?.message || "Could not update the collection status.");
    else {
      setMessage(`${task.cart_items?.products?.name || "Product"} marked as collected by the customer.`);
      await loadDashboard();
    }
    setSavingId(null);
  }

  return (
    <main className="min-h-screen bg-[#F7F5EE] px-4 py-7 text-[#173B2F] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#765F2D]">PocketMart · Store operations</p>
            <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight sm:text-4xl">Counter dashboard</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[#687368]">Customer requests, collection status, bills and payment records in one counter workspace.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void loadDashboard()} className="rounded-full bg-[#173B2F] px-5 py-2.5 text-sm font-semibold text-white">Refresh dashboard</button>
          </div>
        </header>

        <section aria-label="Counter overview" className="mb-7 grid grid-cols-2 gap-3 xl:grid-cols-4">
          {[
            { label: "Active requests", value: stats.requests },
            { label: "Products verified", value: stats.ready },
            { label: "Bills awaiting payment", value: stats.waiting },
            { label: "Products collected", value: stats.completed },
          ].map((item) => (
            <article key={item.label} className="rounded-2xl border border-[#DED7C8] bg-white p-4 shadow-sm sm:p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#7A817B]">{item.label}</p>
              <p className="mt-2 text-3xl font-semibold tabular-nums">{item.value}</p>
            </article>
          ))}
        </section>

        <section className="mb-7 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DED7C8] bg-[#F0EDE3] p-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#7A817B]">Outstanding bills</p>
            <p className="mt-1 text-2xl font-semibold">{money(outstanding)}</p>
          </div>
          <p className="max-w-xl text-xs leading-5 text-[#687368]">Bills enter the payment queue only after every requested product has been scanned and verified.</p>
        </section>

        {error && <p role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</p>}
        {message && <p role="status" className="mb-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">{message}</p>}

        <div className="mb-7 flex flex-wrap items-center gap-2" aria-label="Filter by counter">
          {filters.map((item) => (
            <button key={item} type="button" onClick={() => setFilter(item)} aria-pressed={filter === item}
              className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${filter === item ? "border-[#173B2F] bg-[#173B2F] text-white" : "border-[#CFC5B2] bg-white text-[#355E3B] hover:bg-[#E5EFE3]"}`}>
              {item}
            </button>
          ))}
        </div>

        <section className="mb-10">
          <div className="mb-4 flex items-end justify-between gap-3">
            <div><p className="text-xs font-bold uppercase tracking-wider text-[#765F2D]">Live customer queue</p><h2 className="mt-1 text-2xl font-semibold">Customer product requests</h2></div>
            <span className="text-sm text-[#687368]">{visibleTasks.length} request(s)</span>
          </div>
          {loading ? <div className="rounded-2xl border border-[#DED7C8] bg-white p-7 text-sm">Loading customer requests…</div> :
            visibleTasks.length === 0 ? <div className="rounded-2xl border border-[#DED7C8] bg-white p-8 text-sm text-[#687368]">No customer requests for this counter.</div> :
            <div className="overflow-x-auto rounded-2xl border border-[#DED7C8] bg-white">
              <table className="w-full min-w-[850px] text-left text-sm">
                <thead className="bg-[#F0EDE3] text-xs uppercase tracking-wider text-[#687368]"><tr><th className="p-4">Customer</th><th className="p-4">Requested product</th><th className="p-4">Qty</th><th className="p-4">Counter</th><th className="p-4">Request time</th><th className="p-4">Status / action</th></tr></thead>
                <tbody>
                  {visibleTasks.map((task) => {
                    const product = task.cart_items?.products;
                    const bill = task.cart_items?.cart_id ? billByCart.get(task.cart_items.cart_id) : undefined;
                    const paid = bill?.status === "paid" || (bill ? paymentByBill.get(bill.id)?.status === "success" : false);
                    return <tr key={task.id} className="border-t border-[#EEE8DC] align-top">
                      <td className="p-4 font-semibold">{customers[task.customer_id] || "Customer"}</td>
                      <td className="p-4"><div className="font-semibold">{product?.name || "Product"}</div><div className="mt-1 text-xs text-[#7A817B]">{product?.brand || ""} {product?.barcode ? `· ${product.barcode}` : ""}</div></td>
                      <td className="p-4 tabular-nums">{task.cart_items?.quantity ?? "—"}</td>
                      <td className="p-4">{task.collection_counter || "Not assigned"}</td>
                      <td className="p-4 whitespace-nowrap">{new Date(task.requested_at).toLocaleString("en-IN")}</td>
                      <td className="p-4">
                        <span className="inline-flex rounded-full bg-[#F5F1E7] px-3 py-1 text-xs font-semibold capitalize">{task.status === "verified" ? "Ready for payment" : task.status === "delivered" ? "Collected" : task.status}</span>
                        {task.status === "verified" && <button type="button" onClick={() => void markCollected(task)} disabled={!paid || savingId !== null}
                          className="mt-2 block rounded-full bg-[#355E3B] px-4 py-2 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-40">
                          {savingId === task.id ? "Saving…" : paid ? "Mark product collected" : "Waiting for payment"}
                        </button>}
                      </td>
                    </tr>;
                  })}
                </tbody>
              </table>
            </div>}
        </section>

        <section className="mb-10">
          <div className="mb-4 flex items-end justify-between gap-3">
            <div><p className="text-xs font-bold uppercase tracking-wider text-[#765F2D]">Checkout</p><h2 className="mt-1 text-2xl font-semibold">Bills awaiting payment</h2></div>
            <span className="text-sm text-[#687368]">{visibleBills.length} bill(s)</span>
          </div>
          {loading ? <div className="rounded-2xl border border-[#DED7C8] bg-white p-7 text-sm">Loading bills…</div> :
            visibleBills.length === 0 ? <div className="rounded-2xl border border-[#DED7C8] bg-white p-8 text-sm text-[#687368]">No bills are waiting for payment.</div> :
            <div className="grid gap-4 xl:grid-cols-2">
              {visibleBills.map((bill) => {
                const customerBill = bills.find((row) => row.id === bill.bill_id);
                const items = billItems.filter((item) => item.bill_id === bill.bill_id);
                return <article key={bill.bill_id} className="rounded-2xl border border-[#DED7C8] bg-white p-5 shadow-sm sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div><p className="text-xs font-bold uppercase tracking-wider text-[#765F2D]">Bill #{bill.bill_number}</p><p className="mt-2 text-3xl font-semibold">{money(bill.total_amount, bill.currency)}</p><p className="mt-1 text-sm text-[#687368]">{customers[bill.customer_id] || "Customer"} · {bill.item_count} item(s)</p></div>
                    <span className="rounded-full bg-[#F5F1E7] px-3 py-1.5 text-xs font-bold text-[#765F2D]">{bill.collection_counter || "Counter unassigned"}</span>
                  </div>
                  <div className="mt-4 divide-y divide-[#EEE8DC] border-y border-[#EEE8DC]">
                    {items.length ? items.map((item) => <div key={item.id} className="flex justify-between gap-4 py-3 text-sm"><span>{item.product_name} × {item.quantity}</span><span className="font-semibold tabular-nums">{money(item.line_total, bill.currency)}</span></div>) : <p className="py-3 text-sm text-[#7A817B]">Bill item details are not available.</p>}
                  </div>
                  {customerBill && <div className="mt-3 space-y-1 text-sm text-[#687368]"><div className="flex justify-between"><span>Subtotal</span><span>{money(customerBill.subtotal, bill.currency)}</span></div><div className="flex justify-between"><span>GST</span><span>{money(customerBill.gst_total, bill.currency)}</span></div><div className="flex justify-between font-bold text-[#173B2F]"><span>Total</span><span>{money(customerBill.total_amount, bill.currency)}</span></div></div>}
                  <label className="mt-4 block text-sm font-semibold">Payment received as
                    <select value={methods[bill.bill_id] || "cash"} onChange={(event) => setMethods((current) => ({ ...current, [bill.bill_id]: event.target.value as "cash" | "upi" }))}
                      className="mt-2 block min-h-12 w-full rounded-xl border border-[#CFC5B2] bg-white px-3 text-[#173B2F]"><option value="cash">Cash</option><option value="upi">Online / UPI</option></select>
                  </label>
                  <button type="button" onClick={() => void confirmPayment(bill)} disabled={savingId !== null}
                    className="mt-4 min-h-12 w-full rounded-full bg-[#355E3B] px-5 py-3 text-sm font-bold text-white disabled:cursor-wait disabled:opacity-60">
                    {savingId === bill.bill_id ? "Recording payment…" : "Confirm payment received"}
                  </button>
                  <p className="mt-3 text-xs leading-5 text-[#7A817B]">Select Online / UPI only after checking the successful transfer in the store payment app.</p>
                </article>;
              })}
            </div>}
        </section>

        <section>
          <div className="mb-4"><p className="text-xs font-bold uppercase tracking-wider text-[#765F2D]">Recent receipts</p><h2 className="mt-1 text-2xl font-semibold">Customer bills and payment method</h2></div>
          {bills.length === 0 ? <div className="rounded-2xl border border-[#DED7C8] bg-white p-7 text-sm text-[#687368]">No bills have been created for the visible requests yet.</div> :
            <div className="overflow-x-auto rounded-2xl border border-[#DED7C8] bg-white">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="bg-[#F0EDE3] text-xs uppercase tracking-wider text-[#687368]"><tr><th className="p-4">Bill</th><th className="p-4">Customer</th><th className="p-4">Amount</th><th className="p-4">Payment method</th><th className="p-4">Bill status</th><th className="p-4">Date</th></tr></thead>
                <tbody>{bills.map((bill) => {
                  const payment = paymentByBill.get(bill.id);
                  return <tr key={bill.id} className="border-t border-[#EEE8DC]"><td className="p-4 font-semibold">#{bill.bill_number}</td><td className="p-4">{customers[bill.customer_id] || "Customer"}</td><td className="p-4 font-semibold">{money(bill.total_amount, bill.currency)}</td><td className="p-4">{paymentLabel(payment)}</td><td className="p-4 capitalize">{bill.status}</td><td className="p-4 whitespace-nowrap">{new Date(bill.created_at).toLocaleString("en-IN")}</td></tr>;
                })}</tbody>
              </table>
            </div>}
        </section>
        <p className="mt-7 text-center text-xs text-[#7A817B]">Dashboard refreshes automatically every 10 seconds. Customer collection can be confirmed after payment is recorded.</p>
      </div>
    </main>
  );
}
