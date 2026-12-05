
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { StaffDashboardSkeleton } from "@/components/ui/skeleton";
import { gsap } from "gsap";

type TaskStatus = "pending" | "accepted" | "verified" | "delivered" | "cancelled";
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
  collected_at: string | null;
  verified_at: string | null;
  delivered_at: string | null;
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
  "verified",
  "delivered",
  "cancelled",
]);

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
  const [notificationError, setNotificationError] = useState("");
  const [focusedTaskId, setFocusedTaskId] = useState<string | null>(null);
  const [now, setNow] = useState(0);
  const taskStatusesRef = useRef(new Map<string, TaskStatus>());
  const statusBadgeRefs = useRef(new Map<string, HTMLSpanElement>());
  const statusAnimationSnapshotRef = useRef(new Map<string, TaskStatus>());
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

    if (profile.role === "staff") {
      const { data: dutyRows, error: dutyError } = await supabase.rpc("get_my_active_staff_duty");
      if (dutyError) {
        setError("Your duty schedule could not be checked. Please contact the administrator.");
        if (showLoading) setLoading(false);
        return;
      }
      const activeDuty = Array.isArray(dutyRows) ? dutyRows[0] : dutyRows;
      if (activeDuty?.duty === "counter") { router.replace("/staff/counter"); return; }
      if (activeDuty?.duty !== "collection") { router.replace("/staff/no-duty"); return; }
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
        collected_at,
        verified_at,
        delivered_at,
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
      .in("status", ["pending", "accepted", "verified", "delivered", "cancelled"])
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

  useEffect(() => {
    const previous = statusAnimationSnapshotRef.current;
    tasks.forEach((task) => {
      const oldStatus = previous.get(task.id);
      if (oldStatus && oldStatus !== task.status) {
        const badge = statusBadgeRefs.current.get(task.id);
        if (badge) {
          gsap.fromTo(badge,
            { scale: 0.86, y: 5, autoAlpha: 0.55 },
            { scale: 1, y: 0, autoAlpha: 1, duration: 0.42, ease: "back.out(1.8)", overwrite: true }
          );
        }
      }
      previous.set(task.id, task.status);
    });
  }, [tasks]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setNow(Date.now()));
    const interval = window.setInterval(() => setNow(Date.now()), 60000);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearInterval(interval);
    };
  }, []);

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
        .in("status", ["pending", "accepted", "verified", "delivered", "cancelled"]);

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

  // Keep staff requests visible even if a browser misses a Realtime event.
  // Realtime remains the fast path; this lightweight refresh is the fallback.
  useEffect(() => {
    if (!staffId) return;

    const refreshTasks = () => {
      if (document.visibilityState !== "visible") return;
      void loadDashboard(false);
      void syncTaskStatuses();
    };

    const interval = window.setInterval(refreshTasks, 8000);
    window.addEventListener("focus", refreshTasks);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", refreshTasks);
    };
  }, [staffId, loadDashboard, syncTaskStatuses]);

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
      await loadDashboard(false);
    }

    setAcceptingId(null);
  }

  async function markDelivered(taskId: string) {
    setError("");
    setMessage("");
    const { data, error: deliveryError } = await supabase.rpc(
      "mark_staff_task_delivered",
      { p_task_id: taskId }
    );
    if (deliveryError || !data?.success) {
      setError(deliveryError?.message || "Could not complete this product handover.");
      return;
    }
    setMessage("Product handed over. This individual request is now completed.");
    await loadDashboard(false);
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

  const dayStart = new Date();
  dayStart.setHours(0, 0, 0, 0);
  const dayStartTime = dayStart.getTime();
  const tasksToday = tasks.filter(
    (task) => new Date(task.requested_at).getTime() >= dayStartTime
  );
  const collectedToday = tasks.filter(
    (task) =>
      task.status === "verified" &&
      task.verified_at !== null &&
      new Date(task.verified_at).getTime() >= dayStartTime
  );
  const pendingTasks = tasks.filter((task) => task.status === "pending");
  const activeTasks = tasks.filter(
    (task) => task.status === "pending" || task.status === "accepted" || task.status === "verified"
  );
  const averageWaitMinutes =
    now > 0 && pendingTasks.length > 0
      ? Math.round(
          pendingTasks.reduce(
            (total, task) =>
              total +
              Math.max(
                0,
                (now - new Date(task.requested_at).getTime()) / 60000
              ),
            0
          ) / pendingTasks.length
        )
      : 0;
  const priorityTasks = pendingTasks.filter(
    (task) =>
      now > 0 &&
      now - new Date(task.requested_at).getTime() >= 5 * 60 * 1000
  );
  const availableTasks = tasks.filter(
    (task) => task.status === "pending" && task.assigned_staff_id === null
  );
  const myTasks = tasks.filter(
    (task) =>
      (task.status === "accepted" || task.status === "verified") &&
      (staffRole === "admin" || task.assigned_staff_id === staffId)
  );
  const closedTasks = tasks.filter(
    (task) => task.status === "delivered" || task.status === "cancelled"
  );
  const queueTasks = [
    ...[...availableTasks, ...myTasks].sort(
      (left, right) =>
        new Date(left.requested_at).getTime() -
        new Date(right.requested_at).getTime()
    ),
    ...closedTasks.slice(0, 4),
  ];
  const focusedTask = tasks.find((task) => task.id === focusedTaskId);
  if (focusedTask && !queueTasks.some((task) => task.id === focusedTask.id)) {
    queueTasks.push(focusedTask);
  }

  function getNotificationTitle(notification: StaffNotification) {
    if (notification.status === "pending") return "New task assigned";
    if (notification.status === "accepted") return "Task accepted";
    if (notification.status === "verified") return "Product verified";
    if (notification.status === "delivered") return "Product delivered";
    return "Task cancelled";
  }

  function getTime(value: string) {
    return new Date(value).toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  if (loading) {
    return <StaffDashboardSkeleton />;
  }

  return (
    <main className="pm-staff-shell">
      <header className="pm-staff-header">
        <div className="pm-staff-header-inner">
          <div className="pm-staff-brand">
            <Link href="/staff/dashboard">PocketMart</Link>
            <span>STAFF OPERATIONS</span>
          </div>
          <div className="pm-staff-shift-summary">
            <span>All collection counters</span>
            <span>{activeTasks.length} active requests</span>
            <span>
              Average wait: {now > 0 ? `${averageWaitMinutes} min` : "—"}
            </span>
          </div>
          <div className="pm-staff-header-actions">
            <Link href="/staff/scanner" className="pm-staff-scan-link">
              Scan &amp; Verify
            </Link>
            <button
              type="button"
              onClick={async () => {
                const { error: signOutError } = await supabase.auth.signOut();
                if (signOutError) {
                  setError(signOutError.message);
                  return;
                }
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
              className="pm-staff-logout"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      <div className="pm-staff-content">
        <section data-gsap-dashboard className="pm-staff-page-heading">
          <div>
            <p className="pm-staff-eyebrow">COLLECTION DESK</p>
            <h1>Good shift, {staffName}.</h1>
            <p>Review incoming requests and prepare each collection accurately.</p>
          </div>
          <button
            type="button"
            onClick={() => void loadDashboard(false)}
            className="pm-staff-refresh"
          >
            Refresh queue
          </button>
        </section>

        {(error || message) && (
          <div
            role={error ? "alert" : "status"}
            className={`pm-staff-feedback ${error ? "is-error" : ""}`}
          >
            {error || message}
          </div>
        )}

        <section data-gsap-dashboard className="pm-staff-stat-grid">
          <article className="pm-staff-stat-card">
            <span>Tasks today</span>
            <strong><AnimatedNumber value={tasksToday.length} /></strong>
            <p>Requests received since store opening</p>
          </article>
          <article className="pm-staff-stat-card">
            <span>Verified</span>
            <strong><AnimatedNumber value={collectedToday.length} /></strong>
            <p>Completed today</p>
          </article>
          <article className="pm-staff-stat-card">
            <span>Pending</span>
            <strong><AnimatedNumber value={pendingTasks.length} /></strong>
            <p>Waiting for staff acceptance</p>
          </article>
        </section>

        <section data-gsap-dashboard className="pm-staff-scan-panel">
          <div>
            <p className="pm-staff-eyebrow">PICKUP VERIFICATION</p>
            <h2>Scan &amp; verify</h2>
            <p>
              Match each accepted task to the product barcode before handing it
              over.
            </p>
          </div>
          <Link href="/staff/scanner">Open scanner</Link>
        </section>

        <div className="pm-staff-workspace">
          <section
            data-gsap-dashboard
            aria-labelledby="staff-queue-title"
            className="pm-staff-queue-panel"
          >
            <div className="pm-staff-panel-heading">
              <div>
                <p className="pm-staff-eyebrow">LIVE QUEUE</p>
                <h2 id="staff-queue-title">Collection requests</h2>
              </div>
              <span>{activeTasks.length} active</span>
            </div>
            <div className="pm-staff-table-scroll" tabIndex={0}>
              <table className="pm-staff-table">
                <thead>
                  <tr>
                    <th scope="col">Order / task ID</th>
                    <th scope="col">Product</th>
                    <th scope="col">Items</th>
                    <th scope="col">Aisle / location</th>
                    <th scope="col">Status</th>
                    <th scope="col">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {queueTasks.map((task) => {
                    const item = task.cart_items;
                    const product = item?.products;
                    const isAssignedToStaff =
                      staffRole === "admin" ||
                      task.assigned_staff_id === staffId;

                    return (
                      <tr
                        key={task.id}
                        id={`task-${task.id}`}
                        className={
                          focusedTaskId === task.id ? "is-focused" : undefined
                        }
                      >
                        <td>
                          <strong>
                            {task.id.slice(0, 8).toUpperCase()}
                          </strong>
                          <span>
                            {customers[task.customer_id] || "Customer"}
                          </span>
                        </td>
                        <td>
                          <strong>{product?.name || "Product"}</strong>
                          {product?.brand && <span>{product.brand}</span>}
                        </td>
                        <td data-numeric>{item?.quantity ?? "—"}</td>
                        <td className="pm-staff-location">Not recorded</td>
                        <td>
                          <span ref={(node) => { if (node) statusBadgeRefs.current.set(task.id, node); else statusBadgeRefs.current.delete(task.id); }} className={`pm-staff-status is-${task.status}`}>
                            {task.status}
                          </span>
                        </td>
                        <td>
                          {task.status === "pending" &&
                          task.assigned_staff_id === null ? (
                            <button
                              type="button"
                              onClick={() => void acceptTask(task.id)}
                              disabled={acceptingId !== null}
                              className="pm-staff-row-action"
                            >
                              {acceptingId === task.id
                                ? "Accepting..."
                                : "Accept task"}
                            </button>
                          ) : task.status === "accepted" &&
                            isAssignedToStaff ? (
                            <div className="pm-staff-row-controls">
                              <Link
                                href="/staff/scanner"
                                className="pm-staff-row-action"
                              >
                                Scan &amp; verify
                              </Link>
                              <label
                                className="sr-only"
                                htmlFor={`collection-counter-${task.id}`}
                              >
                                Collection counter for request{" "}
                                {task.id.slice(0, 8)}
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
                              >
                                <option value="">Assign counter</option>
                                <option value="Counter 1">Counter 1</option>
                                <option value="Counter 2">Counter 2</option>
                                <option value="Counter 3">Counter 3</option>
                              </select>
                              <button
                                type="button"
                                onClick={() => void assignCounter(task.id)}
                                disabled={
                                  assigningCounterTaskId !== null ||
                                  !(counterSelections[task.id] ??
                                    task.collection_counter)
                                }
                                className="pm-staff-row-secondary"
                              >
                                {assigningCounterTaskId === task.id
                                  ? "Saving..."
                                  : "Assign counter"}
                              </button>
                              {counterFeedback[task.id]?.text && (
                                <span
                                  role={
                                    counterFeedback[task.id].type === "error"
                                      ? "alert"
                                      : "status"
                                  }
                                  className={
                                    counterFeedback[task.id].type === "error"
                                      ? "pm-staff-action-error"
                                      : "pm-staff-action-success"
                                  }
                                >
                                  {counterFeedback[task.id].text}
                                </span>
                              )}
                            </div>
                          ) : task.status === "verified" && isAssignedToStaff ? (
                            <div className="pm-staff-row-controls">
                              <Link href="/staff/payments" className="pm-staff-row-secondary">
                                Counter payment
                              </Link>
                              <button
                                type="button"
                                onClick={() => void markDelivered(task.id)}
                                className="pm-staff-row-action"
                              >
                                Mark delivered
                              </button>
                            </div>
                          ) : (
                            <span className="pm-staff-no-action">
                              {task.status === "accepted"
                                ? "Assigned to another team member"
                                : task.status === "delivered"
                                  ? "Order completed"
                                  : "No action"}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {queueTasks.length === 0 && (
              <p className="pm-staff-empty">
                No collection requests are waiting right now.
              </p>
            )}
            <p className="pm-staff-table-note">
              Requests are tracked per product. The database does not currently
              include an aisle location or a separate order number.
            </p>
          </section>

          <aside
            data-gsap-dashboard
            aria-labelledby="staff-notifications-title"
            className="pm-staff-notifications"
          >
            <div className="pm-staff-panel-heading">
              <div>
                <p className="pm-staff-eyebrow">REALTIME</p>
                <h2 id="staff-notifications-title">Notifications</h2>
              </div>
              <span>{unreadNotificationCount} unread</span>
            </div>
            {notificationError && (
              <p role="status" className="pm-staff-notification-error">
                {notificationError}
              </p>
            )}
            {priorityTasks.length > 0 && (
              <div className="pm-staff-priority">
                <strong>Response target exceeded</strong>
                <p>
                  {priorityTasks.length} pending{" "}
                  {priorityTasks.length === 1 ? "request has" : "requests have"}{" "}
                  waited at least five minutes.
                </p>
              </div>
            )}
            {notifications.length === 0 ? (
              <p className="pm-staff-notification-empty">
                New assignments and task updates will appear here.
              </p>
            ) : (
              <ul className="pm-staff-notification-list">
                {notifications.slice(0, 8).map((notification) => (
                  <li
                    key={notification.id}
                    className={notification.read ? "" : "is-unread"}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        markNotificationRead(notification.id);
                        setFocusedTaskId(notification.taskId);
                        document
                          .getElementById(`task-${notification.taskId}`)
                          ?.scrollIntoView({
                            behavior: "smooth",
                            block: "center",
                          });
                      }}
                    >
                      <strong>{getNotificationTitle(notification)}</strong>
                      <span>{notification.productName}</span>
                      <span>
                        {notification.customerName} ·{" "}
                        {getTime(notification.createdAt)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {unreadNotificationCount > 0 && (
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
                className="pm-staff-mark-read"
              >
                Mark all read
              </button>
            )}
          </aside>
        </div>
      </div>
    </main>
  );
}
