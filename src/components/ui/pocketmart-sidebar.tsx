"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { createClient } from "@/lib/supabase/client";

export type SidebarRole = "admin" | "staff" | "customer";

type SidebarIcon =
  | "overview"
  | "products"
  | "inventory"
  | "orders"
  | "customers"
  | "staff"
  | "analytics"
  | "settings"
  | "dashboard"
  | "scan"
  | "cart"
  | "scanner"
  | "logout";

type SidebarItem = {
  label: string;
  href: string;
  icon: SidebarIcon;
  disabled?: boolean;
};

const roleItems: Record<SidebarRole, SidebarItem[]> = {
  admin: [
    { label: "Overview", href: "/admin/dashboard", icon: "overview" },
    { label: "Products", href: "/admin/products", icon: "products" },
    { label: "Inventory", href: "#inventory", icon: "inventory" },
    { label: "Orders", href: "#orders", icon: "orders" },
    { label: "Customers", href: "#customers", icon: "customers" },
    { label: "Staff", href: "#staff", icon: "staff" },
    { label: "Analytics", href: "#analytics", icon: "analytics" },
    { label: "Settings", href: "#", icon: "settings", disabled: true },
  ],
  staff: [
    { label: "Dashboard", href: "/staff/dashboard", icon: "dashboard" },
    { label: "Scanner", href: "/staff/scanner", icon: "scanner" },
  ],
  customer: [
    { label: "Dashboard", href: "/customer/dashboard", icon: "dashboard" },
    { label: "Scan Products", href: "/customer/scan", icon: "scan" },
    { label: "My Cart", href: "/customer/cart", icon: "cart" },
    { label: "My Orders", href: "/customer/dashboard#orders", icon: "orders" },
    { label: "Profile", href: "/customer/dashboard#profile", icon: "customers" },
    { label: "Settings", href: "/customer/dashboard#settings", icon: "settings" },
  ],
};

const roleLabels: Record<SidebarRole, string> = {
  admin: "Admin control",
  staff: "Staff workspace",
  customer: "Shopping",
};

function SidebarIconView({
  name,
  size = 20,
}: {
  name: SidebarIcon;
  size?: number;
}) {
  const paths: Record<SidebarIcon, ReactNode> = {
    overview: (
      <>
        <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
        <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
        <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
        <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
      </>
    ),
    products: (
      <>
        <path d="m12 3 8.5 4.5v9L12 21l-8.5-4.5v-9L12 3Z" />
        <path d="m3.8 7.7 8.2 4.5 8.2-4.5M12 12.2V21" />
      </>
    ),
    inventory: (
      <>
        <path d="M4 5.5h16v15H4z" />
        <path d="M8 5.5V3h8v2.5M8 11h8M8 15h5" />
      </>
    ),
    orders: (
      <>
        <path d="M6 3.5h12v17H6z" />
        <path d="M9 8h6M9 12h6M9 16h4" />
      </>
    ),
    customers: (
      <>
        <circle cx="9" cy="8" r="3" />
        <path d="M3.5 19c.7-3.4 2.5-5 5.5-5s4.8 1.6 5.5 5M16 5.5a3 3 0 0 1 0 5.8M16.5 14c2.2.5 3.5 2.2 4 5" />
      </>
    ),
    staff: (
      <>
        <circle cx="12" cy="8" r="3.5" />
        <path d="M5.5 20c.7-4.2 2.9-6.3 6.5-6.3s5.8 2.1 6.5 6.3" />
      </>
    ),
    analytics: (
      <>
        <path d="M4 19V5M4 19h16" />
        <path d="m7 16 3.5-4 3 2 4-6" />
      </>
    ),
    settings: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="M19 13.5v-3l-2-.7-.7-1.6.9-1.9-2.1-2.1-1.9.9-1.7-.7-.7-2h-3l-.7 2-1.6.7-1.9-.9-2.1 2.1.9 1.9-.7 1.6-2 .7v3l2 .7.7 1.6-.9 1.9 2.1 2.1 1.9-.9 1.6.7.7 2h3l.7-2 1.7-.7 1.9.9 2.1-2.1-.9-1.9.7-1.6 2-.7Z" />
      </>
    ),
    dashboard: (
      <>
        <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
        <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
        <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
        <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
      </>
    ),
    scan: (
      <>
        <path d="M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5M7 12h10" />
      </>
    ),
    cart: (
      <>
        <circle cx="9" cy="20" r="1" />
        <circle cx="18" cy="20" r="1" />
        <path d="M3 4h2l2.5 10h11l2-7H6" />
      </>
    ),
    scanner: (
      <>
        <path d="M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5" />
        <path d="M7 12h10" />
      </>
    ),
    logout: (
      <>
        <path d="M10 4H5v16h5M14 8l4 4-4 4M8 12h10" />
      </>
    ),
  };

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  );
}

export default function PocketMartSidebar({
  role,
  showLogout = true,
}: {
  role: SidebarRole;
  showLogout?: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);
  const [customerSessionState, setCustomerSessionState] = useState<
    "checking" | "active" | "inactive" | "unavailable"
  >("checking");
  const items = roleItems[role];

  useEffect(() => {
    if (role !== "customer") return;

    let active = true;
    const supabase = createClient();
    const loadCustomerSession = async () => {
      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        const missingSessionError =
          authError?.name === "AuthSessionMissingError" ||
          authError?.message === "Auth session missing!";
        if (missingSessionError || (!authError && !user)) {
          if (active) setCustomerSessionState("inactive");
          return;
        }

        if (authError || !user) {
          if (authError) {
            console.error(
              "Customer session identity could not be verified:",
              authError
            );
          }
          if (active) setCustomerSessionState("unavailable");
          return;
        }

        const { data, error } = await supabase
          .from("shopping_sessions")
          .select("id")
          .eq("customer_id", user.id)
          .eq("status", "active")
          .order("started_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (error) {
          console.error("Customer sidebar session status query failed:", error);
          if (active) setCustomerSessionState("unavailable");
          return;
        }

        if (active) setCustomerSessionState(data ? "active" : "inactive");
      } catch (error) {
        console.error("Customer sidebar session status could not be loaded:", error);
        if (active) setCustomerSessionState("unavailable");
      }
    };

    void loadCustomerSession();
    const interval = window.setInterval(() => void loadCustomerSession(), 30000);

    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [role]);

  const isActive = (href: string) =>
    href.startsWith("/") &&
    (pathname === href || (href !== "/admin/dashboard" && pathname.startsWith(`${href}/`)));

  const handleLogout = async () => {
    if (signingOut) return;
    setSigningOut(true);

    const supabase = createClient();
    const { error } = await supabase.auth.signOut();

    if (error) {
      console.error("Sign out failed:", error);
      window.alert("Could not sign out. Please try again.");
      setSigningOut(false);
      return;
    }

    router.replace(
      role === "admin"
        ? "/admin/login"
        : role === "staff"
          ? "/staff/login"
          : "/login",
    );
    router.refresh();
  };

  return (
    <>
      <aside
        aria-label={`${roleLabels[role]} navigation`}
        className="pm-role-sidebar fixed left-4 top-1/2 z-40 hidden -translate-y-1/2 flex-col lg:flex"
      >
        <Link
          href={
            role === "admin"
              ? "/admin/dashboard"
              : role === "staff"
                ? "/staff/dashboard"
                : "/customer/dashboard"
          }
          aria-label="PocketMart home"
          className="pm-role-logo"
        >
          P
        </Link>

        <span className="pm-role-divider" />

        <nav aria-label={`${roleLabels[role]} links`} className="pm-role-nav">
          {items.map((item) =>
            item.disabled ? (
              <button
                key={item.label}
                type="button"
                disabled
                aria-label={`${item.label}, unavailable`}
                title={`${item.label} is unavailable`}
                className="pm-role-link pm-role-link-disabled"
              >
                <SidebarIconView name={item.icon} />
              </button>
            ) : (
              <Link
                key={item.label}
                href={item.href}
                aria-label={item.label}
                title={item.label}
                aria-current={isActive(item.href) ? "page" : undefined}
                className={`pm-role-link ${
                  isActive(item.href) ? "pm-role-link-active" : ""
                }`}
              >
                <SidebarIconView name={item.icon} />
                <span className="pm-role-tooltip">{item.label}</span>
              </Link>
            ),
          )}
        </nav>

        {role === "customer" && (
          <>
            <span className="pm-role-divider" />
            <div
              className="pm-role-session-status"
              aria-label={`Shopping session ${
                customerSessionState === "active"
                  ? "active"
                  : customerSessionState === "inactive"
                    ? "not active"
                    : customerSessionState === "checking"
                      ? "checking"
                      : "unavailable"
              }`}
              title="Shopping session status"
            >
              <span
                className={`pm-role-session-dot is-${customerSessionState}`}
                aria-hidden="true"
              />
              <span>Session</span>
              <strong>
                {customerSessionState === "active"
                  ? "Active"
                  : customerSessionState === "inactive"
                    ? "None"
                    : customerSessionState === "checking"
                      ? "Checking"
                      : "Unavailable"}
              </strong>
            </div>
          </>
        )}

        {showLogout && (
          <>
            <span className="pm-role-divider" />
            <button
              type="button"
              onClick={() => void handleLogout()}
              disabled={signingOut}
              aria-label="Log out"
              title="Log out"
              className="pm-role-link"
            >
              <SidebarIconView name="logout" />
            </button>
          </>
        )}
      </aside>

      <nav
        aria-label={`${roleLabels[role]} mobile navigation`}
        className="pm-role-mobile-nav lg:hidden"
      >
        {items
          .filter((item) => !item.disabled)
          .map((item) => (
            <Link
              key={item.label}
              href={item.href}
              aria-current={isActive(item.href) ? "page" : undefined}
              className={`pm-role-mobile-link ${
                isActive(item.href) ? "pm-role-mobile-active" : ""
              }`}
            >
              <SidebarIconView name={item.icon} size={18} />
              <span>{item.label}</span>
            </Link>
          ))}
      </nav>
    </>
  );
}
