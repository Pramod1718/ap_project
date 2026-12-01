
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type TaskStatus = "pending" | "accepted" | "collected" | "cancelled";
type CollectionCounter = "Counter 1" | "Counter 2" | "Counter 3";
type CounterFeedback = { type: "success" | "error"; text: string };

type StaffTask = {
  id: string;
  customer_id: string;
  assigned_staff_id: string | null;
  status: TaskStatus;
  collection_counter: CollectionCounter | null;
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

type StaffNotification = {
  id: string;
  taskId: string;
  status: TaskStatus;
  productName: string;
  customerName: string;
  createdAt: string;
  read: boolean;
};

const notificationStatuses = new Set<TaskStatus>([
  "pending",
  "accepted",
  "collected",
  "cancelled",
]);

function BellIcon() {
  return (
    <svg
      className="h-5 w-5"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden="true"
    >
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
      <path d="M10 21h4" />
    </svg>
  );
}

export default function StaffDashboard() {
  const supabase = createClient();
  const router = useRouter();

  const [tasks, setTasks] = useState<StaffTask[]>([]);
  const [customers, setCustomers] = useState<
    Record<string, string>
  >({});
  const [staffId, setStaffId] = useState("");
  const [staffRole, setStaffRole] = useState<"staff" | "admin">("staff");
  const [staffName, setStaffName] = useState("Staff");
  const [loading, setLoading] = useState(true);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [counterSelections, setCounterSelections] = useState<
    Record<string, CollectionCounter | "">
  >({});
  const [assigningCounterTaskId, setAssigningCounterTaskId] = useState<
    string | null
  >(null);
  const [counterFeedback, setCounterFeedback] = useState<
    Record<string, CounterFeedback>
  >({});
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [notifications, setNotifications] = useState<StaffNotification[]>([]);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationError, setNotificationError] = useState("");
  const [focusedTaskId, setFocusedTaskId] = useState<string | null>(null);
  const taskStatusesRef = useRef(new Map<string, TaskStatus>());
  const initializedTaskStatusesRef = useRef(false);
  const seenNotificationIdsRef = useRef(new Set<string>());
  const notificationTaskIdsRef = useRef(new Set<string>());
  const notificationDetailsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dashboardRefreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dashboardLoadInFlightRef = useRef(false);
  const dashboardRefreshPendingRef = useRef(false);
  const statusSyncInFlightRef = useRef(false);

  const loadDashboardData = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setError("");

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      router.replace("/staff/login");
      return;
    }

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
      router.replace("/staff/login");
      return;
    }

    if (profile.role === "admin") {
      const { data: assurance, error: assuranceError } =
        await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

      if (assuranceError || assurance?.currentLevel !== "aal2") {
        router.replace("/admin/login");
        return;
      }
    }

    setStaffName(profile.full_name || "Staff");
    setStaffRole(profile.role === "admin" ? "admin" : "staff");

    const { data, error: taskError } = await supabase
      .from("staff_tasks")
      .select(`
        id,
        customer_id,
        assigned_staff_id,
        status,
        collection_counter,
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
      .in("status", ["pending", "accepted", "collected", "cancelled"])
      .order("requested_at", { ascending: false });

    if (taskError) {
      setError(taskError.message);
      if (showLoading) setLoading(false);
      return;
    }

    const taskList = (data || []) as unknown as StaffTask[];
    setTasks(taskList);
    setCounterSelections((current) => {
      const next = { ...current };
      taskList.forEach((task) => {
        if (
          task.collection_counter !== null ||
          !Object.prototype.hasOwnProperty.call(current, task.id)
        ) {
          next[task.id] = task.collection_counter ?? "";
        }
      });
      return next;
    });

    if (!initializedTaskStatusesRef.current) {
      taskStatusesRef.current = new Map(
        taskList.map((task) => [task.id, task.status])
      );
      initializedTaskStatusesRef.current = true;
    }

    setStaffId(user.id);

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

    if (showLoading) setLoading(false);
  }, [router, supabase]);

  const loadDashboard = useCallback(async (showLoading = true) => {
    if (dashboardLoadInFlightRef.current) {
      dashboardRefreshPendingRef.current = true;
      return;
    }

    if (dashboardRefreshTimerRef.current) {
      clearTimeout(dashboardRefreshTimerRef.current);
      dashboardRefreshTimerRef.current = null;
    }

    dashboardLoadInFlightRef.current = true;
    let shouldShowLoading = showLoading;

    try {
      do {
        dashboardRefreshPendingRef.current = false;
        await loadDashboardData(shouldShowLoading);
        shouldShowLoading = false;
      } while (dashboardRefreshPendingRef.current);
    } finally {
      dashboardLoadInFlightRef.current = false;
    }
  }, [loadDashboardData]);

  const scheduleDashboardRefresh = useCallback(() => {
    if (dashboardRefreshTimerRef.current) {
      clearTimeout(dashboardRefreshTimerRef.current);
    }

    dashboardRefreshTimerRef.current = setTimeout(() => {
      dashboardRefreshTimerRef.current = null;
      void loadDashboard(false);
    }, 180);
  }, [loadDashboard]);

  const loadNotificationDetails = useCallback(async (taskIds: string[]) => {
    const { data, error: taskError } = await supabase
      .from("staff_tasks")
      .select(`
        id,
        customer_id,
        cart_items (
          products (
            name
          )
        )
      `)
      .in("id", taskIds);

    if (taskError) {
      console.error("Notification task details could not be loaded:", taskError);
      setNotificationError(
        "Some task details are unavailable with your current access."
      );
      return;
    }

    const taskDetails = (data ?? []) as unknown as Array<{
      id: string;
      customer_id: string;
      cart_items:
        | { products: { name: string | null } | null }
        | { products: { name: string | null } | null }[]
        | null;
    }>;
    const detailsByTaskId = new Map(
      taskDetails.map((task) => {
        const cartItem = Array.isArray(task.cart_items)
          ? task.cart_items[0]
          : task.cart_items;
        return [
          task.id,
          {
            customerId: task.customer_id,
            productName: cartItem?.products?.name || "Product",
          },
        ];
      })
    );
    const customerIds = [
      ...new Set(taskDetails.map((task) => task.customer_id)),
    ];

    let customersById = new Map<string, string>();
    if (customerIds.length > 0) {
      const { data: customerData, error: customerError } = await supabase
        .from("profiles")
        .select("id, full_name")
        .in("id", customerIds);

      if (customerError) {
        console.error(
          "Notification customer details could not be loaded:",
          customerError
        );
        setNotificationError(
          "Some customer details are unavailable with your current access."
        );
      } else {
        customersById = new Map(
          ((customerData ?? []) as CustomerProfile[]).map((customer) => [
            customer.id,
            customer.full_name || "Customer",
          ])
        );
      }
    }

    setNotifications((current) =>
      current.map((notification) => {
        const details = detailsByTaskId.get(notification.taskId);
        if (!details) return notification;
        return {
          ...notification,
          productName: details.productName,
          customerName: customersById.get(details.customerId) || "Customer",
        };
      })
    );
  }, [supabase]);

  const queueNotificationDetails = useCallback((taskId: string) => {
    notificationTaskIdsRef.current.add(taskId);
    if (notificationDetailsTimerRef.current) {
      clearTimeout(notificationDetailsTimerRef.current);
    }

    notificationDetailsTimerRef.current = setTimeout(() => {
      notificationDetailsTimerRef.current = null;
      const taskIds = Array.from(notificationTaskIdsRef.current);
      notificationTaskIdsRef.current.clear();
      if (taskIds.length > 0) void loadNotificationDetails(taskIds);
    }, 80);
  }, [loadNotificationDetails]);

  const addNotification = useCallback((
    taskId: string,
    status: TaskStatus
  ) => {
    const id = `${taskId}:${status}`;
    if (seenNotificationIdsRef.current.has(id)) return;
    seenNotificationIdsRef.current.add(id);

    const notification: StaffNotification = {
      id,
      taskId,
      status,
      productName: "Product details unavailable",
      customerName: "Customer information unavailable",
      createdAt: new Date().toISOString(),
      read: false,
    };

    setNotifications((current) => [notification, ...current].slice(0, 40));
    queueNotificationDetails(taskId);
  }, [queueNotificationDetails]);

  const syncTaskStatuses = useCallback(async () => {
    if (statusSyncInFlightRef.current) return;
    statusSyncInFlightRef.current = true;
    const statusesAtRequest = new Map(taskStatusesRef.current);
    try {
      const { data, error: statusError } = await supabase
        .from("staff_tasks")
        .select("id, status")
        .in("status", ["pending", "accepted", "collected", "cancelled"]);

      if (statusError) {
        console.error("Task notification status sync failed:", statusError);
        setNotificationError("Task updates could not be synchronized.");
        return;
      }

      (data || []).forEach((row) => {
        const task = row as {
          id: string;
          status: string;
        };
        if (!notificationStatuses.has(task.status as TaskStatus)) return;
        if (taskStatusesRef.current.get(task.id) !== statusesAtRequest.get(task.id)) {
          return;
        }

        const status = task.status as TaskStatus;
        const previousStatus = taskStatusesRef.current.get(task.id);

        if (previousStatus && previousStatus !== status) {
          if (status !== "pending") addNotification(task.id, status);
        } else if (
          previousStatus === undefined &&
          status === "pending" &&
          initializedTaskStatusesRef.current
        ) {
          addNotification(task.id, status);
        }

        taskStatusesRef.current.set(task.id, status);
      });

      initializedTaskStatusesRef.current = true;
    } finally {
      statusSyncInFlightRef.current = false;
    }
  }, [addNotification, supabase]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) void loadDashboard();
    });

    return () => {
      active = false;
    };
  }, [loadDashboard]);

  useEffect(() => {
    if (!staffId) return;

    let active = true;
    let hasSubscribed = false;
    const channel = supabase
      .channel(`staff-task-notifications-${staffId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "staff_tasks",
        },
        (payload) => {
          if (!active || payload.eventType === "DELETE") return;

          const task = payload.new as {
            id?: unknown;
            status?: unknown;
          };
          if (
            typeof task.id !== "string" ||
            typeof task.status !== "string" ||
            !notificationStatuses.has(task.status as TaskStatus)
          ) {
            return;
          }

          const status = task.status as TaskStatus;
          const previousStatus = taskStatusesRef.current.get(task.id);
          const oldStatus = (payload.old as { status?: unknown }).status;
          const priorStatus =
            previousStatus ??
            (typeof oldStatus === "string"
              ? (oldStatus as TaskStatus)
              : undefined);

          if (payload.eventType === "INSERT" && status === "pending") {
            addNotification(task.id, status);
          } else if (
            payload.eventType === "UPDATE" &&
            priorStatus !== status &&
            status !== "pending"
          ) {
            addNotification(task.id, status);
          }

          taskStatusesRef.current.set(task.id, status);
          scheduleDashboardRefresh();
        }
      )
      .subscribe((status, subscriptionError) => {
        if (!active) return;

        if (status === "SUBSCRIBED") {
          hasSubscribed = true;
          setNotificationError("");
          void syncTaskStatuses();
        } else if (
          status === "CHANNEL_ERROR" ||
          status === "TIMED_OUT" ||
          status === "CLOSED"
        ) {
          console.error(
            "Staff task notification subscription status:",
            status,
            subscriptionError
          );
          setNotificationError("Live updates are reconnecting.");
        }
      });

    const handleOnline = () => {
      if (hasSubscribed) void syncTaskStatuses();
    };

    window.addEventListener("online", handleOnline);

    return () => {
      active = false;
      window.removeEventListener("online", handleOnline);
      if (dashboardRefreshTimerRef.current) {
        clearTimeout(dashboardRefreshTimerRef.current);
        dashboardRefreshTimerRef.current = null;
      }
      void supabase.removeChannel(channel);
    };
  }, [addNotification, scheduleDashboardRefresh, staffId, supabase, syncTaskStatuses]);

  useEffect(() => () => {
    if (notificationDetailsTimerRef.current) {
      clearTimeout(notificationDetailsTimerRef.current);
      notificationDetailsTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!focusedTaskId) return;
    document
      .getElementById(`task-${focusedTaskId}`)
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [focusedTaskId, tasks]);

  const unreadNotificationCount = notifications.filter(
    (notification) => !notification.read
  ).length;

  const markNotificationRead = (notificationId: string) => {
    setNotifications((current) =>
      current.map((notification) =>
        notification.id === notificationId
          ? { ...notification, read: true }
          : notification
      )
    );
  };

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

  async function assignCounter(taskId: string) {
    const task = tasks.find((item) => item.id === taskId);
    const selectedCounter =
      counterSelections[taskId] ?? task?.collection_counter ?? "";

    const setFeedback = (feedback: CounterFeedback) => {
      setCounterFeedback((current) => ({ ...current, [taskId]: feedback }));
    };

    if (!task || task.status !== "accepted") {
      setFeedback({
        type: "error",
        text: "Accept this task before assigning a counter.",
      });
      return;
    }

    if (
      staffRole !== "admin" &&
      task.assigned_staff_id !== staffId
    ) {
      setFeedback({
        type: "error",
        text: "You can assign counters only to your accepted tasks.",
      });
      return;
    }

    if (!selectedCounter) {
      setFeedback({ type: "error", text: "Choose a counter first." });
      return;
    }

    setAssigningCounterTaskId(taskId);
    setFeedback({ type: "success", text: "" });

    try {
      const { error: rpcError } = await supabase.rpc(
        "assign_collection_counter",
        { p_task_id: task.id, p_counter: selectedCounter }
      );

      if (rpcError) {
        console.error("Counter assignment failed:", rpcError);
        setFeedback({ type: "error", text: rpcError.message });
        return;
      }

      const { data: savedTask, error: verifyError } = await supabase
        .from("staff_tasks")
        .select("id, collection_counter")
        .eq("id", task.id)
        .maybeSingle();

      if (
        verifyError ||
        !savedTask ||
        savedTask.collection_counter !== selectedCounter
      ) {
        console.error(
          "Counter assignment could not be verified:",
          verifyError
        );
        setFeedback({
          type: "error",
          text: "The assignment request completed, but the saved counter could not be verified. Refresh the task before trying again.",
        });
        return;
      }

      setTasks((current) =>
        current.map((item) =>
          item.id === task.id
            ? { ...item, collection_counter: selectedCounter }
            : item
        )
      );
      setCounterSelections((current) => ({
        ...current,
        [task.id]: selectedCounter,
      }));
      setFeedback({
        type: "success",
        text: `${selectedCounter} assigned successfully.`,
      });
    } catch (assignmentError) {
      console.error("Unexpected counter assignment error:", assignmentError);
      setFeedback({
        type: "error",
        text:
          assignmentError instanceof Error
            ? assignmentError.message
            : "Could not assign the counter. Please try again.",
      });
    } finally {
      setAssigningCounterTaskId(null);
    }
  }

  const focusedTask = tasks.find((task) => task.id === focusedTaskId);
  const availableTasks = tasks.filter(
    (task) =>
      task.status === "pending" &&
      task.assigned_staff_id === null &&
      task.id !== focusedTaskId
  );

  const myTasks = tasks.filter(
    (task) =>
      task.status === "accepted" &&
      (staffRole === "admin" || task.assigned_staff_id === staffId) &&
      task.id !== focusedTaskId
  );

  const completedTasks = tasks.filter(
    (task) =>
      (task.status === "collected" || task.status === "cancelled") &&
      task.id !== focusedTaskId
  );

  function renderTaskCard({
    task,
    showAccept = false,
  }: {
    task: StaffTask;
    showAccept?: boolean;
  }) {
    const item = task.cart_items;
    const product = item?.products;

    return (
      <div
        id={`task-${task.id}`}
        className="scroll-mt-6 rounded-2xl border border-[#B6A58A]/50 bg-white p-5 shadow-sm"
      >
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
          <p data-numeric>Barcode: {product?.barcode || "Not available"}</p>
          <p data-numeric>Quantity: {item?.quantity ?? "N/A"}</p>
          <p>
            Requested: {new Date(task.requested_at).toLocaleString()}
          </p>
        </div>

        <div className="mt-4 rounded-xl border border-[#B6A58A]/50 bg-[#F7F5EE] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-[#173B2F]">
              Collection counter
            </p>
            <p className="rounded-full bg-white px-3 py-1 text-sm font-semibold text-[#355E3B]">
              {task.collection_counter || "Not assigned"}
            </p>
          </div>

          {task.status === "accepted" &&
            (staffRole === "admin" ||
              task.assigned_staff_id === staffId) && (
              <>
                <label
                  htmlFor={`collection-counter-${task.id}`}
                  className="mt-3 block text-sm font-medium text-[#173B2F]"
                >
                  Assign or change counter
                </label>
                <select
                  id={`collection-counter-${task.id}`}
                  value={
                    counterSelections[task.id] ??
                    task.collection_counter ??
                    ""
                  }
                  onChange={(event) => {
                    const value = event.currentTarget.value;
                    if (
                      value === "Counter 1" ||
                      value === "Counter 2" ||
                      value === "Counter 3"
                    ) {
                      setCounterSelections((current) => ({
                        ...current,
                        [task.id]: value,
                      }));
                    }
                  }}
                  aria-describedby={`collection-counter-help-${task.id}`}
                  className="mt-2 min-h-11 w-full rounded-lg border border-[#B6A58A] bg-white px-3 text-sm text-[#173B2F]"
                >
                  <option value="">Choose a counter</option>
                  <option value="Counter 1">Counter 1</option>
                  <option value="Counter 2">Counter 2</option>
                  <option value="Counter 3">Counter 3</option>
                </select>
                <button
                  type="button"
                  onClick={() => void assignCounter(task.id)}
                  disabled={
                    assigningCounterTaskId !== null ||
                    !(counterSelections[task.id] ?? task.collection_counter)
                  }
                  className="mt-3 w-full rounded-lg bg-[#355E3B] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#173B2F] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {assigningCounterTaskId === task.id
                    ? "Saving counter..."
                    : "Save assignment"}
                </button>
                <p
                  id={`collection-counter-help-${task.id}`}
                  className="mt-2 text-xs leading-5 text-[#6B756C]"
                >
                  Assignments are saved to this accepted task.
                </p>
              </>
            )}

          {task.status === "pending" && (
            <p className="mt-2 text-xs leading-5 text-[#6B756C]">
              Accept this task before assigning a counter.
            </p>
          )}

          {task.status === "accepted" &&
            staffRole !== "admin" &&
            task.assigned_staff_id !== staffId && (
              <p className="mt-2 text-xs leading-5 text-[#6B756C]">
                Only the assigned staff member or an admin can change this
                counter.
              </p>
            )}

          {counterFeedback[task.id]?.text && (
            <p
              role={
                counterFeedback[task.id].type === "error"
                  ? "alert"
                  : "status"
              }
              className={`mt-3 text-sm ${
                counterFeedback[task.id].type === "error"
                  ? "text-red-700"
                  : "text-[#355E3B]"
              }`}
            >
              {counterFeedback[task.id].text}
            </p>
          )}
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

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotificationsOpen((open) => !open)}
                aria-label={`Notifications${unreadNotificationCount > 0 ? `, ${unreadNotificationCount} unread` : ""}`}
                aria-expanded={notificationsOpen}
                aria-controls="staff-notification-panel"
                className="relative flex h-12 w-12 items-center justify-center rounded-xl border border-[#B6A58A] bg-white text-[#173B2F] transition hover:bg-[#F7F5EE] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#355E3B]"
              >
                <BellIcon />
                {unreadNotificationCount > 0 && (
                  <span className="absolute -right-2 -top-2 flex min-h-5 min-w-5 items-center justify-center rounded-full bg-[#A68A45] px-1 text-[11px] font-bold text-white">
                    {unreadNotificationCount > 99
                      ? "99+"
                      : unreadNotificationCount}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <section
                  id="staff-notification-panel"
                  aria-label="Notifications"
                  className="absolute right-0 top-full z-50 mt-2 w-[min(90vw,24rem)] overflow-hidden rounded-2xl border border-[#B6A58A]/60 bg-white shadow-xl"
                >
                  <div className="flex items-center justify-between gap-3 border-b border-[#B6A58A]/30 px-4 py-3">
                    <div>
                      <h2 className="font-bold text-[#173B2F]">Notifications</h2>
                      <p className="text-xs text-[#6B756C]">
                        {unreadNotificationCount} unread
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          setNotifications((current) =>
                            current.map((notification) => ({
                              ...notification,
                              read: true,
                            }))
                          )
                        }
                        disabled={unreadNotificationCount === 0}
                        className="text-xs font-semibold text-[#355E3B] hover:underline disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Mark all read
                      </button>
                      <button
                        type="button"
                        onClick={() => setNotificationsOpen(false)}
                        aria-label="Close notifications"
                        className="rounded-lg px-2 py-1 text-lg leading-none text-[#6B756C] hover:bg-[#F7F5EE]"
                      >
                        {"\u00D7"}
                      </button>
                    </div>
                  </div>

                  {notificationError && (
                    <p
                      role="status"
                      className="border-b border-[#B6A58A]/25 bg-[#F7F5EE] px-4 py-2 text-xs text-[#6B756C]"
                    >
                      {notificationError}
                    </p>
                  )}

                  <div className="max-h-[min(65vh,28rem)] overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="px-5 py-8 text-center text-sm text-[#6B756C]">
                        You&apos;re all caught up. New task updates will appear here.
                      </p>
                    ) : (
                      <ul className="divide-y divide-[#B6A58A]/25">
                        {notifications.map((notification) => (
                          <li
                            key={notification.id}
                            className={`relative px-4 py-3 ${
                              notification.read ? "bg-white" : "bg-[#F7F5EE]/70"
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                markNotificationRead(notification.id);
                                setNotificationsOpen(false);
                                setFocusedTaskId(notification.taskId);
                                router.push(
                                  `/staff/dashboard#task-${notification.taskId}`
                                );
                              }}
                              className="block w-full pr-1 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#355E3B]"
                            >
                              <span className="flex items-start justify-between gap-3">
                                <span className="font-semibold text-[#173B2F]">
                                  {notification.productName}
                                </span>
                                <span
                                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                    notification.status === "cancelled"
                                      ? "bg-red-50 text-red-700"
                                      : notification.status === "accepted"
                                        ? "bg-blue-50 text-blue-700"
                                        : "bg-[#355E3B]/10 text-[#355E3B]"
                                  }`}
                                >
                                  {notification.status}
                                </span>
                              </span>
                              <span className="mt-1 block text-sm text-[#6B756C]">
                                Customer: {notification.customerName}
                              </span>
                              <time
                                dateTime={notification.createdAt}
                                className="mt-1 block text-xs text-[#8A8F88]"
                              >
                                {new Date(notification.createdAt).toLocaleString()}
                              </time>
                            </button>
                            {!notification.read && (
                              <button
                                type="button"
                                onClick={() =>
                                  markNotificationRead(notification.id)
                                }
                                className="mt-2 text-xs font-semibold text-[#355E3B] hover:underline"
                              >
                                Mark as read
                              </button>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </section>
              )}
            </div>

            <button
              onClick={async () => {
                await supabase.auth.signOut();
                setNotifications([]);
                seenNotificationIdsRef.current.clear();
                notificationTaskIdsRef.current.clear();
                taskStatusesRef.current.clear();
                if (notificationDetailsTimerRef.current) {
                  clearTimeout(notificationDetailsTimerRef.current);
                  notificationDetailsTimerRef.current = null;
                }
                router.replace("/staff/login");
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

        {focusedTask && (
          <section className="mb-8">
            <h2 className="mb-4 text-xl font-bold text-[#173B2F]">
              Selected Task
            </h2>
            {renderTaskCard({ task: focusedTask })}
          </section>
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
                <div key={task.id}>
                  {renderTaskCard({ task, showAccept: true })}
                </div>
              ))}
            </div>
          )}
        </section>

        <section>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold text-[#173B2F]">
              {staffRole === "admin" ? "Accepted Tasks" : "My Accepted Tasks"}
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
                <div key={task.id}>{renderTaskCard({ task })}</div>
              ))}
            </div>
          )}
        </section>

        <section className="mt-10">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-xl font-bold text-[#173B2F]">
              Recently Completed Tasks
            </h2>
            <span className="rounded-full bg-[#355E3B]/10 px-3 py-1 text-sm font-semibold text-[#173B2F]">
              {completedTasks.length}
            </span>
          </div>

          {completedTasks.length === 0 ? (
            <div className="rounded-2xl border border-[#B6A58A]/40 bg-white p-8 text-center text-gray-500">
              No completed or cancelled tasks yet.
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {completedTasks.map((task) => (
                <div key={task.id}>{renderTaskCard({ task })}</div>
              ))}
            </div>
          )}
        </section>

        <div className="mt-8 text-center">
          <button
            onClick={() => void loadDashboard()}
            className="rounded-xl border border-[#355E3B] px-6 py-3 font-semibold text-[#355E3B] hover:bg-white"
          >
            Refresh Tasks
          </button>
        </div>

      </div>
    </main>
  );
}
