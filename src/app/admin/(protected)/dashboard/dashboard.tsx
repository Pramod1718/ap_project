"use client";

import Link from "next/link";
import { useState } from "react";

type NavItem = {
  label: string;
  icon: string;
};

export type OrderItem = {
  id: string;
  bill_number: number;
  customer_id: string;
  customer_name?: string;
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

export type DashboardData = {
  adminName: string;
  adminProfileError: boolean;
  adminEmail: string;
  currentDate: string;
  totalOrders: number | null;
  totalCustomers: number | null;
  pendingCollections: number | null;
  totalProducts: number | null;
  errors: Record<string, string | null>;
  orders: OrderItem[];
  inventory: InventoryItem[];
  activities: ActivityItem[];
};

const navigation: NavItem[] = [
  { label: "Overview", icon: "overview" },
  { label: "Products", icon: "products" },
  { label: "Orders", icon: "orders" },
  { label: "Customers", icon: "customers" },
  { label: "Staff", icon: "staff" },
  { label: "Payments", icon: "payments" },
  { label: "GST Reports", icon: "reports" },
  { label: "Inventory", icon: "inventory" },
  { label: "Analytics", icon: "analytics" },
  { label: "Notifications", icon: "notifications" },
  { label: "Settings", icon: "settings" },
];

const metrics: {
  key: string;
  errorKey?: keyof DashboardData["errors"];
  label: string;
  icon: string;
  value: (data: DashboardData) => string;
  note: string;
}[] = [
  {
    key: "today-sales",
    label: "Today's Sales",
    icon: "₹",
    value: () => "Payment integration pending",
    note: "Sales totals will appear after payment integration",
  },
  {
    key: "total-revenue",
    label: "Total Revenue",
    icon: "↗",
    value: () => "Payment integration pending",
    note: "Revenue reporting is not available yet",
  },
  {
    key: "totalOrders",
    errorKey: "totalOrders",
    label: "Total Orders",
    icon: "▤",
    value: (data) => count(data.totalOrders),
    note: "Bills created",
  },
  {
    key: "totalCustomers",
    errorKey: "totalCustomers",
    label: "Total Customers",
    icon: "♙",
    value: (data) => count(data.totalCustomers),
    note: "Registered customer profiles",
  },
  {
    key: "pendingCollections",
    errorKey: "pendingCollections",
    label: "Pending Collections",
    icon: "◷",
    value: (data) => count(data.pendingCollections),
    note: "Collection tasks awaiting staff",
  },
  {
    key: "totalProducts",
    errorKey: "totalProducts",
    label: "Total Products",
    icon: "▦",
    value: (data) => count(data.totalProducts),
    note: "Products in the catalogue",
  },
];

function currency(value: number | null) {
  return value === null
    ? "Unavailable"
    : new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 0,
      }).format(value);
}

function count(value: number | null) {
  return value === null ? "Unavailable" : new Intl.NumberFormat("en-IN").format(value);
}

function iconPath(icon: string) {
  const paths: Record<string, string> = {
    overview: "M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z",
    products: "M4 5h16v14H4z M8 9h8 M8 13h5",
    orders: "M6 3h12v18H6z M9 8h6 M9 12h6 M9 16h4",
    customers: "M16 20v-1.5a4.5 4.5 0 0 0-4.5-4.5h-3A4.5 4.5 0 0 0 4 18.5V20 M10 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7 M16 3.2a3.5 3.5 0 0 1 0 6.8 M17 14a4.5 4.5 0 0 1 3 4.3V20",
    staff: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M4 21a8 8 0 0 1 16 0",
    payments: "M3 6h18v13H3z M3 10h18 M7 15h4",
    reports: "M5 3h14v18H5z M8 8h8 M8 12h8 M8 16h5",
    inventory: "m12 3 9 5-9 5-9-5 9-5z M3 8v9l9 5 9-5V8 M12 13v9",
    analytics: "M4 20V10 M10 20V4 M16 20v-7 M22 20H2",
    notifications: "M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9 M10 21h4",
    settings: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-1.7 2.9-.2-.1a1.7 1.7 0 0 0-1.8.2l-.2.1h-3.4l-.1-.2a1.7 1.7 0 0 0-1.5-1l-.2.1-2.9-1.7.1-.2a1.7 1.7 0 0 0-.2-1.8l-.1-.2v-3.4l.2-.1a1.7 1.7 0 0 0 1-1.5l-.1-.2 1.7-2.9.2.1a1.7 1.7 0 0 0 1.8-.2l.2-.1h3.4l.1.2a1.7 1.7 0 0 0 1.5 1l.2-.1 2.9 1.7-.1.2a1.7 1.7 0 0 0 .2 1.8l.1.2v3.4z",
  };

  return paths[icon] ?? paths.overview;
}

function BrandMark() {
  return (
    <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#F7F5EE] text-[#173B2F]">
      <svg viewBox="0 0 24 24" className="size-6" fill="none" aria-hidden="true">
        <path
          d="M4 9h16l-1.5 11h-13L4 9Z M7 9l5-6 5 6 M8 13v4m4-4v4m4-4v4"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

function NavigationIcon({ name }: { name: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-5 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.55"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={iconPath(name)} />
    </svg>
  );
}

function Sidebar({
  isOpen,
  onNavigate,
}: {
  isOpen: boolean;
  onNavigate: () => void;
}) {
  return (
    <>
      {isOpen && (
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={onNavigate}
          className="fixed inset-0 z-30 bg-[#10251D]/55 md:hidden"
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[278px] flex-col bg-[#173B2F] px-5 pb-5 pt-6 text-white shadow-2xl transition-transform duration-200 md:translate-x-0 ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <Link
          href="/admin/dashboard"
          onClick={onNavigate}
          className="flex items-center gap-3 px-1"
          aria-label="PocketMart dashboard"
        >
          <BrandMark />
          <span>
            <span className="block text-lg font-semibold tracking-tight">
              PocketMart
            </span>
            <span className="mt-0.5 block text-[10px] font-medium uppercase tracking-[0.2em] text-[#C8D4CA]">
              Admin console
            </span>
          </span>
        </Link>

        <p className="mb-3 mt-10 px-3 text-[10px] font-semibold uppercase tracking-[0.19em] text-[#A7B9AA]">
          Workspace
        </p>
        <nav aria-label="Admin navigation" className="grid gap-1">
          {navigation.map((item) =>
            item.label === "Overview" ? (
              <Link
                key={item.label}
                href="/admin/dashboard"
                onClick={onNavigate}
                aria-current="page"
                className="flex min-h-11 items-center gap-3 rounded-xl border border-white/10 bg-white/10 px-3 text-sm font-semibold text-white shadow-sm"
              >
                <NavigationIcon name={item.icon} />
                <span>{item.label}</span>
              </Link>
            ) : (
              <div
                key={item.label}
                aria-disabled="true"
                title={`${item.label} is coming soon`}
                className="flex min-h-11 cursor-not-allowed items-center gap-3 rounded-xl px-3 text-sm font-medium text-[#BDCCC0]/75"
              >
                <NavigationIcon name={item.icon} />
                <span className="flex-1">{item.label}</span>
                <span className="rounded-full border border-white/15 px-2 py-0.5 text-[9px] font-medium text-[#D4DDCF]">
                  Soon
                </span>
              </div>
            )
          )}
        </nav>

        <div className="mt-auto rounded-2xl border border-white/10 bg-white/[0.06] p-4">
          <p className="text-xs font-semibold text-white">Store operations</p>
          <p className="mt-1.5 text-[11px] leading-5 text-[#C0CEC2]">
            Scan. Select. Collect.
          </p>
        </div>
      </aside>
    </>
  );
}

function MetricCard({
  label,
  icon,
  value,
  note,
  error,
}: {
  label: string;
  icon: string;
  value: string;
  note: string;
  error: string | null;
}) {
  return (
    <article className="rounded-2xl border border-[#E8E4DA] bg-white p-4 shadow-[0_6px_24px_rgba(23,59,47,0.035)] sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium text-[#69766C] sm:text-sm">{label}</p>
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#EDF1E9] text-sm font-semibold text-[#355E3B]">
          {icon}
        </span>
      </div>
      <p
        className={`mt-4 break-words text-[1.55rem] font-semibold tracking-tight text-[#173B2F] sm:text-[1.8rem] ${
          value === "Unavailable" || value === "Payment integration pending"
            ? "text-sm leading-5 text-[#806B43]"
            : ""
        }`}
      >
        {value}
      </p>
      <p className="mt-1.5 text-[11px] leading-5 text-[#899187]">{note}</p>
      {error && <p className="mt-2 text-[11px] leading-4 text-[#9A5A36]">{error}</p>}
    </article>
  );
}

function PaymentIntegrationPending() {
  return (
    <section className="rounded-2xl border border-[#E8E4DA] bg-white p-5 shadow-[0_6px_24px_rgba(23,59,47,0.035)] sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[#173B2F]">Sales reporting</h2>
          <p className="mt-1 text-xs text-[#81897F]">
            Revenue totals and sales trends
          </p>
        </div>
        <span className="rounded-full bg-[#F5F1E7] px-3 py-1.5 text-[10px] font-semibold text-[#806B43]">
          Payment integration pending
        </span>
      </div>
      <DataMessage
        title="Payment integration pending"
        message="Sales totals and trends are not shown until successful payments can be verified reliably. No revenue values are being estimated."
      />
    </section>
  );
}

function DataMessage({
  title,
  message,
}: {
  title: string;
  message: string;
}) {
  return (
    <div className="mt-6 rounded-xl border border-dashed border-[#D8D4C8] bg-[#FBFAF7] px-4 py-8 text-center">
      <p className="text-sm font-semibold text-[#3D5142]">{title}</p>
      <p className="mx-auto mt-2 max-w-md text-xs leading-5 text-[#7D857B]">
        {message}
      </p>
    </div>
  );
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

function statusStyle(status: string) {
  const normalized = status.toLowerCase();
  if (normalized === "paid" || normalized === "completed" || normalized === "collected") {
    return "bg-[#EAF1E8] text-[#355E3B]";
  }
  if (normalized === "pending") return "bg-[#F5EFDF] text-[#896F35]";
  return "bg-[#F0EFEA] text-[#687267]";
}

function AdminDashboard({ data }: { data: DashboardData }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const initials = data.adminName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  return (
    <div className="min-h-screen bg-[#F7F5EE] text-[#26372D]">
      <Sidebar isOpen={menuOpen} onNavigate={() => setMenuOpen(false)} />
      <main className="min-h-screen md:pl-[278px]">
        <div className="mx-auto max-w-[1600px] px-4 pb-10 pt-5 sm:px-7 sm:pt-7 lg:px-10">
          <header className="mb-7 flex items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMenuOpen(true)}
                aria-label="Open navigation menu"
                aria-expanded={menuOpen}
                className="grid size-10 shrink-0 place-items-center rounded-xl border border-[#E4E0D5] bg-white text-[#173B2F] md:hidden"
              >
                <span className="text-xl leading-none" aria-hidden="true">☰</span>
              </button>
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#A68A45]">
                  PocketMart / Admin
                </p>
                <h1 className="mt-1 truncate text-xl font-semibold tracking-tight text-[#173B2F] sm:text-2xl">
                  Overview
                </h1>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2 sm:gap-4">
              <label className="hidden min-w-[190px] items-center gap-2 rounded-xl border border-[#E4E0D5] bg-white px-3 py-2.5 lg:flex">
                <svg viewBox="0 0 24 24" className="size-4 text-[#879084]" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                  <circle cx="10.8" cy="10.8" r="6.8" />
                  <path d="m16 16 5 5" />
                </svg>
                <input
                  aria-label="Search dashboard"
                  placeholder="Search"
                  className="w-full bg-transparent text-xs text-[#34473A] outline-none placeholder:text-[#9AA095]"
                />
              </label>
              <button
                type="button"
                aria-label="Notifications (coming soon)"
                title="Notifications coming soon"
                className="relative grid size-10 place-items-center rounded-xl border border-[#E4E0D5] bg-white text-[#355E3B]"
              >
                <NavigationIcon name="notifications" />
              </button>
              <div className="flex items-center gap-2.5 border-l border-[#DDD9CE] pl-2 sm:pl-4">
                <div className="grid size-9 place-items-center rounded-full bg-[#355E3B] text-xs font-semibold text-white">
                  {initials || "A"}
                </div>
                <div className="hidden max-w-[160px] sm:block">
                  <p className="truncate text-xs font-semibold text-[#284233]">{data.adminName}</p>
                  <p className="truncate text-[10px] text-[#8A9187]">Administrator</p>
                </div>
              </div>
            </div>
          </header>

          {data.adminProfileError && (
            <p
              role="status"
              className="mb-5 rounded-xl border border-[#D8C89F] bg-[#F5F1E7] px-4 py-3 text-xs leading-5 text-[#6F603F]"
            >
              Administrator profile could not be loaded. Dashboard data is still available.
            </p>
          )}

          <section className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-[#173B2F] sm:text-xl">
                Store at a glance
              </h2>
              <p className="mt-1 text-xs text-[#81897F]">
                Live overview of PocketMart operations.
              </p>
            </div>
            <p className="text-xs font-medium text-[#717A70]">{data.currentDate}</p>
          </section>

          <section aria-label="Store summary" className="grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-6">
            {metrics.map((metric) => (
              <MetricCard
                key={metric.key}
                label={metric.label}
                icon={metric.icon}
                value={metric.value(data)}
                note={metric.note}
                error={metric.errorKey ? data.errors[metric.errorKey] : null}
              />
            ))}
          </section>

          <div className="mt-5 grid gap-5 xl:grid-cols-[1.45fr_1fr]">
            <PaymentIntegrationPending />
            <section className="rounded-2xl border border-[#E8E4DA] bg-white p-5 shadow-[0_6px_24px_rgba(23,59,47,0.035)] sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-[#173B2F]">Recent orders</h2>
                  <p className="mt-1 text-xs text-[#81897F]">Latest bills created</p>
                </div>
                <span className="rounded-full bg-[#F5F1E7] px-3 py-1.5 text-[10px] font-semibold text-[#806B43]">
                  Live data
                </span>
              </div>
              {data.errors.recentOrders ? (
                <DataMessage title="Recent orders unavailable" message={data.errors.recentOrders} />
              ) : data.orders.length === 0 ? (
                <DataMessage title="No orders yet" message="Recent bills will appear here when customers check out." />
              ) : (
                <div className="mt-4 divide-y divide-[#F0EEE8]">
                  {data.orders.map((order) => (
                    <div key={order.id} className="flex items-center gap-3 py-3">
                      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#EDF1E9] text-xs font-semibold text-[#355E3B]">
                        #
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-[#32473A]">
                          {order.customer_name}
                        </p>
                        <p className="mt-1 text-[10px] text-[#8A9187]">
                          Bill #{order.bill_number} · {formatDate(order.created_at)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs font-semibold text-[#243C2E]">
                          {currency(Number(order.total_amount))}
                        </p>
                        <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[9px] font-medium capitalize ${statusStyle(order.status)}`}>
                          {order.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          <div className="mt-5 grid gap-5 xl:grid-cols-2">
            <section className="rounded-2xl border border-[#E8E4DA] bg-white p-5 shadow-[0_6px_24px_rgba(23,59,47,0.035)] sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-[#173B2F]">Stock overview</h2>
                  <p className="mt-1 text-xs text-[#81897F]">Products with the smallest available quantities</p>
                </div>
                <span className="rounded-full bg-[#F5F1E7] px-3 py-1.5 text-[10px] font-semibold text-[#806B43]">
                  Quantity only
                </span>
              </div>
              <p className="mt-3 text-[11px] leading-5 text-[#81897F]">
                No low-stock threshold is configured; quantities below are shown without a low-stock status.
              </p>
              {data.errors.inventory ? (
                <DataMessage title="Inventory unavailable" message={data.errors.inventory} />
              ) : data.inventory.length === 0 ? (
                <DataMessage title="No inventory records" message="Available stock quantities will appear here." />
              ) : (
                <div className="mt-3 divide-y divide-[#F0EEE8]">
                  {data.inventory.map((item) => (
                    <div key={item.product_id} className="flex items-center gap-3 py-3">
                      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#F2F0E8] text-[#806B43]">
                        <NavigationIcon name="inventory" />
                      </span>
                      <p className="min-w-0 flex-1 truncate text-xs font-medium text-[#35483B]">
                        {item.product_name}
                      </p>
                      <p className="text-xs font-semibold text-[#243C2E]">
                        {new Intl.NumberFormat("en-IN").format(Number(item.stock_quantity))}{" "}
                        <span className="font-normal text-[#899187]">available</span>
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-[#E8E4DA] bg-white p-5 shadow-[0_6px_24px_rgba(23,59,47,0.035)] sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-[#173B2F]">Recent staff activity</h2>
                  <p className="mt-1 text-xs text-[#81897F]">Accepted and completed collection tasks</p>
                </div>
                <span className="grid size-9 place-items-center rounded-xl bg-[#EDF1E9] text-[#355E3B]">
                  <NavigationIcon name="staff" />
                </span>
              </div>
              {data.errors.staffActivity ? (
                <DataMessage title="Staff activity unavailable" message={data.errors.staffActivity} />
              ) : data.activities.length === 0 ? (
                <DataMessage title="No recent staff activity" message="Collection task activity will appear here when staff accept or complete tasks." />
              ) : (
                <div className="mt-4 divide-y divide-[#F0EEE8]">
                  {data.activities.map((activity) => (
                    <div key={`${activity.id}-${activity.label}`} className="flex items-start gap-3 py-3">
                      <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-[#E9EFE7] text-[10px] font-semibold text-[#355E3B]">
                        {activity.staff_name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase()}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs leading-5 text-[#536055]">
                          <span className="font-semibold text-[#304539]">{activity.staff_name}</span>{" "}
                          {activity.label.toLowerCase()}
                        </p>
                        <p className="mt-1 text-[10px] text-[#91978E]">{formatDate(activity.at)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          <footer className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-[#E6E2D8] pt-4 text-[10px] text-[#92978E]">
            <span>PocketMart Admin · Scan. Select. Collect.</span>
            <span>Dashboard data is fetched from Supabase</span>
          </footer>
        </div>
      </main>
    </div>
  );
}

export default AdminDashboard;
