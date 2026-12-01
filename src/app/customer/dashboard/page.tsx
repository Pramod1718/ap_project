
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ProductImage } from "@/components/ui/product-image";
import { createClient } from "@/lib/supabase/client";

type TaskStatus = "pending" | "accepted" | "collected" | "cancelled";
type CollectionCounter = "Counter 1" | "Counter 2" | "Counter 3";
type CustomerNotification = {
  id: string;
  product_name: string;
  counter: CollectionCounter;
  assigned_at: string;
  is_read: boolean;
};

type CollectionTask = {
  id: string;
  status: TaskStatus;
  collection_counter: CollectionCounter | null;
  requested_at: string;
  accepted_at: string | null;
  collected_at: string | null;
  cart_items:
    | {
        quantity: number;
        carts:
          | {
              shopping_session_id: string;
            }
          | {
              shopping_session_id: string;
            }[]
          | null;
        products:
          | {
              name: string;
              image_url: string | null;
            }
          | {
              name: string;
              image_url: string | null;
            }[]
          | null;
      }
    | {
        quantity: number;
        carts:
          | {
              shopping_session_id: string;
            }
          | {
              shopping_session_id: string;
            }[]
          | null;
        products:
          | {
              name: string;
              image_url: string | null;
            }
          | {
              name: string;
              image_url: string | null;
            }[]
          | null;
      }[]
    | null;
};

type TrackerState = "loading" | "ready" | "empty" | "error";

function PackageIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M4 7.5 12 3l8 4.5v9L12 21l-8-4.5z" />
      <path d="M4 7.5 12 12l8-4.5M12 12v9" />
    </svg>
  );
}

function ClockIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

function UserCheckIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="10" cy="7" r="4" />
      <path d="m16 11 2 2 4-4" />
    </svg>
  );
}

function CheckIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="m8 12 2.5 2.5L16.5 8" />
    </svg>
  );
}

function CrossIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="m9 9 6 6M15 9l-6 6" />
    </svg>
  );
}

function ChevronIcon({ expanded }: { expanded: boolean }) {
  return (
    <svg className={`h-5 w-5 transition-transform duration-200 motion-reduce:transition-none ${expanded ? "rotate-180" : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function BellIcon() {
  return (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
      <path d="M10 21h4" />
    </svg>
  );
}

export default function CustomerDashboard() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [signingOut, setSigningOut] = useState(false);
  const [startingShopping, setStartingShopping] = useState(false);
  const [customerId, setCustomerId] = useState("");
  const [sessionStatus, setSessionStatus] = useState("");
  const [sessionMessage, setSessionMessage] = useState("");
  const [trackerExpanded, setTrackerExpanded] = useState(false);
  const [trackerState, setTrackerState] = useState<TrackerState>("loading");
  const [activeSessionId, setActiveSessionId] = useState("");
  const [activeSessionCode, setActiveSessionCode] = useState("");
  const [collectionTasks, setCollectionTasks] = useState<CollectionTask[]>([]);
  const [counterNotification, setCounterNotification] = useState("");
  const [trackerError, setTrackerError] = useState("");
  const [customerNotifications, setCustomerNotifications] = useState<
    CustomerNotification[]
  >([]);
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationsLoading, setNotificationsLoading] = useState(true);
  const [notificationError, setNotificationError] = useState("");
  const trackerRequestIdRef = useRef(0);
  const counterSnapshotRef = useRef(
    new Map<string, CollectionCounter | null>()
  );
  const counterSnapshotSessionIdRef = useRef("");

  const loadCollectionTracker = useCallback(async () => {
    const requestId = ++trackerRequestIdRef.current;
    const isLatestRequest = () => requestId === trackerRequestIdRef.current;
    try {
      const supabase = createClient();
      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (!isLatestRequest()) return;

      if (authError || !authData.user) {
        setActiveSessionId("");
        setActiveSessionCode("");
        setCollectionTasks([]);
        setCounterNotification("");
        counterSnapshotRef.current.clear();
        counterSnapshotSessionIdRef.current = "";
        setTrackerState("error");
        setTrackerError("Sign-in could not be verified.");
        return;
      }

      const {
        data: sessions,
        error: sessionError,
      } = await supabase
        .from("shopping_sessions")
        .select("id, session_code")
        .eq("customer_id", authData.user.id)
        .eq("status", "active")
        .order("started_at", { ascending: false })
        .limit(2);

      if (!isLatestRequest()) return;

      if (sessionError) {
        setActiveSessionId("");
        setActiveSessionCode("");
        setCollectionTasks([]);
        setTrackerState("error");
        setTrackerError("The active shopping session could not be identified.");
        return;
      }

      if (!sessions || sessions.length === 0) {
        setActiveSessionId("");
        setActiveSessionCode("");
        setCollectionTasks([]);
        setCounterNotification("");
        counterSnapshotRef.current.clear();
        counterSnapshotSessionIdRef.current = "";
        setTrackerState("empty");
        setTrackerError("");
        return;
      }

      if (sessions.length !== 1) {
        setActiveSessionId("");
        setActiveSessionCode("");
        setCollectionTasks([]);
        setCounterNotification("");
        counterSnapshotRef.current.clear();
        counterSnapshotSessionIdRef.current = "";
        setTrackerState("error");
        setTrackerError("Your active shopping session could not be identified uniquely.");
        return;
      }

      const session = sessions[0];
      if (counterSnapshotSessionIdRef.current !== session.id) {
        counterSnapshotRef.current.clear();
        counterSnapshotSessionIdRef.current = session.id;
        setCounterNotification("");
      }
      setActiveSessionId(session.id);
      setActiveSessionCode(String(session.session_code));

      const { data: taskRows, error: taskError } = await supabase
        .from("staff_tasks")
        .select(`
          id,
          status,
          collection_counter,
          requested_at,
          accepted_at,
          collected_at,
          cart_items!inner (
            quantity,
            carts!inner (
              shopping_session_id
            ),
            products (
              name,
              image_url
            )
          )
        `)
        .eq("customer_id", authData.user.id)
        .eq("cart_items.carts.shopping_session_id", session.id)
        .in("status", ["pending", "accepted", "collected", "cancelled"])
        .order("requested_at", { ascending: false });

      if (!isLatestRequest()) return;

      if (taskError) {
        setCollectionTasks([]);
        setTrackerState("error");
        setTrackerError("Collection status could not be loaded.");
        return;
      }

      const currentTasks = (taskRows || []) as unknown as CollectionTask[];
      const previousCounters = counterSnapshotRef.current;
      const changedCounters = currentTasks.filter((task) => {
        if (task.collection_counter === null) return false;
        if (previousCounters.has(task.id)) {
          return previousCounters.get(task.id) !== task.collection_counter;
        }
        return previousCounters.size > 0;
      });

      if (changedCounters.length === 1) {
        const changedTask = changedCounters[0];
        const previousCounter = previousCounters.get(changedTask.id);
        setCounterNotification(
          previousCounter
            ? `Your counter changed to ${changedTask.collection_counter}.`
            : `${changedTask.collection_counter} was assigned to one of your collection requests.`
        );
      } else if (changedCounters.length > 1) {
        setCounterNotification(
          `Counter assignments changed for ${changedCounters.length} of your collection requests.`
        );
      }

      const nextCounterSnapshot = new Map<string, CollectionCounter | null>();
      currentTasks.forEach((task) => {
        nextCounterSnapshot.set(task.id, task.collection_counter);
      });
      counterSnapshotRef.current = nextCounterSnapshot;
      setCollectionTasks(currentTasks);
      setTrackerState("ready");
      setTrackerError("");
    } catch (error) {
      if (!isLatestRequest()) return;

      console.error("Collection tracker refresh error:", error);
      setActiveSessionId("");
      setActiveSessionCode("");
      setCollectionTasks([]);
      setTrackerState("error");
      setTrackerError("Collection status could not be refreshed.");
    }
  }, []);

  const loadCustomerNotifications = useCallback(async () => {
    const supabase = createClient();
    const { data: authData, error: authError } = await supabase.auth.getUser();

    if (authError || !authData.user) {
      if (authError) {
        console.error("Customer notification authentication failed:", authError);
      }
      setCustomerNotifications([]);
      setUnreadNotificationCount(0);
      setNotificationsLoading(false);
      setNotificationError("Notifications could not be loaded.");
      return;
    }

    const notificationsRequest = supabase
      .from("customer_notifications")
      .select("id, product_name, counter, assigned_at, is_read")
      .eq("customer_id", authData.user.id)
      .order("assigned_at", { ascending: false })
      .limit(50);
    const unreadCountRequest = supabase
      .from("customer_notifications")
      .select("id", { count: "exact", head: true })
      .eq("customer_id", authData.user.id)
      .eq("is_read", false);
    const [
      { data, error },
      { count, error: unreadCountError },
    ] = await Promise.all([notificationsRequest, unreadCountRequest]);

    if (error || unreadCountError) {
      console.error(
        "Customer notifications could not be loaded:",
        error || unreadCountError
      );
      setNotificationsLoading(false);
      setNotificationError("Notifications could not be loaded. Please try again.");
      return;
    }

    setCustomerNotifications((data || []) as CustomerNotification[]);
    setUnreadNotificationCount(count || 0);
    setNotificationsLoading(false);
    setNotificationError("");
  }, []);

  useEffect(() => {
    return () => {
      trackerRequestIdRef.current += 1;
    };
  }, []);

  const startShopping = useCallback(async () => {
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
      await loadCollectionTracker();
    }
  }, [loadCollectionTracker]);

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
  }, [router, startShopping]);

  useEffect(() => {
    const supabase = createClient();
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;

    async function subscribeToCollectionTasks() {
      const { data: authData, error } =
        await supabase.auth.getUser();

      if (cancelled || error || !authData.user) return;

      channel = supabase
        .channel(`customer-collection-${authData.user.id}-${activeSessionId}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "staff_tasks",
            filter: `customer_id=eq.${authData.user.id}`,
          },
          () => {
            void loadCollectionTracker();
          }
        )
        .subscribe();
    }

    if (activeSessionId) {
        void subscribeToCollectionTasks();
    }

    const pollingInterval = window.setInterval(() => {
      void loadCollectionTracker();
    }, 30000);

    return () => {
      cancelled = true;
      window.clearInterval(pollingInterval);
      if (channel) {
        void supabase.removeChannel(channel);
      }
    };
  }, [activeSessionId, loadCollectionTracker]);

  useEffect(() => {
    const supabase = createClient();
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;

    async function subscribeToCustomerNotifications() {
      const { data: authData, error } = await supabase.auth.getUser();

      if (cancelled) return;
      if (error || !authData.user) {
        setNotificationsLoading(false);
        setCustomerNotifications([]);
        setUnreadNotificationCount(0);
        setNotificationError("Notifications could not be loaded.");
        if (error) {
          console.error("Customer notification authentication failed:", error);
        }
        return;
      }

      void loadCustomerNotifications();
      channel = supabase
        .channel(`customer-notifications-${authData.user.id}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "customer_notifications",
            filter: `customer_id=eq.${authData.user.id}`,
          },
          () => {
            void loadCustomerNotifications();
          }
        )
        .subscribe((status) => {
          if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
            console.error(
              "Customer notification Realtime is unavailable; polling remains active."
            );
          }
        });
    }

    void subscribeToCustomerNotifications();
    const pollingInterval = window.setInterval(() => {
      void loadCustomerNotifications();
    }, 30000);

    return () => {
      cancelled = true;
      window.clearInterval(pollingInterval);
      if (channel) {
        void supabase.removeChannel(channel);
      }
    };
  }, [loadCustomerNotifications]);

  const markCustomerNotificationRead = async (notificationId: string) => {
    const supabase = createClient();
    const { data: authData, error: authError } = await supabase.auth.getUser();

    if (authError || !authData.user) {
      setNotificationError("Sign in again to update this notification.");
      if (authError) {
        console.error("Customer notification authentication failed:", authError);
      }
      return;
    }

    const { data, error } = await supabase
      .from("customer_notifications")
      .update({ is_read: true })
      .eq("id", notificationId)
      .eq("customer_id", authData.user.id)
      .eq("is_read", false)
      .select("id")
      .maybeSingle();

    if (error || !data) {
      console.error("Customer notification could not be marked as read:", error);
      setNotificationError("This notification could not be marked as read.");
      return;
    }

    setCustomerNotifications((current) =>
      current.map((notification) =>
        notification.id === notificationId
          ? { ...notification, is_read: true }
          : notification
      )
    );
    setUnreadNotificationCount((current) => Math.max(0, current - 1));
    setNotificationError("");
  };

  const handleLogout = async () => {
    setSigningOut(true);
    const supabase = createClient();
    const { error } = await supabase.auth.signOut();

    if (error) {
      alert(error.message);
      setSigningOut(false);
      return;
    }

    counterSnapshotRef.current.clear();
    counterSnapshotSessionIdRef.current = "";
    setCounterNotification("");
    setCollectionTasks([]);
    setCustomerNotifications([]);
    setUnreadNotificationCount(0);
    setNotificationsOpen(false);
    router.replace("/login");
    router.refresh();
  };

  const pendingCount = collectionTasks.filter(
    (task) => task.status === "pending"
  ).length;
  const acceptedCount = collectionTasks.filter(
    (task) => task.status === "accepted"
  ).length;
  const collectedCount = collectionTasks.filter(
    (task) => task.status === "collected"
  ).length;
  const cancelledCount = collectionTasks.filter(
    (task) => task.status === "cancelled"
  ).length;
  const totalCount = collectionTasks.length;
  const collectibleCount = totalCount - cancelledCount;
  const collectionProgress =
    collectibleCount > 0
      ? Math.round((collectedCount / collectibleCount) * 100)
      : 0;
  const overallStatus =
    totalCount === 0
      ? "No requests"
      : cancelledCount === totalCount
        ? "Cancelled"
        : collectedCount === collectibleCount && cancelledCount > 0
          ? "No items outstanding"
          : collectedCount === totalCount
            ? "Collected"
            : "In progress";

  const statusSummaries = [
    {
      label: "Pending",
      count: pendingCount,
      icon: <ClockIcon />,
      iconClass: "bg-[#A68A45]/15 text-[#8A6D26]",
    },
    {
      label: "Accepted",
      count: acceptedCount,
      icon: <UserCheckIcon />,
      iconClass: "bg-blue-100 text-blue-700",
    },
    {
      label: "Collected",
      count: collectedCount,
      icon: <CheckIcon />,
      iconClass: "bg-[#355E3B]/10 text-[#355E3B]",
    },
    {
      label: "Cancelled",
      count: cancelledCount,
      icon: <CrossIcon />,
      iconClass: "bg-red-100 text-red-700",
    },
  ];

  function formatTimestamp(value: string | null) {
    if (!value) return null;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return null;
    return date.toLocaleString();
  }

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

          <div className="flex items-center gap-3">
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotificationsOpen((open) => !open)}
                aria-label={`Notifications${unreadNotificationCount ? `, ${unreadNotificationCount} unread` : ""}`}
                aria-expanded={notificationsOpen}
                aria-controls="customer-notifications-panel"
                className="relative flex h-10 w-10 items-center justify-center rounded-full border border-white/30 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <BellIcon />
                {unreadNotificationCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#A68A45] px-1 text-[10px] font-bold text-white">
                    {unreadNotificationCount > 99 ? "99+" : unreadNotificationCount}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <section
                  id="customer-notifications-panel"
                  aria-label="Customer notifications"
                  className="absolute right-0 top-full z-50 mt-3 w-[min(24rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-[#B6A58A]/50 bg-white text-[#173B2F] shadow-xl"
                >
                  <div className="flex items-center justify-between border-b border-[#B6A58A]/30 px-4 py-3">
                    <div>
                      <h2 className="font-semibold">Notifications</h2>
                      <p className="text-xs text-[#6B756D]">
                        {unreadNotificationCount} unread
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setNotificationsOpen(false)}
                      aria-label="Close notifications"
                      className="rounded-full px-2 py-1 text-sm text-[#6B756D] hover:bg-[#F7F5EE]"
                    >
                      Close
                    </button>
                  </div>

                  {notificationError && (
                    <p role="alert" className="px-4 py-3 text-sm text-red-700">
                      {notificationError}
                    </p>
                  )}
                  {notificationsLoading ? (
                    <p className="px-4 py-5 text-sm text-[#6B756D]">
                      Loading notifications…
                    </p>
                  ) : customerNotifications.length === 0 ? (
                    <p className="px-4 py-5 text-sm text-[#6B756D]">
                      No counter notifications yet.
                    </p>
                  ) : (
                    <ul className="max-h-96 divide-y divide-[#B6A58A]/25 overflow-y-auto">
                      {customerNotifications.map((notification) => (
                        <li key={notification.id}>
                          <button
                            type="button"
                            onClick={() =>
                              void markCustomerNotificationRead(notification.id)
                            }
                            disabled={notification.is_read}
                            className={`w-full px-4 py-3 text-left hover:bg-[#F7F5EE] disabled:cursor-default ${
                              notification.is_read ? "bg-white" : "bg-[#F7F5EE]/70"
                            }`}
                          >
                            <span className="flex items-start justify-between gap-3">
                              <span className="min-w-0">
                                <span className="block truncate text-sm font-semibold">
                                  {notification.product_name}
                                </span>
                                <span className="mt-1 block text-sm text-[#355E3B]">
                                  Collection counter: {notification.counter}
                                </span>
                                <time
                                  dateTime={notification.assigned_at}
                                  className="mt-1 block text-xs text-[#6B756D]"
                                >
                                  {new Date(notification.assigned_at).toLocaleString()}
                                </time>
                              </span>
                              <span className="mt-1 shrink-0 text-xs font-medium text-[#A68A45]">
                                {notification.is_read ? "Read" : "Unread"}
                              </span>
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              )}
            </div>

            <button
              onClick={handleLogout}
              disabled={signingOut}
              className="rounded-full border border-white/30 px-5 py-2 text-sm font-medium hover:bg-white/10 disabled:opacity-50"
            >
              {signingOut ? "Signing out..." : "Log out"}
            </button>
          </div>
        </div>
      </header>

      <aside
        className="border-b border-[#B6A58A]/40 bg-white"
        aria-label="Collection tracking"
      >
        <div className="mx-auto max-w-7xl px-6 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#355E3B]/10 text-[#355E3B]">
              <PackageIcon />
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#A68A45]">
                Collection Status
              </p>

              {trackerState === "loading" ? (
                <p className="mt-0.5 text-sm font-semibold text-[#173B2F]">
                  Loading collection status…
                </p>
              ) : trackerState === "error" ? (
                <p className="mt-0.5 text-sm font-semibold text-red-700">
                  {trackerError}
                </p>
              ) : trackerState === "empty" ? (
                <p className="mt-0.5 text-sm font-semibold text-[#173B2F]">
                  No active shopping session
                </p>
              ) : (
                <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                  <span className="font-semibold text-[#173B2F]">
                    Shopping ID: {activeSessionCode || customerId || "Unavailable"}
                  </span>
                  <span className="text-[#6B756D]">{overallStatus}</span>
                  <span className="font-semibold text-[#355E3B]">
                    {collectibleCount > 0
                      ? `${collectedCount}/${collectibleCount} collected`
                      : totalCount > 0
                        ? "No items to collect"
                        : "0/0 collected"}
                  </span>
                </div>
              )}

              {trackerState === "ready" && collectibleCount > 0 && (
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#B6A58A]/25">
                  <div
                    className="h-full rounded-full bg-[#355E3B] transition-[width] duration-300 motion-reduce:transition-none"
                    style={{ width: `${collectionProgress}%` }}
                  />
                </div>
              )}

              {trackerState === "ready" && (
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                  {statusSummaries.map((item) => (
                    <span
                      key={item.label}
                      className="inline-flex items-center gap-1.5 text-xs text-[#6B756D]"
                    >
                      <span className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${item.iconClass}`}>
                        {item.icon}
                      </span>
                      {item.label} <span className="font-semibold text-[#173B2F]">{item.count}</span>
                    </span>
                  ))}
                </div>
              )}

              {trackerState === "ready" && counterNotification && (
                <p
                  role="status"
                  className="mt-3 rounded-xl border border-[#B6A58A]/40 bg-[#F7F5EE] px-4 py-3 text-xs leading-5 text-[#6B756D]"
                >
                  {counterNotification}
                </p>
              )}
            </div>

            {trackerState === "ready" && (
              <button
                type="button"
                onClick={() => setTrackerExpanded((expanded) => !expanded)}
                aria-expanded={trackerExpanded}
                aria-label={trackerExpanded ? "Collapse collection details" : "Expand collection details"}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#355E3B] hover:bg-[#355E3B]/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#355E3B]"
              >
                <ChevronIcon expanded={trackerExpanded} />
              </button>
            )}
          </div>

          {trackerState === "ready" && (
            <div
              className={`grid transition-[grid-template-rows] duration-300 motion-reduce:transition-none ${
                trackerExpanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
              }`}
              aria-hidden={!trackerExpanded}
            >
              <div className="overflow-hidden">
                <div className="pt-3">
                  {totalCount === 0 ? (
                    <p className="rounded-xl bg-[#F7F5EE] px-4 py-3 text-sm text-[#6B756D]">
                      No collection requests for this active shopping session.
                    </p>
                  ) : (
                    <>
                      <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                        {[
                          ...statusSummaries,
                        ].map((item) => (
                          <div
                            key={item.label}
                            className="flex items-center justify-between rounded-xl border border-[#B6A58A]/35 px-3 py-2 text-sm"
                          >
                            <span className="flex items-center gap-1.5 text-[#6B756D]">
                              {item.icon}
                              {item.label}
                            </span>
                            <span className="font-bold text-[#173B2F]">{item.count}</span>
                          </div>
                        ))}
                      </div>

                      <div className="divide-y divide-[#B6A58A]/25">
                        {collectionTasks.map((task) => {
                          const cartItems = Array.isArray(task.cart_items)
                            ? task.cart_items[0]
                            : task.cart_items;
                          const productRow = cartItems?.products;
                          const product = Array.isArray(productRow)
                            ? productRow[0]
                            : productRow;
                          const quantity = cartItems?.quantity ?? 0;
                          const statusLabel =
                            task.status === "pending"
                              ? "Pending"
                              : task.status === "accepted"
                                ? "Accepted"
                                : task.status === "collected"
                                  ? "Collected"
                                  : "Cancelled";

                          return (
                            <div
                              key={task.id}
                              className="grid gap-3 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
                            >
                              <div className="flex min-w-0 items-center gap-3">
                                {product?.image_url ? (
                                  <ProductImage
                                    src={product.image_url}
                                    alt=""
                                    width={48}
                                    height={48}
                                    className="h-12 w-12 shrink-0 rounded-lg border border-[#B6A58A]/30 bg-[#F7F5EE] object-contain"
                                  />
                                ) : (
                                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-[#B6A58A]/30 bg-[#F7F5EE] text-[#A68A45]">
                                    <PackageIcon />
                                  </div>
                                )}

                                <div className="min-w-0">
                                  <p className="truncate font-semibold text-[#173B2F]">
                                    {product?.name || "Product"}
                                  </p>
                                  <p data-numeric className="mt-0.5 text-xs text-[#6B756D]">
                                    Quantity: {quantity}
                                  </p>
                                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-[#6B756D]">
                                    {formatTimestamp(task.requested_at) && (
                                      <span>Requested: {formatTimestamp(task.requested_at)}</span>
                                    )}
                                    {formatTimestamp(task.accepted_at) && (
                                      <span>Accepted: {formatTimestamp(task.accepted_at)}</span>
                                    )}
                                    {formatTimestamp(task.collected_at) && (
                                      <span>Collected: {formatTimestamp(task.collected_at)}</span>
                                    )}
                                  </div>
                                </div>
                              </div>

                              <div className="flex flex-col items-start gap-2 sm:items-end">
                                <span
                                  className={`inline-flex w-fit items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                                    task.status === "collected"
                                      ? "bg-[#355E3B]/10 text-[#355E3B]"
                                      : task.status === "cancelled"
                                        ? "bg-red-50 text-red-700"
                                        : task.status === "accepted"
                                          ? "bg-blue-50 text-blue-700"
                                          : "bg-[#F7F5EE] text-[#173B2F]"
                                  }`}
                                >
                                  {task.status === "collected" ? (
                                    <CheckIcon />
                                  ) : task.status === "cancelled" ? (
                                    <CrossIcon />
                                  ) : task.status === "accepted" ? (
                                    <UserCheckIcon />
                                  ) : (
                                    <ClockIcon />
                                  )}
                                  {statusLabel}
                                </span>
                                <p className="text-xs text-[#6B756D]">
                                  Collection counter:{" "}
                                  {task.collection_counter || "Not assigned yet"}
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </aside>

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
              Your ID is valid for today&apos;s shopping session.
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

            <Link
              href="/customer/cart"
              className="inline-flex mt-5 items-center justify-center rounded-full bg-[#355E3B] text-white px-6 py-3 font-semibold hover:bg-[#173B2F] transition"
            >
              View My Cart
            </Link>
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
