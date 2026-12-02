
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ProductImage } from "@/components/ui/product-image";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { createClient } from "@/lib/supabase/client";
import {
  CartSummarySkeleton,
  CartTotalsSkeleton,
  DashboardSkeleton,
  NotificationListSkeleton,
  OrderTrackingSkeleton,
} from "@/components/ui/skeleton";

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
type CartSummaryItem = {
  id: string;
  quantity: number;
  products: {
    name: string;
    price: number;
    image_url: string | null;
    unit: string | null;
  } | null;
};

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value);
}

function TrackerStatusIcon({ status }: { status: TaskStatus }) {
  const common = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  return (
    <svg className="pm-customer-status-icon" viewBox="0 0 24 24" aria-hidden="true" {...common}>
      {status === "pending" && (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </>
      )}
      {status === "accepted" && (
        <>
          <path d="M4 8.5 12 4l8 4.5v8L12 21l-8-4.5v-8Z" />
          <path d="m8.5 12.5 2.2 2.2 4.8-5" />
        </>
      )}
      {status === "collected" && (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="m8 12.2 2.6 2.6L16.5 9" />
        </>
      )}
      {status === "cancelled" && (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="m9 9 6 6m0-6-6 6" />
        </>
      )}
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
  const [displayName, setDisplayName] = useState("there");
  const [loading, setLoading] = useState(true);
  const [verifiedCustomerId, setVerifiedCustomerId] = useState("");
  const [signingOut, setSigningOut] = useState(false);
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
  const [cartSummaryItems, setCartSummaryItems] = useState<CartSummaryItem[]>([]);
  const [cartSummaryLoading, setCartSummaryLoading] = useState(true);
  const [cartSummaryError, setCartSummaryError] = useState("");
  const [cartSummarySessionId, setCartSummarySessionId] = useState("");
  const trackerRequestIdRef = useRef(0);
  const cartRequestIdRef = useRef(0);
  const verifiedCustomerIdRef = useRef("");
  const counterSnapshotRef = useRef(
    new Map<string, CollectionCounter | null>()
  );
  const counterSnapshotSessionIdRef = useRef("");

  const loadCollectionTracker = useCallback(async () => {
    const requestId = ++trackerRequestIdRef.current;
    const isLatestRequest = () => requestId === trackerRequestIdRef.current;
    const customerUserId = verifiedCustomerIdRef.current;

    if (!customerUserId) return;

    try {
      const supabase = createClient();

      const {
        data: sessions,
        error: sessionError,
      } = await supabase
        .from("shopping_sessions")
        .select("id, session_code")
        .eq("customer_id", customerUserId)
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
        .eq("customer_id", customerUserId)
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

  const loadCartSummary = useCallback(async () => {
    const requestId = ++cartRequestIdRef.current;
    const isLatestRequest = () => requestId === cartRequestIdRef.current;

    if (!activeSessionId) {
      setCartSummaryItems([]);
      setCartSummaryError("");
      setCartSummaryLoading(false);
      setCartSummarySessionId("");
      return;
    }

    const supabase = createClient();
    const { data, error } = await supabase
      .from("shopping_cart_items")
      .select(`
        id,
        quantity,
        products (
          name,
          price,
          image_url,
          unit
        )
      `)
      .eq("shopping_session_id", activeSessionId)
      .eq("status", "active")
      .order("created_at", { ascending: false });

    if (!isLatestRequest()) return;

    if (error) {
      console.error("Customer dashboard cart summary error:", error);
      setCartSummaryError("Cart details could not be loaded.");
      setCartSummaryLoading(false);
      setCartSummarySessionId(activeSessionId);
      return;
    }

    const items = (data || []) as unknown as Array<
      Omit<CartSummaryItem, "products"> & {
        products:
          | CartSummaryItem["products"]
          | NonNullable<CartSummaryItem["products"]>[]
          | null;
      }
    >;
    setCartSummaryItems(
      items.map((item) => ({
        ...item,
        products: Array.isArray(item.products)
          ? item.products[0] ?? null
          : item.products,
      }))
    );
    setCartSummaryError("");
    setCartSummaryLoading(false);
    setCartSummarySessionId(activeSessionId);
  }, [activeSessionId]);

  const loadCustomerNotifications = useCallback(async () => {
    const customerUserId = verifiedCustomerIdRef.current;

    if (!customerUserId) return;

    const supabase = createClient();
    const notificationsRequest = supabase
      .from("customer_notifications")
      .select("id, product_name, counter, assigned_at, is_read")
      .eq("customer_id", customerUserId)
      .order("assigned_at", { ascending: false })
      .limit(50);
    const unreadCountRequest = supabase
      .from("customer_notifications")
      .select("id", { count: "exact", head: true })
      .eq("customer_id", customerUserId)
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

      verifiedCustomerIdRef.current = data.user.id;
      setVerifiedCustomerId(data.user.id);
      setEmail(data.user.email ?? "");
      const metadataName = data.user.user_metadata?.full_name;
      const profileName =
        typeof metadataName === "string" ? metadataName.trim() : "";
      setDisplayName(profileName || "there");

      const profileRequest = supabase
        .from("profiles")
        .select("full_name")
        .eq("id", data.user.id)
        .maybeSingle();

      if (active) {
        setLoading(false);
      }

      void startShopping();

      const { data: profile, error: profileError } = await profileRequest;
      if (profileError) {
        console.error("Customer profile could not be loaded:", profileError);
        return;
      }

      if (active && profile?.full_name?.trim()) {
        setDisplayName(profile.full_name.trim());
      }
    }

    checkUser();

    return () => {
      active = false;
    };
  }, [router, startShopping]);

  useEffect(() => {
    let active = true;
    const supabase = createClient();
    const refreshCart = () => {
      if (active) void loadCartSummary();
    };

    refreshCart();
    const channel = activeSessionId
      ? supabase
          .channel(`customer-cart-summary-${activeSessionId}`)
          .on(
            "postgres_changes",
            {
              event: "*",
              schema: "public",
              table: "shopping_cart_items",
              filter: `shopping_session_id=eq.${activeSessionId}`,
            },
            refreshCart
          )
          .subscribe((status) => {
            if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
              console.error(
                "Customer cart Realtime is unavailable; polling remains active."
              );
            }
          })
      : null;
    const pollingInterval = activeSessionId
      ? window.setInterval(refreshCart, 30000)
      : null;

    return () => {
      active = false;
      if (pollingInterval) window.clearInterval(pollingInterval);
      if (channel) void supabase.removeChannel(channel);
    };
  }, [activeSessionId, loadCartSummary]);

  useEffect(() => {
    const supabase = createClient();
    let channel: ReturnType<typeof supabase.channel> | null = null;
    if (!verifiedCustomerId) return;

    if (activeSessionId) {
      channel = supabase
        .channel(`customer-collection-${verifiedCustomerId}-${activeSessionId}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "staff_tasks",
            filter: `customer_id=eq.${verifiedCustomerId}`,
          },
          () => {
            void loadCollectionTracker();
          }
        )
        .subscribe();
    }

    const pollingInterval = window.setInterval(() => {
      void loadCollectionTracker();
    }, 30000);

    return () => {
      window.clearInterval(pollingInterval);
      if (channel) {
        void supabase.removeChannel(channel);
      }
    };
  }, [activeSessionId, loadCollectionTracker, verifiedCustomerId]);

  useEffect(() => {
    const supabase = createClient();
    let channel: ReturnType<typeof supabase.channel> | null = null;
    if (!verifiedCustomerId) return;

    void loadCustomerNotifications();
    channel = supabase
      .channel(`customer-notifications-${verifiedCustomerId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "customer_notifications",
          filter: `customer_id=eq.${verifiedCustomerId}`,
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
    const pollingInterval = window.setInterval(() => {
      void loadCustomerNotifications();
    }, 30000);

    return () => {
      window.clearInterval(pollingInterval);
      if (channel) {
        void supabase.removeChannel(channel);
      }
    };
  }, [loadCustomerNotifications, verifiedCustomerId]);

  const markCustomerNotificationRead = async (notificationId: string) => {
    if (!verifiedCustomerId) {
      setNotificationError("Sign in again to update this notification.");
      return;
    }

    const supabase = createClient();
    const { data, error } = await supabase
      .from("customer_notifications")
      .update({ is_read: true })
      .eq("id", notificationId)
      .eq("customer_id", verifiedCustomerId)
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

  function formatTimestamp(value: string | null) {
    if (!value) return null;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return null;
    return date.toLocaleString();
  }

  const displayedCartSummaryItems =
    cartSummarySessionId === activeSessionId ? cartSummaryItems : [];
  const displayedCartSummaryError =
    cartSummarySessionId === activeSessionId ? cartSummaryError : "";
  const displayedCartSummaryLoading =
    Boolean(activeSessionId) &&
    (cartSummarySessionId !== activeSessionId || cartSummaryLoading);
  const cartItemCount = displayedCartSummaryItems.reduce(
    (total, item) => total + item.quantity,
    0
  );
  const cartTotal = displayedCartSummaryItems.reduce(
    (total, item) =>
      total + Number(item.products?.price ?? 0) * item.quantity,
    0
  );

  if (loading) {
    return <DashboardSkeleton label="Verifying your customer dashboard" />;
  }

  return (
    <main className="pm-customer-shell">
      <div className="pm-customer-main">
        <header className="pm-customer-topbar">
          <Link href="/customer/dashboard" className="pm-customer-mobile-brand">
            PocketMart
          </Link>
          <div className="pm-customer-topbar-actions">
            <div className="pm-customer-notification-wrap">
              <button
                type="button"
                onClick={() => setNotificationsOpen((open) => !open)}
                aria-label={`Notifications${unreadNotificationCount ? `, ${unreadNotificationCount} unread` : ""}`}
                aria-expanded={notificationsOpen}
                aria-controls="customer-notifications-panel"
                className="pm-customer-notification-button"
              >
                <BellIcon />
                {unreadNotificationCount > 0 && (
                  <span className="pm-customer-notification-count">
                    {unreadNotificationCount > 99
                      ? "99+"
                      : unreadNotificationCount}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <section
                  id="customer-notifications-panel"
                  aria-label="Customer notifications"
                  className="pm-customer-notification-panel"
                >
                  <div className="pm-customer-notification-heading">
                    <div>
                      <h2>Notifications</h2>
                      <p>{unreadNotificationCount} unread</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setNotificationsOpen(false)}
                      aria-label="Close notifications"
                    >
                      Close
                    </button>
                  </div>
                  {notificationError && (
                    <p role="alert" className="pm-customer-notification-error">
                      {notificationError}
                    </p>
                  )}
                  {notificationsLoading ? (
                    <NotificationListSkeleton />
                  ) : customerNotifications.length === 0 ? (
                    <p className="pm-customer-notification-empty">
                      Counter updates will appear here.
                    </p>
                  ) : (
                    <ul>
                      {customerNotifications.map((notification) => (
                        <li key={notification.id}>
                          <button
                            type="button"
                            onClick={() =>
                              void markCustomerNotificationRead(notification.id)
                            }
                            disabled={notification.is_read}
                          >
                            <span>
                              <strong>{notification.product_name}</strong>
                              <span>
                                Collection counter: {notification.counter}
                              </span>
                              <time dateTime={notification.assigned_at}>
                                {new Date(
                                  notification.assigned_at
                                ).toLocaleString()}
                              </time>
                            </span>
                            <span>
                              {notification.is_read ? "Read" : "Unread"}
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
              className="pm-customer-logout"
            >
              {signingOut ? "Signing out..." : "Logout"}
            </button>
          </div>
        </header>

        <div className="pm-customer-content">
          <section
            data-gsap-dashboard
            id="profile"
            className="pm-customer-welcome"
          >
            <div>
              <p className="pm-customer-eyebrow">CUSTOMER DASHBOARD</p>
              <h1>Welcome back, {displayName}.</h1>
              <p>
                Your shopping session is{" "}
                <strong>
                  {sessionStatus || (activeSessionId ? "active" : "not active")}
                </strong>
                {activeSessionCode || customerId
                  ? ` · Session ${activeSessionCode || customerId}`
                  : ""}
              </p>
            </div>
            <div className="pm-customer-session-chip">
              <span className="pm-session-indicator" aria-hidden="true" />
              <span>
                <span>Today&apos;s session</span>
                <strong>{activeSessionCode || customerId || "Not available"}</strong>
              </span>
            </div>
          </section>

          {(sessionMessage || trackerError) && (
            <p
              role={trackerError ? "alert" : "status"}
              className={`pm-customer-feedback ${
                trackerError ? "is-error" : ""
              }`}
            >
              {trackerError || sessionMessage}
            </p>
          )}

          <section data-gsap-dashboard className="pm-customer-scan-panel">
            <div className="pm-customer-scan-copy">
              <p className="pm-customer-eyebrow">IN-STORE SHOPPING</p>
              <h2>Scan as you shop.</h2>
              <p>
                Scan a product barcode to see its details and add it to your
                order.
              </p>
            </div>
            <Link href="/customer/scan" className="pm-customer-scan-button">
              Scan Products
            </Link>
          </section>

          <div className="pm-customer-dashboard-grid">
            <section
              data-gsap-dashboard
              aria-labelledby="cart-summary-title"
              className="pm-customer-panel pm-customer-cart-panel"
            >
              <div className="pm-customer-panel-heading">
                <div>
                  <p className="pm-customer-eyebrow">YOUR SELECTION</p>
                  <h2 id="cart-summary-title">Shopping cart</h2>
                </div>
                <Link href="/customer/cart">View Cart</Link>
              </div>
              {displayedCartSummaryLoading ? (
                <CartSummarySkeleton />
              ) : (
                <>
                  <div className="pm-customer-cart-total">
                    <span>
                      <AnimatedNumber value={cartItemCount} />{" "}
                      {cartItemCount === 1 ? "item" : "items"}
                    </span>
                    <strong>
                      <AnimatedNumber
                        value={cartTotal}
                        format={formatCurrency}
                      />
                    </strong>
                  </div>
                  {displayedCartSummaryError ? (
                    <p role="alert" className="pm-customer-inline-error">
                      {displayedCartSummaryError}
                    </p>
                  ) : displayedCartSummaryItems.length === 0 ? (
                    <p className="pm-customer-empty">
                      Your cart is empty. Scan a product to get started.
                    </p>
                  ) : (
                    <ul className="pm-customer-cart-items">
                      {displayedCartSummaryItems.slice(0, 3).map((item) => (
                        <li key={item.id}>
                          {item.products?.image_url ? (
                            <ProductImage
                              src={item.products.image_url}
                              alt=""
                              width={48}
                              height={48}
                              className="pm-customer-product-image"
                            />
                          ) : (
                            <div
                              className="pm-customer-product-placeholder"
                              aria-hidden="true"
                            />
                          )}
                          <span className="pm-customer-product-details">
                            <strong>{item.products?.name || "Product"}</strong>
                            <span>
                              {item.quantity} ×{" "}
                              {formatCurrency(Number(item.products?.price ?? 0))}
                              {item.products?.unit
                                ? ` / ${item.products.unit}`
                                : ""}
                            </span>
                          </span>
                          <strong className="pm-customer-product-subtotal">
                            {formatCurrency(
                              Number(item.products?.price ?? 0) * item.quantity
                            )}
                          </strong>
                        </li>
                      ))}
                    </ul>
                  )}
                  {displayedCartSummaryItems.length > 3 && (
                    <p className="pm-customer-more-items">
                      +{displayedCartSummaryItems.length - 3} more products
                    </p>
                  )}
                </>
              )}
            </section>

            <section
              data-gsap-dashboard
              id="orders"
              aria-labelledby="order-tracking-title"
              className="pm-customer-panel pm-customer-orders-panel"
            >
              <div className="pm-customer-panel-heading">
                <div>
                  <p className="pm-customer-eyebrow">LIVE UPDATES</p>
                  <h2 id="order-tracking-title">Collection tracking</h2>
                </div>
                <span className="pm-customer-overall-status">{overallStatus}</span>
              </div>
              {trackerState === "loading" ? (
                <OrderTrackingSkeleton />
              ) : trackerState === "error" ? (
                <p role="alert" className="pm-customer-inline-error">
                  {trackerError}
                </p>
              ) : collectionTasks.length === 0 ? (
                <p className="pm-customer-empty">
                  No collection requests for this shopping session yet.
                </p>
              ) : (
                <>
                  <div className="pm-customer-progress-summary">
                    <span>
                      {collectedCount} of {collectibleCount} items collected
                    </span>
                    <span>{collectionProgress}%</span>
                  </div>
                  <div
                    className="pm-customer-progress-track"
                    role="progressbar"
                    aria-label="Collection progress"
                    aria-valuenow={collectionProgress}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <span style={{ width: `${collectionProgress}%` }} />
                  </div>
                  <div className="pm-customer-status-counts">
                    <span>Pending <strong>{pendingCount}</strong></span>
                    <span>Accepted <strong>{acceptedCount}</strong></span>
                    <span>Collected <strong>{collectedCount}</strong></span>
                    <span>Cancelled <strong>{cancelledCount}</strong></span>
                  </div>
                  {counterNotification && (
                    <p role="status" className="pm-customer-counter-update">
                      {counterNotification}
                    </p>
                  )}
                  <ul className="pm-customer-order-list">
                    {collectionTasks
                      .slice(0, trackerExpanded ? 8 : 3)
                      .map((task) => {
                        const cartItem = Array.isArray(task.cart_items)
                          ? task.cart_items[0]
                          : task.cart_items;
                        const product = Array.isArray(cartItem?.products)
                          ? cartItem.products[0]
                          : cartItem?.products;
                        const statusLabel =
                          task.status === "accepted"
                            ? "Preparing"
                            : task.status.charAt(0).toUpperCase() +
                              task.status.slice(1);

                        return (
                          <li key={task.id}>
                            <div className="pm-customer-order-main">
                              <strong>{product?.name || "Collection item"}</strong>
                              <span>
                                Request {task.id.slice(0, 8).toUpperCase()} · Qty{" "}
                                {cartItem?.quantity ?? 0}
                              </span>
                              <span>
                                Requested {formatTimestamp(task.requested_at) || "Time unavailable"}
                                {task.accepted_at
                                  ? ` · Accepted ${formatTimestamp(task.accepted_at)}`
                                  : ""}
                                {task.collected_at
                                  ? ` · Collected ${formatTimestamp(task.collected_at)}`
                                  : ""}
                              </span>
                            </div>
                            <div className="pm-customer-order-side">
                              <span
                                className={`pm-customer-status is-${task.status}`}
                              >
                                <TrackerStatusIcon status={task.status} />
                                {statusLabel}
                              </span>
                              <span>
                                {task.collection_counter || "Counter pending"}
                              </span>
                            </div>
                          </li>
                        );
                      })}
                  </ul>
                  {collectionTasks.length > 3 && (
                    <button
                      type="button"
                      onClick={() => setTrackerExpanded((expanded) => !expanded)}
                      aria-expanded={trackerExpanded}
                      className="pm-customer-show-more"
                    >
                      {trackerExpanded ? "Show fewer requests" : "Show all requests"}
                    </button>
                  )}
                </>
              )}
            </section>
          </div>

          <section
            data-gsap-dashboard
            id="settings"
            className="pm-customer-account-panel"
          >
            <div>
              <p className="pm-customer-eyebrow">ACCOUNT</p>
              <h2>Profile and updates</h2>
            </div>
            <div className="pm-customer-account-details">
              <div>
                <span>Signed in as</span>
                <strong>{email || "Email unavailable"}</strong>
              </div>
              <div>
                <span>Collection notifications</span>
                <strong>Counter updates appear here automatically</strong>
              </div>
            </div>
          </section>
        </div>
      </div>

      <div
        role="region"
        aria-label="Shopping cart summary"
        className="pm-customer-mobile-cartbar"
      >
        <div>
          {displayedCartSummaryLoading ? (
            <CartTotalsSkeleton />
          ) : (
            <>
              <span>
                <AnimatedNumber value={cartItemCount} />{" "}
                {cartItemCount === 1 ? "item" : "items"}
              </span>
              <strong>
                <AnimatedNumber value={cartTotal} format={formatCurrency} />
              </strong>
            </>
          )}
        </div>
        <Link href="/customer/cart" className="pm-customer-mobile-cart">
          View Cart
        </Link>
      </div>
    </main>
  );
}
