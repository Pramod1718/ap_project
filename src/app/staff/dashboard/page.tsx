
"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type StaffTask = {
  id: string;
  customer_id: string;
  assigned_staff_id: string | null;
  status: string;
  requested_at: string;
  accepted_at: string | null;
  cart_items: {
    quantity: number;
    price_at_addition: number;
    products: {
      name: string;
      barcode: string;
      brand: string | null;
    } | null;
  } | null;
};

type CustomerProfile = {
  id: string;
  full_name: string | null;
};

export default function StaffDashboard() {
  const supabase = createClient();

  const [tasks, setTasks] = useState<StaffTask[]>([]);
  const [customers, setCustomers] = useState<
    Record<string, string>
  >({});
  const [staffId, setStaffId] = useState("");
  const [staffName, setStaffName] = useState("Staff");
  const [loading, setLoading] = useState(true);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      window.location.href = "/staff/login";
      return;
    }

    setStaffId(user.id);

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("full_name, role")
      .eq("id", user.id)
      .single();

    if (
      profileError ||
      !profile ||
      !["staff", "admin"].includes(profile.role)
    ) {
      await supabase.auth.signOut();
      window.location.href = "/staff/login";
      return;
    }

    setStaffName(profile.full_name || "Staff");

    const { data, error: taskError } = await supabase
      .from("staff_tasks")
      .select(`
        id,
        customer_id,
        assigned_staff_id,
        status,
        requested_at,
        accepted_at,
        cart_items (
          quantity,
          price_at_addition,
          products (
            name,
            barcode,
            brand
          )
        )
      `)
      .in("status", ["pending", "accepted"])
      .order("requested_at", { ascending: false });

    if (taskError) {
      setError(taskError.message);
      setLoading(false);
      return;
    }

    const taskList = (data || []) as unknown as StaffTask[];
    setTasks(taskList);

    const customerIds = [
      ...new Set(taskList.map((task) => task.customer_id)),
    ];

    if (customerIds.length > 0) {
      const { data: customerData } = await supabase
        .from("profiles")
        .select("id, full_name")
        .in("id", customerIds);

      const customerMap: Record<string, string> = {};

      (customerData || []).forEach((customer: CustomerProfile) => {
        customerMap[customer.id] = customer.full_name || "Customer";
      });

      setCustomers(customerMap);
    } else {
      setCustomers({});
    }

    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  async function acceptTask(taskId: string) {
    setAcceptingId(taskId);
    setError("");
    setMessage("");

    const { error: rpcError } = await supabase.rpc(
      "accept_staff_task",
      { p_task_id: taskId }
    );

    if (rpcError) {
      setError(rpcError.message);
    } else {
      setMessage("Task accepted successfully.");
      await loadDashboard();
    }

    setAcceptingId(null);
  }

  const availableTasks = tasks.filter(
    (task) =>
      task.status === "pending" &&
      task.assigned_staff_id === null
  );

  const myTasks = tasks.filter(
    (task) =>
      task.assigned_staff_id === staffId &&
      task.status === "accepted"
  );

  function TaskCard({
    task,
    showAccept = false,
  }: {
    task: StaffTask;
    showAccept?: boolean;
  }) {
    const item = task.cart_items;
    const product = item?.products;

    return (
      <div className="rounded-2xl border border-[#B6A58A]/50 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-semibold text-[#355E3B]">
            Customer: {customers[task.customer_id] || "Customer"}
          </span>

          <span className="rounded-full bg-[#F7F5EE] px-3 py-1 text-xs font-semibold text-[#173B2F]">
            {task.status.toUpperCase()}
          </span>
        </div>

        <h3 className="mt-4 text-lg font-bold text-[#173B2F]">
          {product?.name || "Product"}
        </h3>

        {product?.brand && (
          <p className="mt-1 text-sm text-gray-500">
            Brand: {product.brand}
          </p>
        )}

        <div className="mt-3 space-y-1 text-sm text-gray-600">
          <p>Barcode: {product?.barcode || "Not available"}</p>
          <p>Quantity: {item?.quantity ?? "N/A"}</p>
          <p>
            Requested: {new Date(task.requested_at).toLocaleString()}
          </p>
        </div>

        {showAccept && (
          <button
            onClick={() => acceptTask(task.id)}
            disabled={acceptingId !== null}
            className="mt-5 w-full rounded-xl bg-[#355E3B] px-4 py-3 font-semibold text-white transition hover:bg-[#173B2F] disabled:opacity-50"
          >
            {acceptingId === task.id ? "Accepting..." : "Accept Task"}
          </button>
        )}
      </div>
    );
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F7F5EE]">
        <p className="text-[#173B2F]">Loading dashboard...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#F7F5EE] px-4 py-8 sm:px-8">
      <div className="mx-auto max-w-6xl">

        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[#A68A45]">
              POCKETMART STAFF
            </p>
            <h1 className="mt-1 text-3xl font-bold text-[#173B2F]">
              Staff Dashboard
            </h1>
            <p className="mt-2 text-gray-600">
              Welcome, {staffName}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <a
              href="/staff/scanner"
              className="rounded-xl bg-[#355E3B] px-5 py-3 font-semibold text-white transition hover:bg-[#173B2F]"
            >
              Scan Product
            </a>

            <button
              onClick={async () => {
                await supabase.auth.signOut();
                window.location.href = "/staff/login";
              }}
              className="rounded-xl border border-[#B6A58A] px-5 py-3 font-semibold text-[#173B2F] hover:bg-white"
            >
              Logout
            </button>
          </div>
        </header>

        {error && (
          <div className="mb-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {message && (
          <div className="mb-5 rounded-xl bg-green-50 p-4 text-sm text-green-700">
            {message}
          </div>
        )}

        <section className="mb-10">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-xl font-bold text-[#173B2F]">
              Available Tasks
            </h2>
            <span className="rounded-full bg-[#A68A45]/15 px-3 py-1 text-sm font-semibold text-[#173B2F]">
              {availableTasks.length}
            </span>
          </div>

          {availableTasks.length === 0 ? (
            <div className="rounded-2xl border border-[#B6A58A]/40 bg-white p-8 text-center text-gray-500">
              No new tasks available right now.
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {availableTasks.map((task) => (
                <TaskCard key={task.id} task={task} showAccept />
              ))}
            </div>
          )}
        </section>

        <section>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold text-[#173B2F]">
              My Accepted Tasks
            </h2>

            <div className="flex items-center gap-3">
              <span className="rounded-full bg-[#355E3B]/10 px-3 py-1 text-sm font-semibold text-[#173B2F]">
                {myTasks.length}
              </span>

              <a
                href="/staff/scanner"
                className="rounded-xl border border-[#355E3B] px-4 py-2 text-sm font-semibold text-[#355E3B] transition hover:bg-white"
              >
                Open Scanner
              </a>
            </div>
          </div>

          {myTasks.length === 0 ? (
            <div className="rounded-2xl border border-[#B6A58A]/40 bg-white p-8 text-center text-gray-500">
              You have not accepted any tasks yet.
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {myTasks.map((task) => (
                <TaskCard key={task.id} task={task} />
              ))}
            </div>
          )}
        </section>

        <div className="mt-8 text-center">
          <button
            onClick={loadDashboard}
            className="rounded-xl border border-[#355E3B] px-6 py-3 font-semibold text-[#355E3B] hover:bg-white"
          >
            Refresh Tasks
          </button>
        </div>

      </div>
    </main>
  );
}
