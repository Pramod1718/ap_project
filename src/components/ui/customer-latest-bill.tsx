"use client";

import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { createClient } from "@/lib/supabase/client";
import { downloadReceiptPdf } from "@/lib/receipt-pdf";

type BillItem = {
  id: string;
  product_name: string;
  quantity: number;
  unit_price: number | string;
  gst_rate: number | string;
  gst_amount: number | string;
  line_total: number | string;
};

type Bill = {
  id: string;
  bill_number: number;
  subtotal: number | string;
  gst_total: number | string;
  total_amount: number | string;
  status: string;
  created_at: string;
};

type Payment = {
  status: string;
  payment_method: string;
  payment_channel: string;
  paid_at: string | null;
};

const currency = (value: number | string) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(Number(value));

export default function CustomerLatestBill() {
  const [bill, setBill] = useState<Bill | null>(null);
  const [items, setItems] = useState<BillItem[]>([]);
  const [payment, setPayment] = useState<Payment | null>(null);
  const [loading, setLoading] = useState(true);
  const cardRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const supabase = createClient();
    let active = true;
    const load = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!active || !user) return;
      const { data: latestBill, error } = await supabase
        .from("bills")
        .select("id,bill_number,subtotal,gst_total,total_amount,status,created_at")
        .eq("customer_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (!active) return;
      if (error || !latestBill) {
        setBill(null);
        setItems([]);
        setPayment(null);
        setLoading(false);
        return;
      }
      setBill(latestBill as Bill);
      const [{ data: billItems }, { data: paymentRow }] = await Promise.all([
        supabase.from("bill_items")
          .select("id,product_name,quantity,unit_price,gst_rate,gst_amount,line_total")
          .eq("bill_id", latestBill.id),
        supabase.from("payments")
          .select("status,payment_method,payment_channel,paid_at")
          .eq("bill_id", latestBill.id)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
      ]);
      if (!active) return;
      setItems((billItems || []) as BillItem[]);
      setPayment((paymentRow || null) as Payment | null);
      setLoading(false);
    };
    void load();
    const interval = window.setInterval(() => void load(), 10000);
    return () => { active = false; window.clearInterval(interval); };
  }, []);

  useEffect(() => {
    if (!bill || !cardRef.current) return;
    gsap.fromTo(cardRef.current,
      { autoAlpha: 0, y: 14 },
      { autoAlpha: 1, y: 0, duration: 0.5, ease: "power3.out", overwrite: true }
    );
  }, [bill?.id, payment?.status]);

  if (loading || !bill) return null;
  const paid = payment?.status === "success" && payment.payment_channel === "counter";

  return (
    <section ref={cardRef} data-gsap-dashboard aria-labelledby="latest-bill-title" className="mb-6 rounded-2xl border border-[#D9D1C1] bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#765F2D]">Your latest bill</p>
          <h2 id="latest-bill-title" className="mt-1 text-xl font-bold text-[#173B2F]">Bill #{bill.bill_number}</h2>
          <p className="mt-1 text-xs text-[#665F52]">{new Date(bill.created_at).toLocaleString("en-IN")}</p>
        </div>
        <span className={paid ? "rounded-full bg-[#E5EFE3] px-3 py-1 text-xs font-semibold text-[#2E653C]" : "rounded-full bg-[#F5EBD2] px-3 py-1 text-xs font-semibold text-[#765F2D]"}>
          {paid ? "Paid at counter" : bill.status === "pending" ? "Awaiting counter payment" : bill.status}
        </span>
      </div>
      <div className="mt-4 divide-y divide-[#EEE8DC]">
        {items.map((item) => (
          <div key={item.id} className="flex justify-between gap-4 py-3 text-sm">
            <span className="text-[#526157]">{item.product_name} × {item.quantity}</span>
            <span className="font-medium tabular-nums text-[#173B2F]">{currency(item.line_total)}</span>
          </div>
        ))}
      </div>
      <div className="mt-3 space-y-2 border-t border-[#D9D1C1] pt-4 text-sm">
        <div className="flex justify-between"><span className="text-[#66736A]">Subtotal</span><span>{currency(bill.subtotal)}</span></div>
        <div className="flex justify-between"><span className="text-[#66736A]">GST</span><span>{currency(bill.gst_total)}</span></div>
        <div className="flex justify-between pt-2 text-base font-bold text-[#173B2F]"><span>Total</span><span>{currency(bill.total_amount)}</span></div>
        {paid && <p className="pt-2 text-xs text-[#47714C]">Payment recorded as {payment?.payment_method === "upi" ? "UPI at counter" : "cash at counter"}{payment?.paid_at ? " · " + new Date(payment.paid_at).toLocaleString("en-IN") : ""}.</p>}
        {!paid && <p className="pt-2 text-xs leading-5 text-[#7A817B]">Show this bill at your assigned collection counter. Staff will record payment after receiving it.</p>}
      </div>
      <div className="mt-5 border-t border-[#EEE8DC] pt-4">
        <button
          type="button"
          onClick={() => downloadReceiptPdf(bill, items, payment)}
          className="min-h-11 w-full rounded-full bg-[#355E3B] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#173B2F]"
        >
          Download receipt PDF
        </button>
        <p className="mt-2 text-center text-xs text-[#665F52]">A copy of this receipt is available here in your dashboard.</p>
      </div>
    </section>
  );
}
