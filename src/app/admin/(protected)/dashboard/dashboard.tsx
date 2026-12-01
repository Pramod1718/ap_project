"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode, RefObject } from "react";

export type OrderItem = {
  id: string;
  bill_number: number;
  customer_id: string;
  customer_name: string;
  total_amount: number;
  status: string;
  created_at: string;
};

export type InventoryItem = {
  product_id: string;
  product_name: string;
  stock_quantity: number;
  updated_at: string | null;
};

export type ActivityItem = {
  id: string;
  staff_name: string;
  label: string;
  at: string;
};

export type ActivityDay = {
  date: string;
  label: string;
  sessions: number;
};

export type ProductRequestItem = {
  product_id: string;
  product_name: string;
  image_url: string | null;
  request_count: number;
};

export type CounterItem = {
  name: string;
  pending: number;
  accepted: number;
  collected: number;
};

export type DashboardData = {
  adminName: string;
  adminEmail: string;
  currentDate: string;
  totalOrders: number | null;
  totalCustomers: number | null;
  totalStaff: number | null;
  totalProducts: number | null;
  activeSessions: number | null;
  pendingCollections: number | null;
  acceptedTasks: number | null;
  completedTasks: number | null;
  cancelledTasks: number | null;
  activitySeries: ActivityDay[];
  topProducts: ProductRequestItem[];
  counters: CounterItem[];
  orders: OrderItem[];
  inventory: InventoryItem[];
  activities: ActivityItem[];
  errors: Record<string, string | null>;
};

type IconName =
  | "overview"
  | "products"
  | "inventory"
  | "orders"
  | "customers"
  | "staff"
  | "analytics"
  | "settings"
  | "bell"
  | "arrow"
  | "bag"
  | "clock"
  | "check"
  | "activity"
  | "logout"
  | "calendar"
  | "spark"
  | "menu"
  | "close";

function Icon({
  name,
  size = 20,
  className,
}: {
  name: IconName;
  size?: number;
  className?: string;
}) {
  const paths: Record<IconName, ReactNode> = {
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
        <path d="M8 5.5V3h8v2.5M8 10h8M8 14h5" />
      </>
    ),
    orders: (
      <>
        <path d="M5 4h14v17H5z" />
        <path d="M8 8h8M8 12h8M8 16h5" />
      </>
    ),
    customers: (
      <>
        <path d="M16 20v-1.5a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4V20" />
        <circle cx="9.5" cy="7" r="3.5" />
        <path d="M17 11a3.5 3.5 0 0 0 0-7M17 14.5a4 4 0 0 1 4 4V20" />
      </>
    ),
    staff: (
      <>
        <circle cx="9" cy="8" r="3.5" />
        <path d="M2.5 20v-1.5a6.5 6.5 0 0 1 13 0V20zM16 5.2a3.5 3.5 0 0 1 0 5.6M18 14a5 5 0 0 1 3.5 4.8V20" />
      </>
    ),
    analytics: (
      <>
        <path d="M3 20.5h18" />
        <path d="M6 17v-5M12 17V5M18 17v-8" />
        <path d="m5 8 6-4 6 3 3-3" />
      </>
    ),
    settings: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.8 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.8-1l-1.7.7-1.4-2.4 1.4-1.1a7 7 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.8-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.8 1l1.7-.7 1.4 2.4-1.4 1.1a7 7 0 0 1 0 2Z" />
      </>
    ),
    bell: (
      <>
        <path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
        <path d="M10 21h4" />
      </>
    ),
    arrow: (
      <>
        <path d="M7 17 17 7M7 7h10v10" />
      </>
    ),
    bag: (
      <>
        <path d="M5 8h14l1 13H4L5 8Z" />
        <path d="M9 8V6a3 3 0 0 1 6 0v2" />
      </>
    ),
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
    activity: (
      <>
        <path d="M3 12h4l3-8 4 16 3-8h4" />
      </>
    ),
    logout: (
      <>
        <path d="M10 17l5-5-5-5M15 12H3" />
        <path d="M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7" />
      </>
    ),
    calendar: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M16 3v4M8 3v4M3 10h18" />
      </>
    ),
    spark: (
      <>
        <path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z" />
        <path d="m19 15 .9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15Z" />
      </>
    ),
    menu: <path d="M4 6h16M4 12h16M4 18h16" />,
    close: <path d="m6 6 12 12M18 6 6 18" />,
  };

  return (
    <svg
      aria-hidden="true"
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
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

function number(value: number | null | undefined) {
  return value === null || value === undefined
    ? "—"
    : value.toLocaleString("en-IN");
}

function money(value: number) {
  return `₹${value.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function dateLabel(value: string) {
  return new Date(value).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function relativeTime(value: string) {
  const minutes = Math.max(
    0,
    Math.floor((Date.now() - new Date(value).getTime()) / 60000),
  );

  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;

  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

function Panel({
  title,
  subtitle,
  children,
  action,
  id,
  className = "",
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  action?: ReactNode;
  id?: string;
  className?: string;
}) {
  return (
    <section
      id={id}
      className={`pm-raised min-w-0 rounded-[26px] p-5 sm:p-6 ${className}`}
    >
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-bold tracking-[-0.02em] text-[#173B2F] sm:text-base">
            {title}
          </h2>
          {subtitle && (
            <p className="mt-1 text-xs leading-relaxed text-[#6F756B]">
              {subtitle}
            </p>
          )}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function MetricCard({
  label,
  value,
  note,
  icon,
  id,
  accent,
}: {
  label: string;
  value: number | null;
  note: string;
  icon: IconName;
  id?: string;
  accent: "green" | "gold";
}) {
  return (
    <article
      id={id}
      className="pm-raised group flex min-h-[138px] min-w-0 flex-col rounded-[22px] p-4 transition duration-200 hover:-translate-y-1 hover:shadow-[inset_0_1px_0_rgba(255,255,255,.92),0_18px_34px_rgba(50,53,35,.17),0_3px_8px_rgba(50,53,35,.09)] sm:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[11px] font-semibold uppercase tracking-[0.12em] text-[#73766E]">
            {label}
          </p>
          <p data-numeric className="mt-3 text-[26px] font-bold leading-none tracking-[-0.05em] text-[#173B2F] sm:text-[30px]">
            {number(value)}
          </p>
        </div>
        <span
          className={`pm-icon-well flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] ${
            accent === "gold"
              ? "text-[#8D7137]"
              : "text-[#355E3B]"
          }`}
        >
          <Icon name={icon} size={19} />
        </span>
      </div>
      <p className="mt-auto pt-3 text-[11px] leading-relaxed text-[#73766E]">
        {note}
      </p>
    </article>
  );
}

function ActivityChart({ data }: { data: ActivityDay[] }) {
  const [period, setPeriod] = useState<7 | 30>(7);
  const visible = data.slice(-period);
  const maximum = Math.max(1, ...visible.map((item) => item.sessions));

  return (
    <Panel
      id="analytics"
      title="Shopping activity"
      subtitle="Shopping sessions started each day"
      action={
        <div className="pm-recessed flex rounded-xl p-1">
          {([7, 30] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setPeriod(value)}
              className={`rounded-[9px] px-3 py-1.5 text-[11px] font-bold transition ${
                period === value
                  ? "bg-[#355E3B] text-[#F7F5EE] shadow-[inset_0_1px_0_rgba(255,255,255,.24),0_3px_7px_rgba(23,59,47,.24)]"
                  : "text-[#73766E] hover:text-[#173B2F]"
              }`}
            >
              {value} days
            </button>
          ))}
        </div>
      }
    >
      {visible.length === 0 ? (
        <p className="pm-recessed rounded-2xl py-12 text-center text-sm text-[#73766E]">
          No shopping activity data available yet.
        </p>
      ) : (
        <div className="pm-recessed overflow-x-auto overscroll-x-contain rounded-[20px] px-3 pb-3 pt-4 sm:px-5">
          <div
            className="flex h-40 min-w-0 items-end gap-1.5 sm:h-48 sm:gap-2"
            style={{ minWidth: period === 30 ? "560px" : undefined }}
          >
            {visible.map((item) => {
              const height = Math.max(
                item.sessions > 0 ? 5 : 2,
                (item.sessions / maximum) * 100,
              );

              return (
                <div
                  key={item.date}
                  className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2"
                  title={`${item.label}: ${item.sessions} sessions`}
                >
                  <span className="text-[9px] font-bold tabular-nums text-[#73766E]">
                    {item.sessions || ""}
                  </span>
                  <div className="flex h-full w-full items-end rounded-t-md">
                    <div
                      className="w-full rounded-t-[7px] border-t border-white/70 bg-gradient-to-b from-[#A68A45] via-[#789074] to-[#355E3B] shadow-[inset_1px_0_0_rgba(255,255,255,.28),2px_0_5px_rgba(23,59,47,.12)] transition-all duration-500"
                      style={{ height: `${height}%` }}
                    />
                  </div>
                  <span className="text-[9px] font-medium text-[#73766E] sm:text-[10px]">
                    {period === 7 ? item.label : item.date.slice(8)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </Panel>
  );
}

function TaskStatusChart({ data }: { data: DashboardData }) {
  const values = [
    { label: "Pending", value: data.pendingCollections, color: "#A68A45" },
    { label: "Accepted", value: data.acceptedTasks, color: "#355E3B" },
    { label: "Collected", value: data.completedTasks, color: "#173B2F" },
    { label: "Cancelled", value: data.cancelledTasks, color: "#B6A58A" },
  ];

  const allAvailable = values.every((item) => item.value !== null);
  const total = values.reduce((sum, item) => sum + (item.value ?? 0), 0);

  let current = 0;
  const gradient = values
    .map((item) => {
      const amount = total > 0 ? ((item.value ?? 0) / total) * 100 : 0;
      const start = current;
      current += amount;
      return `${item.color} ${start}% ${current}%`;
    })
    .join(", ");

  return (
    <Panel
      title="Order status"
      subtitle="Current staff collection task distribution"
    >
      {!allAvailable ? (
        <p className="pm-recessed rounded-2xl py-12 text-center text-sm text-[#73766E]">
          Task status information is unavailable.
        </p>
      ) : (
        <div className="flex flex-col items-center gap-6 sm:flex-row sm:justify-around">
          <div
            className="pm-donut relative flex h-40 w-40 shrink-0 items-center justify-center rounded-full"
            style={{
              background:
                total > 0 ? `conic-gradient(${gradient})` : "#DCD3C0",
            }}
          >
            <div className="pm-donut-center flex h-[112px] w-[112px] flex-col items-center justify-center rounded-full">
              <span className="text-2xl font-bold tracking-tight text-[#173B2F]">
                {number(total)}
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[#73766E]">
                Total tasks
              </span>
            </div>
          </div>

          <div className="w-full space-y-3">
            {values.map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between gap-3 text-xs"
              >
                <span className="flex items-center gap-2 font-medium text-[#73766E]">
                  <span
                    className="h-2.5 w-2.5 rounded-full shadow-[inset_0_1px_1px_rgba(255,255,255,.7),0_1px_2px_rgba(0,0,0,.18)]"
                    style={{ backgroundColor: item.color }}
                  />
                  {item.label}
                </span>
                <span className="font-bold tabular-nums text-[#173B2F]">
                  {number(item.value)}
                  {total > 0 &&
                    ` (${Math.round(((item.value ?? 0) / total) * 100)}%)`}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </Panel>
  );
}

const navigation: {
  label: string;
  href: string;
  icon: IconName;
  disabled?: boolean;
}[] = [
  { label: "Overview", href: "#overview", icon: "overview" },
  { label: "Products", href: "/admin/products", icon: "products" },
  { label: "Inventory", href: "#inventory", icon: "inventory" },
  { label: "Orders", href: "#orders", icon: "orders" },
  { label: "Customers", href: "#customers", icon: "customers" },
  { label: "Staff", href: "#staff", icon: "staff" },
  { label: "Analytics", href: "#analytics", icon: "analytics" },
  {
    label: "Settings",
    href: "#",
    icon: "settings",
    disabled: true,
  },
];

function Sidebar({
  activeItem,
  drawerOpen,
  onClose,
  onNavigate,
  menuButtonRef,
  closeButtonRef,
  drawerRef,
}: {
  activeItem: string;
  drawerOpen: boolean;
  onClose: () => void;
  onNavigate: (label: string) => void;
  menuButtonRef: RefObject<HTMLButtonElement | null>;
  closeButtonRef: RefObject<HTMLButtonElement | null>;
  drawerRef: RefObject<HTMLElement | null>;
}) {
  useEffect(() => {
    if (!drawerOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const menuButton = menuButtonRef.current;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key !== "Tab") return;
      const focusable = drawerRef.current?.querySelectorAll<HTMLElement>(
        'a[href], button:not(:disabled)',
      );
      if (!focusable?.length) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    closeButtonRef.current?.focus();
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      menuButton?.focus({ preventScroll: true });
    };
  }, [closeButtonRef, drawerOpen, drawerRef, menuButtonRef, onClose]);

  return (
    <>
      <aside
        aria-label="Admin navigation"
        className="pm-floating-rail fixed left-5 top-1/2 z-30 hidden -translate-y-1/2 flex-col items-center gap-2 rounded-[26px] p-2.5 lg:flex"
      >
        <Link
          href="/admin/dashboard"
          title="PocketMart overview"
          aria-label="PocketMart overview"
          className="pm-logo-mark mb-2 flex h-11 w-11 items-center justify-center rounded-[16px] text-lg font-black text-[#F7F5EE]"
        >
          P
        </Link>
        <span className="mb-1 h-px w-8 bg-white/25" />
        {navigation.map((item) => {
          const classes = `group relative flex h-11 w-11 items-center justify-center rounded-[15px] transition duration-200 ${
            activeItem === item.label
              ? "pm-nav-active text-[#173B2F]"
              : item.disabled
                ? "cursor-not-allowed text-white/40"
                : "text-white/75 hover:bg-white/15 hover:text-white"
          }`;

          return item.disabled ? (
            <button
              key={item.label}
              type="button"
              disabled
              title="Admin settings are not available yet"
              aria-label={item.label}
              className={classes}
            >
              <Icon name={item.icon} size={19} />
            </button>
          ) : (
            <Link
              key={item.label}
              href={item.href}
              title={item.label}
              aria-label={item.label}
              aria-current={activeItem === item.label ? "page" : undefined}
              onClick={() => onNavigate(item.label)}
              className={classes}
            >
              <Icon name={item.icon} size={19} />
              <span className="pointer-events-none absolute left-[calc(100%+14px)] top-1/2 -translate-y-1/2 whitespace-nowrap rounded-lg bg-[#173B2F] px-3 py-2 text-[11px] font-semibold text-white opacity-0 shadow-xl transition group-hover:opacity-100">
                {item.label}
              </span>
            </Link>
          );
        })}
        <span className="my-1 h-px w-8 bg-white/25" />
        <Link
          href="/admin/login"
          title="Log out"
          aria-label="Log out"
          className="flex h-11 w-11 items-center justify-center rounded-[15px] text-white/70 transition hover:bg-white/15 hover:text-white"
        >
          <Icon name="logout" size={18} />
        </Link>
      </aside>

      <nav
        aria-label="Quick navigation"
        className="pm-bottom-nav fixed bottom-6 left-1/2 z-30 hidden max-w-[calc(100vw-24px)] -translate-x-1/2 items-center gap-1 overflow-x-auto rounded-[22px] p-2 lg:flex"
      >
        {navigation.slice(0, 7).map((item) => (
          <Link
            key={item.label}
            href={item.href}
            aria-current={activeItem === item.label ? "page" : undefined}
            onClick={() => onNavigate(item.label)}
            className={`flex shrink-0 items-center gap-2 rounded-[15px] px-3 py-2.5 text-[10px] font-semibold transition sm:px-4 sm:text-[11px] ${
              activeItem === item.label
                ? "pm-bottom-active text-[#173B2F]"
                : "text-white/75 hover:bg-white/10 hover:text-white"
            }`}
          >
            <Icon name={item.icon} size={16} />
            <span className="hidden sm:inline">{item.label}</span>
          </Link>
        ))}
      </nav>

      <div
        className={`pm-mobile-overlay fixed inset-0 z-40 transition-opacity duration-200 lg:hidden ${
          drawerOpen
            ? "visible opacity-100"
            : "pointer-events-none invisible opacity-0"
        }`}
        aria-hidden={!drawerOpen}
      >
        <button
          type="button"
          tabIndex={drawerOpen ? 0 : -1}
          aria-label="Close navigation menu"
          onClick={onClose}
          className="absolute inset-0 h-full w-full cursor-default"
        />
        <aside
          ref={drawerRef}
          id="mobile-admin-drawer"
          role="dialog"
          aria-label="PocketMart dashboard navigation"
          aria-modal={drawerOpen ? "true" : undefined}
          aria-hidden={!drawerOpen}
          inert={!drawerOpen}
          className={`pm-mobile-drawer absolute inset-y-0 left-0 flex w-[min(86vw,350px)] max-w-full flex-col overflow-y-auto rounded-r-[28px] px-4 pb-5 pt-4 transition-transform duration-300 ease-out motion-reduce:transition-none ${
            drawerOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <div className="flex items-center justify-between gap-3 border-b border-white/15 pb-4">
            <div className="flex min-w-0 items-center gap-3">
              <span className="pm-logo-mark flex h-11 w-11 shrink-0 items-center justify-center rounded-[15px] text-lg font-black text-[#F7F5EE]">
                P
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-bold text-white">
                  PocketMart
                </span>
                <span className="mt-0.5 block text-[9px] font-semibold tracking-[0.17em] text-[#E8DAB6]">
                  ADMIN CONTROL
                </span>
              </span>
            </div>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label="Close navigation menu"
              className="pm-drawer-control flex h-11 w-11 shrink-0 items-center justify-center rounded-[15px] text-white transition active:scale-95"
            >
              <Icon name="close" size={21} />
            </button>
          </div>

          <p className="px-2 pb-2 pt-5 text-[10px] font-bold uppercase tracking-[0.18em] text-white/45">
            Store management
          </p>
          <nav aria-label="Mobile admin navigation" className="space-y-1">
            {navigation.map((item) =>
              item.disabled ? (
                <button
                  key={item.label}
                  type="button"
                  disabled
                  title="Admin settings are not available yet"
                  className="flex min-h-12 w-full items-center gap-3 rounded-[15px] px-3 text-left text-sm font-medium text-white/40"
                >
                  <Icon name={item.icon} size={19} />
                  <span className="flex-1">{item.label}</span>
                  <span className="text-[9px] font-semibold uppercase tracking-wide">
                    Unavailable
                  </span>
                </button>
              ) : (
                <Link
                  key={item.label}
                  href={item.href}
                  aria-current={activeItem === item.label ? "page" : undefined}
                  onClick={() => onNavigate(item.label)}
                  className={`flex min-h-12 items-center gap-3 rounded-[15px] px-3 text-sm font-semibold transition active:scale-[0.99] ${
                    activeItem === item.label
                      ? "pm-drawer-active text-[#173B2F]"
                      : "text-white/80 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon name={item.icon} size={19} />
                  {item.label}
                </Link>
              ),
            )}
          </nav>

          <div className="mt-auto border-t border-white/15 pt-4">
            <Link
              href="/admin/login"
              onClick={() => onNavigate("Logout")}
              className="flex min-h-12 items-center gap-3 rounded-[15px] px-3 text-sm font-semibold text-white/80 transition hover:bg-white/10 hover:text-white active:scale-[0.99]"
            >
              <Icon name="logout" size={19} />
              Log out
            </Link>
            <p className="px-3 pt-2 text-[9px] font-medium tracking-wide text-white/40">
              Scan. Select. Collect.
            </p>
          </div>
        </aside>
      </div>
    </>
  );
}

function WelcomeBar({
  data,
  onOpenNavigation,
  menuButtonRef,
  drawerOpen,
}: {
  data: DashboardData;
  onOpenNavigation: () => void;
  menuButtonRef: RefObject<HTMLButtonElement | null>;
  drawerOpen: boolean;
}) {
  return (
    <header className="pm-welcome-bar relative z-10 flex min-h-[68px] flex-wrap items-center justify-between gap-x-2 gap-y-2 rounded-[20px] px-3 py-2.5 sm:min-h-[76px] sm:gap-4 sm:rounded-[22px] sm:px-6 sm:py-3">
      <Link
        href="/admin/dashboard"
        className="flex min-w-0 items-center gap-2 sm:gap-3"
        aria-label="PocketMart Admin overview"
      >
        <span className="pm-logo-mark flex h-9 w-9 shrink-0 items-center justify-center rounded-[13px] text-base font-black text-[#F7F5EE] sm:h-10 sm:w-10 sm:rounded-[14px]">
          P
        </span>
        <span className="min-w-0">
          <span className="block truncate text-xs font-bold tracking-wide text-[#F7F5EE] sm:text-sm">
            PocketMart
          </span>
          <span className="mt-0.5 hidden text-[9px] font-semibold tracking-[0.16em] text-[#E8DAB6] sm:block">
            ADMIN CONTROL
          </span>
        </span>
      </Link>

      <div className="order-3 flex w-full items-center gap-2 sm:order-none sm:w-auto sm:flex-1 sm:justify-center">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#A68A45] text-[#173B2F] shadow-[inset_0_1px_0_rgba(255,255,255,.45),0_2px_5px_rgba(0,0,0,.2)]">
          <Icon name="spark" size={15} />
        </span>
        <p className="truncate text-[11px] font-medium text-[#F7F5EE]/90 sm:text-xs">
          Welcome back, {data.adminName || "Administrator"}
        </p>
      </div>

      <div className="order-2 ml-auto flex shrink-0 items-center gap-1.5 sm:order-none sm:gap-3">
        <Link
          href="#pending-tasks"
          className="pm-alert-pill relative flex h-10 w-10 items-center justify-center rounded-full text-[#F7F5EE] transition hover:-translate-y-0.5 active:scale-95 sm:w-auto sm:gap-2 sm:px-3"
          aria-label={`${number(data.pendingCollections)} pending collection requests`}
          title="Pending collection requests"
        >
          <Icon name="bell" size={17} />
          <span className="hidden text-[11px] font-semibold sm:inline">
            Tasks
          </span>
          <span className="pm-alert-count absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-black text-[#173B2F] sm:static">
            {number(data.pendingCollections)}
          </span>
        </Link>
        <div className="flex items-center gap-2 sm:border-l sm:border-white/20 sm:pl-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E8DAB6]/70 bg-gradient-to-br from-[#D8C99F] to-[#A68A45] text-sm font-bold text-[#173B2F] shadow-[inset_0_1px_0_rgba(255,255,255,.7),0_2px_5px_rgba(0,0,0,.22)]">
            {(data.adminName || "A").charAt(0).toUpperCase()}
          </span>
          <span className="hidden max-w-[150px] lg:block">
            <span className="block truncate text-[11px] font-bold text-white">
              {data.adminName || "Administrator"}
            </span>
            <span className="block max-w-[150px] truncate text-[9px] text-white/60">
              {data.adminEmail || "Admin account"}
            </span>
          </span>
        </div>
        <button
          ref={menuButtonRef}
          type="button"
          onClick={onOpenNavigation}
          aria-label="Open dashboard navigation"
          aria-controls="mobile-admin-drawer"
          aria-expanded={drawerOpen}
          className="pm-drawer-control flex h-10 w-10 items-center justify-center rounded-[14px] text-white transition active:scale-95 lg:hidden"
        >
          <Icon name="menu" size={20} />
        </button>
      </div>
    </header>
  );
}

export default function AdminDashboard({ data }: { data: DashboardData }) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeNav, setActiveNav] = useState("Overview");
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLElement>(null);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);
  const handleNavigation = useCallback((label: string) => {
    setActiveNav(label);
    setDrawerOpen(false);
  }, []);

  const hasErrors = useMemo(
    () => Object.values(data.errors).some(Boolean),
    [data.errors],
  );

  const metrics = [
    {
      id: undefined,
      label: "Total products",
      value: data.totalProducts,
      note: "Products in your catalogue",
      icon: "products" as const,
      accent: "green" as const,
    },
    {
      id: undefined,
      label: "Total orders",
      value: data.totalOrders,
      note: "Bills created in PocketMart",
      icon: "orders" as const,
      accent: "gold" as const,
    },
    {
      id: "customers",
      label: "Total customers",
      value: data.totalCustomers,
      note: "Registered customer accounts",
      icon: "customers" as const,
      accent: "green" as const,
    },
    {
      id: "staff",
      label: "Total staff",
      value: data.totalStaff,
      note: "Registered staff accounts",
      icon: "staff" as const,
      accent: "gold" as const,
    },
    {
      label: "Pending requests",
      value: data.pendingCollections,
      note: "Waiting for staff acceptance",
      icon: "clock" as const,
      accent: "gold" as const,
    },
  ];

  const quickStats = [
    {
      label: "Active sessions",
      value: data.activeSessions,
      icon: "activity" as const,
    },
    {
      label: "Pending requests",
      value: data.pendingCollections,
      icon: "clock" as const,
    },
    {
      label: "Accepted tasks",
      value: data.acceptedTasks,
      icon: "check" as const,
    },
  ];

  return (
    <div className="pm-dashboard min-h-screen overflow-x-hidden px-3 pb-8 pt-3 text-[#26372D] sm:px-6 sm:pt-6 lg:pb-28 lg:pl-[112px] lg:pr-8">
      <Sidebar
        activeItem={activeNav}
        drawerOpen={drawerOpen}
        onClose={closeDrawer}
        onNavigate={handleNavigation}
        menuButtonRef={menuButtonRef}
        closeButtonRef={closeButtonRef}
        drawerRef={drawerRef}
      />

      <main
        id="overview"
        className="relative mx-auto w-full max-w-[1520px] space-y-4 scroll-mt-4 sm:space-y-6"
      >
        <WelcomeBar
          data={data}
          onOpenNavigation={() => setDrawerOpen(true)}
          menuButtonRef={menuButtonRef}
          drawerOpen={drawerOpen}
        />

        <div className="pm-dashboard-board space-y-5 rounded-[30px] p-3 sm:space-y-6 sm:p-5 lg:p-6">
          {hasErrors && (
            <div className="rounded-2xl border border-[#A68A45]/50 bg-[#F0E7D1] px-4 py-3 text-xs font-medium text-[#725C2D] shadow-[inset_0_1px_0_rgba(255,255,255,.8),0_3px_8px_rgba(50,53,35,.08)]">
              Some dashboard information could not be loaded. Check the Supabase
              query errors in your server logs.
            </div>
          )}

        <section className="grid gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(270px,.8fr)]">
          <div className="pm-feature-panel relative flex min-h-[260px] flex-col justify-between overflow-hidden rounded-[28px] p-5 sm:min-h-[282px] sm:p-7">
            <div className="pointer-events-none absolute -right-10 -top-20 h-64 w-64 rounded-full border border-white/10 bg-[radial-gradient(circle,rgba(214,199,155,.16),transparent_68%)]" />
            <div className="pointer-events-none absolute -bottom-28 right-[22%] h-64 w-64 rounded-full border border-white/[0.08]" />
            <div className="relative flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[#D8C99F]">
                  <Icon name="spark" size={14} />
                  PocketMart operations
                </p>
                <h1 className="mt-3 text-[23px] font-bold leading-tight tracking-[-0.04em] text-[#F7F5EE] sm:text-[30px]">
                  Store overview
                </h1>
                <p className="mt-2 max-w-md text-xs leading-relaxed text-[#F7F5EE]/70 sm:text-sm">
                  Your live store activity and collection operations, all in
                  one place.
                </p>
              </div>
              <span className="pm-date-chip flex min-w-0 max-w-full items-center gap-2 rounded-full px-3 py-2 text-[10px] font-semibold text-[#F7F5EE] sm:text-[11px]">
                <Icon name="calendar" size={14} className="shrink-0" />
                <span className="truncate">{data.currentDate}</span>
              </span>
            </div>

            <div className="relative mt-8 flex flex-wrap items-end justify-between gap-6">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#D8C99F]/80">
                  Total orders
                </p>
                <p className="mt-2 text-[42px] font-bold leading-none tracking-[-0.06em] text-[#F7F5EE] sm:text-[52px]">
                  {number(data.totalOrders)}
                </p>
                <Link
                  href="/admin/products"
                  className="pm-feature-button mt-5 inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-[11px] font-bold text-[#173B2F] transition hover:-translate-y-0.5"
                >
                  Manage products
                  <Icon name="arrow" size={14} />
                </Link>
              </div>

              <div className="hidden h-[82px] min-w-[180px] flex-1 items-end justify-end gap-2 sm:flex">
                {data.activitySeries.slice(-10).map((day) => {
                  const peak = Math.max(
                    1,
                    ...data.activitySeries.map((item) => item.sessions),
                  );
                  const height = Math.max(8, (day.sessions / peak) * 100);

                  return (
                    <div
                      key={day.date}
                      title={`${day.label}: ${day.sessions} sessions`}
                      className="flex h-full max-w-7 flex-1 items-end"
                    >
                      <span
                        className="w-full rounded-t-md border-t border-white/50 bg-gradient-to-b from-[#D8C99F] to-[#A68A45] shadow-[inset_1px_0_0_rgba(255,255,255,.25),2px_0_5px_rgba(0,0,0,.16)]"
                        style={{ height: `${height}%` }}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <section className="pm-raised flex flex-col rounded-[28px] p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#8D7137]">
                  Live status
                </p>
                <h2 className="mt-2 text-lg font-bold tracking-tight text-[#173B2F]">
                  Today
                </h2>
              </div>
              <span className="pm-icon-well flex h-10 w-10 items-center justify-center rounded-[14px] text-[#8D7137]">
                <Icon name="calendar" size={18} />
              </span>
            </div>
            <p className="mt-1 text-[11px] text-[#73766E]">{data.currentDate}</p>
            <div className="mt-4 flex-1 space-y-2.5">
              {quickStats.map((item) => (
                <div
                  key={item.label}
                  className="pm-recessed flex items-center gap-3 rounded-[15px] px-3 py-2.5"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-[11px] bg-white/80 text-[#355E3B] shadow-[inset_0_1px_0_white,0_1px_3px_rgba(36,39,29,.1)]">
                    <Icon name={item.icon} size={16} />
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[11px] font-medium text-[#6F756B]">
                    {item.label}
                  </span>
                  <span className="text-sm font-bold tabular-nums text-[#173B2F]">
                    {number(item.value)}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </section>

        <section aria-label="Store statistics">
          <div className="mb-3 flex items-end justify-between gap-3 px-1">
            <div>
              <h2 className="text-sm font-bold text-[#173B2F] sm:text-base">
                Main statistics
              </h2>
              <p className="mt-1 text-[11px] text-[#73766E]">
                Live totals from your PocketMart database
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
            {metrics.map((metric) => (
              <MetricCard key={metric.label} {...metric} />
            ))}
          </div>
        </section>

        <section className="grid gap-5 xl:grid-cols-2">
          <ActivityChart data={data.activitySeries} />
          <TaskStatusChart data={data} />
        </section>

        <section className="grid gap-5 xl:grid-cols-2">
          <Panel
            title="Most requested products"
            subtitle="Based on staff collection task records"
            action={
              <Link
                href="/admin/products"
                className="pm-tactile-link inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-[10px] font-bold text-[#355E3B] transition hover:text-[#173B2F]"
              >
                Manage products
                <Icon name="arrow" size={12} />
              </Link>
            }
          >
            {data.topProducts.length === 0 ? (
              <p className="pm-recessed rounded-2xl py-8 text-center text-xs text-[#73766E]">
                No product request records available yet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {data.topProducts.map((product, index) => (
                  <div
                    key={product.product_id}
                    className="pm-recessed flex items-center gap-3 rounded-[16px] p-2.5"
                  >
                    <span className="w-5 text-center text-[10px] font-black text-[#8D7137]">
                      {index + 1}
                    </span>
                    {product.image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={product.image_url}
                        alt={product.product_name}
                        className="h-10 w-10 rounded-[12px] border border-white/80 bg-white/75 object-contain p-1 shadow-[inset_0_1px_2px_rgba(36,39,29,.1)]"
                      />
                    ) : (
                      <span className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[#E8E2D3] text-[#355E3B] shadow-[inset_0_1px_0_white,0_1px_3px_rgba(36,39,29,.1)]">
                        <Icon name="products" size={17} />
                      </span>
                    )}
                    <p className="min-w-0 flex-1 truncate text-xs font-semibold text-[#344238]">
                      {product.product_name}
                    </p>
                    <span className="rounded-full border border-[#A68A45]/20 bg-[#EDE4D0] px-2.5 py-1 text-[9px] font-bold text-[#725C2D]">
                      {number(product.request_count)} requests
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Panel>

          <Panel
            title="Collection counters"
            subtitle="Task workload grouped by assigned counter"
          >
            <div className="grid gap-3 sm:grid-cols-3">
              {data.counters.map((counter) => (
                <div
                  key={counter.name}
                  className="pm-recessed rounded-[18px] p-3"
                >
                  <h3 className="mb-3 text-[11px] font-bold text-[#173B2F]">
                    {counter.name}
                  </h3>
                  <div className="grid grid-cols-3 gap-1.5">
                    <div className="rounded-[10px] border border-white/70 bg-[#EEE4CE] px-1 py-2 text-center shadow-[inset_0_1px_0_rgba(255,255,255,.8),0_1px_2px_rgba(36,39,29,.06)]">
                      <p className="text-sm font-bold text-[#8D7137]">
                        {number(counter.pending)}
                      </p>
                      <p className="text-[8px] font-medium text-[#73766E]">
                        Pending
                      </p>
                    </div>
                    <div className="rounded-[10px] border border-white/70 bg-[#DDE6D9] px-1 py-2 text-center shadow-[inset_0_1px_0_rgba(255,255,255,.8),0_1px_2px_rgba(36,39,29,.06)]">
                      <p className="text-sm font-bold text-[#355E3B]">
                        {number(counter.accepted)}
                      </p>
                      <p className="text-[8px] font-medium text-[#73766E]">
                        Accepted
                      </p>
                    </div>
                    <div className="rounded-[10px] border border-white/70 bg-[#E3E9DF] px-1 py-2 text-center shadow-[inset_0_1px_0_rgba(255,255,255,.8),0_1px_2px_rgba(36,39,29,.06)]">
                      <p className="text-sm font-bold text-[#173B2F]">
                        {number(counter.collected)}
                      </p>
                      <p className="text-[8px] font-medium text-[#73766E]">
                        Collected
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        </section>

        <section className="grid gap-5 xl:grid-cols-2">
          <Panel
            id="orders"
            title="Recent orders"
            subtitle="Latest bills generated in PocketMart"
          >
            {data.orders.length === 0 ? (
              <p className="pm-recessed rounded-2xl py-8 text-center text-xs text-[#73766E]">
                No bills found.
              </p>
            ) : (
              <>
                <div className="space-y-2.5 md:hidden">
                  {data.orders.map((order) => (
                    <article
                      key={order.id}
                      className="pm-recessed rounded-[16px] p-3.5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <p data-numeric className="text-xs font-bold text-[#173B2F]">
                          Bill #{order.bill_number}
                        </p>
                        <time
                          className="shrink-0 text-[9px] font-medium text-[#73766E]"
                          dateTime={order.created_at}
                        >
                          {dateLabel(order.created_at)}
                        </time>
                      </div>
                      <div className="mt-2 flex items-center justify-between gap-3">
                        <p className="min-w-0 truncate text-[11px] text-[#5D665D]">
                          {order.customer_name}
                        </p>
                        <p data-numeric className="shrink-0 text-xs font-bold text-[#344238]">
                          {money(order.total_amount)}
                        </p>
                      </div>
                      <span className="mt-2 inline-flex rounded-full border border-[#A68A45]/25 bg-[#EEE4CE] px-2.5 py-1 text-[9px] font-bold capitalize text-[#725C2D]">
                        {order.status}
                      </span>
                    </article>
                  ))}
                </div>

                <div className="pm-recessed hidden overflow-x-auto rounded-[18px] p-2 md:block">
                  <table className="w-full min-w-[460px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#B6A58A]/35 text-[9px] uppercase tracking-[0.12em] text-[#73766E]">
                      <th className="px-2 pb-3 pt-2 font-bold">Bill</th>
                      <th className="px-2 pb-3 pt-2 font-bold">Customer</th>
                      <th className="px-2 pb-3 pt-2 font-bold">Amount</th>
                      <th className="px-2 pb-3 pt-2 font-bold">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.orders.map((order) => (
                      <tr
                        key={order.id}
                        className="border-b border-white/50 last:border-0"
                      >
                        <td data-numeric className="px-2 py-3 font-bold text-[#173B2F]">
                          #{order.bill_number}
                        </td>
                        <td className="px-2 py-3 text-[#5D665D]">
                          {order.customer_name}
                        </td>
                        <td data-numeric className="px-2 py-3 font-semibold text-[#344238]">
                          {money(order.total_amount)}
                        </td>
                        <td className="px-2 py-3">
                          <span className="inline-flex rounded-full border border-[#A68A45]/25 bg-[#EEE4CE] px-2.5 py-1 text-[9px] font-bold capitalize text-[#725C2D]">
                            {order.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  </table>
                </div>
              </>
            )}
          </Panel>

          <Panel
            id="inventory"
            title="Inventory overview"
            subtitle="Products with the lowest recorded stock"
            action={
              <Link
                href="/admin/products"
                className="pm-tactile-link inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-[10px] font-bold text-[#355E3B] transition hover:text-[#173B2F]"
              >
                View products
                <Icon name="arrow" size={12} />
              </Link>
            }
          >
            {data.inventory.length === 0 ? (
              <p className="pm-recessed rounded-2xl py-8 text-center text-xs text-[#73766E]">
                No inventory records found.
              </p>
            ) : (
              <div className="space-y-3">
                {data.inventory.map((item) => (
                  <div
                    key={item.product_id}
                    className="pm-recessed rounded-[16px] px-3.5 py-3"
                  >
                    <div className="mb-2 flex items-center justify-between gap-3">
                      <p className="truncate text-[11px] font-semibold text-[#344238]">
                        {item.product_name}
                      </p>
                      <span data-numeric className="shrink-0 text-[10px] font-bold text-[#355E3B]">
                        {number(item.stock_quantity)} units
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-[#D7D1C2] shadow-[inset_0_1px_2px_rgba(36,39,29,.17)]">
                      <div
                        className={`h-full rounded-full border-t border-white/35 shadow-[0_1px_2px_rgba(36,39,29,.18)] ${
                          item.stock_quantity <= 5
                            ? "bg-gradient-to-r from-[#B6A58A] to-[#A68A45]"
                            : item.stock_quantity <= 20
                              ? "bg-gradient-to-r from-[#A68A45] to-[#789074]"
                              : "bg-gradient-to-r from-[#789074] to-[#355E3B]"
                        }`}
                        style={{
                          width: `${Math.min(
                            100,
                            Math.max(3, item.stock_quantity),
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </section>

        <section id="staff" className="grid gap-5 xl:grid-cols-[.8fr_1.2fr]">
          <Panel
            id="pending-tasks"
            title="Pending tasks"
            subtitle="Collection requests waiting for staff acceptance"
            className="scroll-mt-6"
          >
            <div className="pm-recessed flex items-center gap-4 rounded-[20px] p-4">
              <span className="pm-pending-medallion flex h-14 w-14 shrink-0 items-center justify-center rounded-[18px] text-[#8D7137]">
                <Icon name="clock" size={23} />
              </span>
              <div>
                <p className="text-2xl font-bold tracking-tight text-[#173B2F]">
                  {number(data.pendingCollections)}
                </p>
                <p className="mt-1 text-[10px] leading-relaxed text-[#73766E]">
                  Pending requests recorded from current staff tasks.
                </p>
              </div>
            </div>
          </Panel>

          <Panel
            title="Recent staff activity"
            subtitle="Latest accepted and completed collection tasks"
          >
            {data.activities.length === 0 ? (
              <p className="pm-recessed rounded-2xl py-8 text-center text-xs text-[#73766E]">
                No recent staff activity found.
              </p>
            ) : (
              <div className="space-y-2.5">
                {data.activities.map((activity) => (
                  <div
                    key={activity.id}
                    className="pm-recessed flex items-center gap-3 rounded-[15px] px-3 py-2.5"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/80 bg-[#DDE6D9] text-[#355E3B] shadow-[inset_0_1px_0_white,0_2px_4px_rgba(36,39,29,.11)]">
                      <Icon name="check" size={16} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[11px] font-bold text-[#344238]">
                        {activity.staff_name}
                      </span>
                      <span className="mt-0.5 block truncate text-[10px] text-[#73766E]">
                        {activity.label}
                      </span>
                    </span>
                    <span
                      className="shrink-0 text-[9px] font-medium text-[#73766E]"
                      title={dateLabel(activity.at)}
                    >
                      {relativeTime(activity.at)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </section>

          <footer className="pb-2 pt-1 text-center text-[9px] font-semibold uppercase tracking-[0.16em] text-[#8B887B]">
            PocketMart · Scan. Select. Collect.
          </footer>
        </div>
      </main>
    </div>
  );
}
