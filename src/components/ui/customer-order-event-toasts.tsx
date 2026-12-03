"use client";

import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { createClient } from "@/lib/supabase/client";

type OrderEvent = {
  id: string;
  event_type: "accepted" | "counter_assigned" | "verified" | "delivered";
  title: string;
  message: string;
  product_name: string;
  counter: string | null;
  created_at: string;
};

export default function CustomerOrderEventToasts() {
  const [events, setEvents] = useState<OrderEvent[]>([]);
  const [customerId, setCustomerId] = useState("");
  const toastRefs = useRef(new Map<string, HTMLDivElement>());
  const knownIds = useRef(new Set<string>());

  useEffect(() => {
    const supabase = createClient();
    let active = true;
    const load = async (initial = false) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!active || !user) return;
      setCustomerId(user.id);
      const { data, error } = await supabase
        .from("customer_order_events")
        .select("id,event_type,title,message,product_name,counter,created_at")
        .eq("customer_id", user.id)
        .order("created_at", { ascending: false })
        .limit(8);
      if (!active || error) return;
      const rows = (data || []) as OrderEvent[];
      if (initial) {
        rows.forEach((event) => knownIds.current.add(event.id));
        return;
      }
      const fresh = rows.filter((event) => {
        if (knownIds.current.has(event.id)) return false;
        knownIds.current.add(event.id);
        return true;
      });
      if (fresh.length > 0) setEvents((current) => [...fresh, ...current].slice(0, 3));
    };
    void load(true);
    const interval = window.setInterval(() => void load(), 10000);
    return () => { active = false; window.clearInterval(interval); };
  }, []);

  useEffect(() => {
    if (!customerId) return;
    const supabase = createClient();
    const channel = supabase
      .channel("customer-order-event-toast-" + customerId)
      .on("postgres_changes", {
        event: "INSERT",
        schema: "public",
        table: "customer_order_events",
        filter: "customer_id=eq." + customerId,
      }, (payload) => {
        const event = payload.new as OrderEvent;
        if (!event?.id || knownIds.current.has(event.id)) return;
        knownIds.current.add(event.id);
        setEvents((current) => [event, ...current].slice(0, 8));
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [customerId]);

  useEffect(() => {
    events.forEach((event, index) => {
      const element = toastRefs.current.get(event.id);
      if (!element) return;
      gsap.fromTo(element,
        { autoAlpha: 0, y: -12, x: 12, scale: 0.97 },
        { autoAlpha: 1, y: 0, x: 0, scale: 1, duration: 0.42, delay: index === 0 ? 0 : 0.04, ease: "power3.out", overwrite: true }
      );
    });
  }, [events]);

  useEffect(() => {
    if (events.length === 0) return;
    const timers = events.map((event) =>
      window.setTimeout(() => {
        setEvents((current) => current.filter((item) => item.id !== event.id));
      }, 7000)
    );
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [events]);

  if (events.length === 0) return null;
  return (
    <aside aria-label="Live order updates" aria-live="polite" className="pointer-events-none fixed right-4 top-4 z-[70] flex w-[min(92vw,360px)] flex-col gap-2">
      {events.slice(0, 3).map((event) => (
        <div
          key={event.id}
          ref={(node) => { if (node) toastRefs.current.set(event.id, node); else toastRefs.current.delete(event.id); }}
          className="pointer-events-auto rounded-2xl border border-[#C9D9C2] bg-white/95 p-4 shadow-xl backdrop-blur-sm"
        >
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#E5EFE3] font-bold text-[#355E3B]">
              {event.event_type === "delivered" ? "✓" : event.event_type === "verified" ? "✓" : "•"}
            </span>
            <div className="min-w-0 flex-1">
              <strong className="block text-sm text-[#173B2F]">{event.title}</strong>
              <p className="mt-1 text-xs leading-5 text-[#59665D]">{event.message}</p>
              <time className="mt-2 block text-[10px] text-[#8A918B]" dateTime={event.created_at}>
                {new Date(event.created_at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
              </time>
            </div>
            <button type="button" aria-label="Dismiss update" onClick={() => setEvents((current) => current.filter((item) => item.id !== event.id))} className="shrink-0 text-xs text-[#7A817B]">×</button>
          </div>
        </div>
      ))}
    </aside>
  );
}
