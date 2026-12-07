"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function NoDutyPage() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState("");

  const checkDuty = useCallback(async () => {
    const supabase = createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      router.replace("/staff/login");
      return;
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError || profile?.role !== "staff") {
      router.replace("/staff/login");
      return;
    }

    const { data, error: dutyError } = await supabase.rpc("get_my_active_staff_duty");
    if (dutyError) {
      setError("We could not check your current assignment. Please contact the administrator.");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- the asynchronous duty lookup has completed.
      setChecking(false);
      return;
    }

    const activeDuty = Array.isArray(data) ? data[0] : data;
    if (activeDuty?.duty === "collection") {
      router.replace("/staff/dashboard");
      return;
    }
    if (activeDuty?.duty === "counter") {
      router.replace("/staff/counter");
      return;
    }

    // eslint-disable-next-line react-hooks/set-state-in-effect -- the asynchronous duty lookup has completed.
    setChecking(false);
  }, [router]);

  useEffect(() => {
    void checkDuty();
    const interval = window.setInterval(() => void checkDuty(), 8000);
    const onFocus = () => void checkDuty();
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, [checkDuty]);

  return (
    <main className="flex min-h-[75vh] items-center justify-center bg-[#F7F5EE] px-5 text-[#173B2F]">
      <section className="max-w-lg rounded-3xl border border-[#DED7C8] bg-white p-8 text-center">
        <p className="text-xs font-bold uppercase tracking-[.18em] text-[#765F2D]">PocketMart staff</p>
        <h1 className="mt-3 text-2xl font-semibold">No active duty assigned</h1>
        <p className="mt-3 text-sm leading-6 text-[#687368]">
          Your account is active, but no collection or counter schedule is active right now.
          This page checks for a new assignment automatically.
        </p>
        {checking && <p className="mt-4 text-xs text-[#687368]">Checking your assignment…</p>}
        {error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}
        <button
          type="button"
          onClick={() => void checkDuty()}
          className="mt-6 rounded-full bg-[#173B2F] px-5 py-3 text-sm font-semibold text-white"
        >
          Check again
        </button>
        <button
          type="button"
          onClick={async () => {
            const supabase = createClient();
            await supabase.auth.signOut();
            router.replace("/staff/login");
          }}
          className="ml-3 rounded-full border border-[#DED7C8] px-5 py-3 text-sm font-semibold"
        >
          Sign out
        </button>
      </section>
    </main>
  );
}
