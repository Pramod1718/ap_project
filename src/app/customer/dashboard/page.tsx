
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export default function CustomerDashboard() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [signingOut, setSigningOut] = useState(false);
  const [startingShopping, setStartingShopping] = useState(false);
  const [customerId, setCustomerId] = useState("");
  const [sessionStatus, setSessionStatus] = useState("");
  const [sessionMessage, setSessionMessage] = useState("");

  async function startShopping() {
    setStartingShopping(true);
    setSessionMessage("");

    try {
      const supabase = createClient();

      const { data, error } = await supabase.rpc(
        "start_daily_shopping_session"
      );

      if (error) {
        setCustomerId("");
        setSessionStatus("");
        setSessionMessage(error.message);
        return;
      }

      const session = Array.isArray(data) ? data[0] : data;
      const code = session?.session_code;

      if (!code) {
        setCustomerId("");
        setSessionStatus("");
        setSessionMessage(
          "Your shopping ID could not be retrieved. Please try again."
        );
        return;
      }

      setCustomerId(String(code));
      setSessionStatus(session.status ?? "active");

      setSessionMessage(
        "Your shopping ID is ready. You can use it today."
      );
    } catch {
      setSessionMessage("Something went wrong. Please try again.");
    } finally {
      setStartingShopping(false);
    }
  }

  useEffect(() => {
    let active = true;

    async function checkUser() {
      const supabase = createClient();

      const { data, error } = await supabase.auth.getUser();

      if (!active) return;

      if (error || !data.user) {
        router.replace("/login");
        return;
      }

      setEmail(data.user.email ?? "");

      // Automatically create or retrieve today's shopping session.
      await startShopping();

      if (active) {
        setLoading(false);
      }
    }

    checkUser();

    return () => {
      active = false;
    };
  }, [router]);

  const handleLogout = async () => {
    setSigningOut(true);

    const supabase = createClient();
    const { error } = await supabase.auth.signOut();

    if (error) {
      alert(error.message);
      setSigningOut(false);
      return;
    }

    router.replace("/login");
    router.refresh();
  };

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-[#F7F5EE]">
        <div className="text-center">
          <p className="text-[#173B2F] font-semibold">
            Loading your PocketMart dashboard...
          </p>
          <p className="text-sm text-[#6B756D] mt-2">
            Preparing your shopping ID.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#F7F5EE] text-[#173B2F]">
      <header className="bg-[#173B2F] text-white px-6 py-5">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              PocketMart
            </h1>
            <p className="text-sm text-white/70">
              Scan. Select. Collect.
            </p>
          </div>

          <button
            onClick={handleLogout}
            disabled={signingOut}
            className="rounded-full border border-white/30 px-5 py-2 text-sm font-medium hover:bg-white/10 disabled:opacity-50"
          >
            {signingOut ? "Signing out..." : "Log out"}
          </button>
        </div>
      </header>

      <section className="max-w-7xl mx-auto px-6 py-10">
        <div className="mb-8">
          <p className="text-sm font-semibold text-[#A68A45] uppercase tracking-wider">
            Customer dashboard
          </p>

          <h2 className="text-3xl md:text-4xl font-bold mt-2">
            Welcome to PocketMart!
          </h2>

          <p className="text-[#6B756D] mt-2">
            Your in-store shopping experience starts here.
          </p>
        </div>

        <div className="bg-white border border-[#B6A58A]/40 rounded-3xl p-6 shadow-sm mb-8">
          <p className="text-sm text-[#6B756D] mb-2">
            Signed in as
          </p>

          <p className="font-semibold break-all">
            {email}
          </p>

          <div className="mt-5 pt-5 border-t border-[#B6A58A]/30">
            <p className="text-sm text-[#6B756D]">
              Your Daily Customer ID
            </p>

            {customerId ? (
              <>
                <p className="text-5xl font-bold text-[#355E3B] mt-3">
                  {customerId}
                </p>

                <p className="text-sm text-[#355E3B] font-medium mt-2">
                  Shopping session: {sessionStatus}
                </p>
              </>
            ) : (
              <p className="text-lg font-semibold mt-2">
                {startingShopping
                  ? "Assigning your ID..."
                  : "ID not available"}
              </p>
            )}

            <p className="text-xs text-[#8A8F88] mt-3">
              Your ID is valid for today's shopping session.
            </p>

            <button
              onClick={startShopping}
              disabled={startingShopping}
              className="mt-5 rounded-full bg-[#355E3B] text-white px-7 py-3 font-semibold hover:bg-[#173B2F] disabled:opacity-50 disabled:cursor-not-allowed transition"
            >
              {startingShopping
                ? "Preparing your ID..."
                : customerId
                  ? "Refresh Today's ID"
                  : "Try Again"}
            </button>

            {sessionMessage && (
              <p
                role="status"
                className={`mt-4 text-sm ${
                  customerId ? "text-[#355E3B]" : "text-red-600"
                }`}
              >
                {sessionMessage}
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* SCAN PRODUCTS */}
          <div className="bg-white rounded-3xl border border-[#B6A58A]/40 p-6 shadow-sm">
            <div className="w-12 h-12 rounded-2xl bg-[#355E3B]/10 flex items-center justify-center text-2xl mb-5">
              📷
            </div>

            <h3 className="text-xl font-bold">Scan Products</h3>

            <p className="text-sm text-[#6B756D] mt-2">
              Scan supermarket product barcodes and view their details.
            </p>

            <Link
              href="/customer/scan"
              className="inline-flex mt-5 items-center justify-center rounded-full bg-[#355E3B] text-white px-6 py-3 font-semibold hover:bg-[#173B2F] transition"
            >
              Scan Product
            </Link>
          </div>

          {/* MY CART */}
          <div className="bg-white rounded-3xl border border-[#B6A58A]/40 p-6 shadow-sm">
            <div className="w-12 h-12 rounded-2xl bg-[#A68A45]/10 flex items-center justify-center text-2xl mb-5">
              🛒
            </div>

            <h3 className="text-xl font-bold">My Cart</h3>

            <p className="text-sm text-[#6B756D] mt-2">
              View selected products, quantities and your total amount.
            </p>

            <p className="text-xs text-[#A68A45] font-semibold mt-5">
              Coming soon
            </p>
          </div>

          {/* MY ORDERS */}
          <div className="bg-white rounded-3xl border border-[#B6A58A]/40 p-6 shadow-sm">
            <div className="w-12 h-12 rounded-2xl bg-[#173B2F]/10 flex items-center justify-center text-2xl mb-5">
              📦
            </div>

            <h3 className="text-xl font-bold">My Orders</h3>

            <p className="text-sm text-[#6B756D] mt-2">
              Track your product requests and collection status.
            </p>

            <p className="text-xs text-[#A68A45] font-semibold mt-5">
              Coming soon
            </p>
          </div>
        </div>

        <div className="mt-8 rounded-3xl bg-[#173B2F] text-white p-7 md:p-9">
          <p className="text-sm text-[#D7C79E] font-semibold">
            THE POCKETMART EXPERIENCE
          </p>

          <h3 className="text-2xl md:text-3xl font-bold mt-3">
            Shopping made simpler.
          </h3>

          <p className="text-white/70 mt-3 max-w-xl">
            Scan the products you need, select your items
            and collect them with assistance from our staff.
          </p>
        </div>
      </section>

      <footer className="text-center text-sm text-[#8A8F88] py-6">
        © PocketMart. All rights reserved.
      </footer>
    </main>
  );
}
