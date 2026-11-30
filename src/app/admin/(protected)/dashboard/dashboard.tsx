
"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { ReactNode } from "react";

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
}: {
  title: string;
  subtitle?: string;
 children: ReactNode;
action?: ReactNode;
}) {
  return (
    <section className="min-w-0 rounded-2xl border border-[#E5E0D5] bg-white p-5 shadow-sm">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#252923]">{title}</h2>
          {subtitle && (
            <p className="mt-1 text-xs text-[#73766E]">{subtitle}</p>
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
  tone,
}: {
  label: string;
  value: number | null;
  note: string;
  icon: string;
  tone: string;
}) {
  return (
    <div className="rounded-2xl border border-[#E5E0D5] bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-[#73766E]">{label}</p>
          <p className="mt-3 text-3xl font-bold tracking-tight text-[#252923]">
            {number(value)}
          </p>
        </div>
        <div
          className={`flex h-11 w-11 items-center justify-center rounded-xl text-xl ${tone}`}
          aria-hidden="true"
        >
          {icon}
        </div>
      </div>
      <p className="mt-3 text-xs text-[#73766E]">{note}</p>
    </div>
  );
}

function ActivityChart({ data }: { data: ActivityDay[] }) {
  const [period, setPeriod] = useState<7 | 30>(7);
  const visible = data.slice(-period);
  const maximum = Math.max(1, ...visible.map((item) => item.sessions));

  return (
    <Panel
      title="Daily shopping activity"
      subtitle="Number of shopping sessions started each day"
      action={
        <div className="flex rounded-lg bg-[#F7F5EE] p-1">
          {([7, 30] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setPeriod(value)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                period === value
                  ? "bg-[#173B2F] text-white"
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
        <p className="py-12 text-center text-sm text-[#73766E]">
          No shopping activity data available yet.
        </p>
      ) : (
        <div className="flex h-48 items-end gap-1.5 sm:gap-2">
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
                <span className="text-[10px] font-semibold text-[#73766E]">
                  {item.sessions || ""}
                </span>
                <div className="flex h-full w-full items-end">
                  <div
                    className="w-full rounded-t-md bg-[#355E3B] transition-all"
                    style={{ height: `${height}%` }}
                  />
                </div>
                <span className="text-[9px] text-[#73766E] sm:text-[10px]">
                  {period === 7 ? item.label : item.date.slice(8)}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </Panel>
  );
}

function TaskStatusChart({ data }: { data: DashboardData }) {
  const values = [
    { label: "Pending", value: data.pendingCollections, color: "#B89A55" },
    { label: "Accepted", value: data.acceptedTasks, color: "#355E3B" },
    { label: "Completed", value: data.completedTasks, color: "#78A88A" },
    { label: "Cancelled", value: data.cancelledTasks, color: "#C94B4B" },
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
      title="Task status"
      subtitle="Current staff task distribution"
    >
      {!allAvailable ? (
        <p className="py-12 text-center text-sm text-[#73766E]">
          Task status information is unavailable.
        </p>
      ) : (
        <div className="flex flex-col items-center gap-6 sm:flex-row sm:justify-around">
          <div
            className="relative flex h-40 w-40 shrink-0 items-center justify-center rounded-full"
            style={{
              background:
                total > 0
                  ? `conic-gradient(${gradient})`
                  : "#E5E0D5",
            }}
          >
            <div className="flex h-28 w-28 flex-col items-center justify-center rounded-full bg-white">
              <span className="text-2xl font-bold text-[#252923]">
                {number(total)}
              </span>
              <span className="text-xs text-[#73766E]">Total tasks</span>
            </div>
          </div>

          <div className="w-full space-y-3">
            {values.map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between gap-3 text-sm"
              >
                <span className="flex items-center gap-2 text-[#73766E]">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  {item.label}
                </span>
                <span className="font-semibold text-[#252923]">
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

function Sidebar() {
  const links = [
    { label: "Dashboard", href: "/admin/dashboard", icon: "▦", active: true },
    { label: "Products", href: "/admin/products", icon: "▣", active: false },
  ];

  const comingSoon = [
    "Customers",
    "Staff",
    "Sessions",
    "Tasks",
    "Counters",
    "Reports",
    "Settings",
  ];

  return (
    <aside className="flex w-full shrink-0 flex-col bg-[#173B2F] text-white lg:fixed lg:inset-y-0 lg:left-0 lg:w-[250px]">
      <div className="border-b border-white/10 px-6 py-6">
        <Link href="/admin/dashboard" className="block">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#B89A55] text-2xl font-bold text-[#173B2F]">
              P
            </div>
            <div>
              <p className="text-xl font-bold tracking-wide">PocketMart</p>
              <p className="mt-0.5 text-[10px] tracking-[0.18em] text-[#D8DCCF]">
                SCAN. SELECT. COLLECT.
              </p>
            </div>
          </div>
        </Link>
      </div>

      <nav className="flex gap-2 overflow-x-auto px-4 py-5 lg:flex-1 lg:flex-col">
        <p className="hidden px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-white/45 lg:block">
          Main menu
        </p>
        {links.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`flex shrink-0 items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition ${
              item.active
                ? "bg-[#B89A55] text-[#173B2F]"
                : "text-white/75 hover:bg-white/10 hover:text-white"
            }`}
          >
            <span className="text-lg">{item.icon}</span>
            {item.label}
          </Link>
        ))}

        <div className="hidden lg:block">
          <p className="px-3 pb-2 pt-6 text-[10px] font-bold uppercase tracking-[0.18em] text-white/45">
            Management
          </p>
          {comingSoon.map((label) => (
            <div
              key={label}
              title="This section is not available yet"
              className="flex cursor-not-allowed items-center justify-between rounded-xl px-4 py-3 text-sm text-white/40"
            >
              <span>{label}</span>
              <span className="text-[9px] uppercase tracking-wider">
                Soon
              </span>
            </div>
          ))}
        </div>
      </nav>

      <div className="hidden border-t border-white/10 p-4 lg:block">
        <div className="mb-3 rounded-xl bg-white/10 p-3">
          <p className="text-xs font-semibold">Admin Panel</p>
          <p className="mt-1 text-[10px] text-white/60">
            PocketMart management
          </p>
        </div>
        <Link
          href="/admin/login"
          className="block rounded-xl px-4 py-2.5 text-sm text-white/75 hover:bg-white/10 hover:text-white"
        >
          Log out
        </Link>
      </div>
    </aside>
  );
}

export default function AdminDashboard({
  data,
}: {
  data: DashboardData;
}) {
  const metrics = [
    {
      label: "Total customers",
      value: data.totalCustomers,
      note: "Registered customer accounts",
      icon: "♙",
      tone: "bg-[#E5EFE3] text-[#355E3B]",
    },
    {
      label: "Total staff",
      value: data.totalStaff,
      note: "Registered staff accounts",
      icon: "♟",
      tone: "bg-[#F4EBD7] text-[#8A713B]",
    },
    {
      label: "Total products",
      value: data.totalProducts,
      note: "Products in the catalogue",
      icon: "▣",
      tone: "bg-[#E5EFE3] text-[#355E3B]",
    },
    {
      label: "Active sessions",
      value: data.activeSessions,
      note: "Currently active shopping sessions",
      icon: "◷",
      tone: "bg-[#F4EBD7] text-[#8A713B]",
    },
    {
      label: "Pending requests",
      value: data.pendingCollections,
      note: "Waiting for staff acceptance",
      icon: "◌",
      tone: "bg-[#F4EBD7] text-[#8A713B]",
    },
    {
      label: "Accepted tasks",
      value: data.acceptedTasks,
      note: "Accepted by staff",
      icon: "✓",
      tone: "bg-[#E5EFE3] text-[#355E3B]",
    },
    {
      label: "Completed tasks",
      value: data.completedTasks,
      note: "Successfully collected",
      icon: "✓",
      tone: "bg-[#E5EFE3] text-[#355E3B]",
    },
    {
      label: "Cancelled tasks",
      value: data.cancelledTasks,
      note: "Cancelled collection requests",
      icon: "×",
      tone: "bg-[#FCE9E7] text-[#C94B4B]",
    },
  ];

  const hasErrors = useMemo(
    () => Object.values(data.errors).some(Boolean),
    [data.errors],
  );

  return (
    <div className="min-h-screen bg-[#F7F5EE] text-[#252923]">
      <Sidebar />

      <main className="min-w-0 lg:pl-[250px]">
        <header className="sticky top-0 z-20 border-b border-[#E5E0D5] bg-[#F7F5EE]/95 px-5 py-4 backdrop-blur sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#8A713B]">
                PocketMart administration
              </p>
              <h1 className="mt-1 text-2xl font-bold text-[#173B2F]">
                Admin Dashboard
              </h1>
              <p className="mt-1 text-sm text-[#73766E]">
                Welcome back, {data.adminName || "Administrator"}.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <div className="hidden text-right sm:block">
                <p className="text-sm font-semibold text-[#252923]">
                  {data.adminName || "Administrator"}
                </p>
                <p className="text-xs text-[#73766E]">
                  {data.adminEmail || "Admin account"}
                </p>
              </div>
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#173B2F] font-bold text-white">
                {(data.adminName || "A").charAt(0).toUpperCase()}
              </div>
            </div>
          </div>
          <p className="mt-3 text-xs text-[#73766E]">{data.currentDate}</p>
        </header>

        <div className="space-y-6 p-5 sm:p-8">
          {hasErrors && (
            <div className="rounded-xl border border-[#E8D5A8] bg-[#F4EBD7] px-4 py-3 text-sm text-[#725C2D]">
              Some dashboard information could not be loaded. Check the
              Supabase query errors in your server logs.
            </div>
          )}

          <section>
            <div className="mb-4">
              <h2 className="text-lg font-bold text-[#173B2F]">
                Store overview
              </h2>
              <p className="mt-1 text-sm text-[#73766E]">
                Live totals from your PocketMart database
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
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
                  className="text-xs font-semibold text-[#355E3B] hover:underline"
                >
                  Manage products
                </Link>
              }
            >
              {data.topProducts.length === 0 ? (
                <p className="py-8 text-center text-sm text-[#73766E]">
                  No product request records available yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {data.topProducts.map((product, index) => (
                    <div
                      key={product.product_id}
                      className="flex items-center gap-3"
                    >
                      <span className="w-5 text-xs font-bold text-[#8A713B]">
                        {index + 1}.
                      </span>
                      {product.image_url ? (
                        <img
                          src={product.image_url}
                          alt={product.product_name}
                          className="h-11 w-11 rounded-lg border border-[#E5E0D5] bg-white object-contain"
                        />
                      ) : (
                        <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#F7F5EE] text-lg">
                          ▣
                        </div>
                      )}
                      <p className="min-w-0 flex-1 truncate text-sm font-semibold text-[#252923]">
                        {product.product_name}
                      </p>
                      <span className="rounded-full bg-[#E5EFE3] px-3 py-1 text-xs font-bold text-[#355E3B]">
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
              <div className="space-y-4">
                {data.counters.map((counter) => (
                  <div
                    key={counter.name}
                    className="rounded-xl border border-[#E5E0D5] p-4"
                  >
                    <h3 className="mb-3 text-sm font-bold text-[#173B2F]">
                      {counter.name}
                    </h3>
                    <div className="grid grid-cols-3 gap-2">
                      <div className="rounded-lg bg-[#F4EBD7] p-2 text-center">
                        <p className="text-lg font-bold text-[#8A713B]">
                          {number(counter.pending)}
                        </p>
                        <p className="text-[10px] text-[#73766E]">Pending</p>
                      </div>
                      <div className="rounded-lg bg-[#E5EFE3] p-2 text-center">
                        <p className="text-lg font-bold text-[#355E3B]">
                          {number(counter.accepted)}
                        </p>
                        <p className="text-[10px] text-[#73766E]">Accepted</p>
                      </div>
                      <div className="rounded-lg bg-[#E8F0EA] p-2 text-center">
                        <p className="text-lg font-bold text-[#355E3B]">
                          {number(counter.collected)}
                        </p>
                        <p className="text-[10px] text-[#73766E]">Collected</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </Panel>
          </section>

          <section className="grid gap-5 xl:grid-cols-2">
            <Panel
              title="Recent orders"
              subtitle="Latest bills generated in PocketMart"
            >
              {data.orders.length === 0 ? (
                <p className="py-8 text-center text-sm text-[#73766E]">
                  No bills found.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[480px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-[#E5E0D5] text-xs text-[#73766E]">
                        <th className="pb-3 font-semibold">Bill</th>
                        <th className="pb-3 font-semibold">Customer</th>
                        <th className="pb-3 font-semibold">Amount</th>
                        <th className="pb-3 font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.orders.map((order) => (
                        <tr
                          key={order.id}
                          className="border-b border-[#F0EDE6] last:border-0"
                        >
                          <td className="py-3 font-semibold">
                            #{order.bill_number}
                          </td>
                          <td className="py-3">{order.customer_name}</td>
                          <td className="py-3">{money(order.total_amount)}</td>
                          <td className="py-3">
                            <span className="rounded-full bg-[#F4EBD7] px-2.5 py-1 text-xs font-semibold capitalize text-[#725C2D]">
                              {order.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>

            <Panel
              title="Inventory overview"
              subtitle="Products with the lowest recorded stock"
              action={
                <Link
                  href="/admin/products"
                  className="text-xs font-semibold text-[#355E3B] hover:underline"
                >
                  View products
                </Link>
              }
            >
              {data.inventory.length === 0 ? (
                <p className="py-8 text-center text-sm text-[#73766E]">
                  No inventory records found.
                </p>
              ) : (
                <div className="space-y-4">
                  {data.inventory.map((item) => (
                    <div key={item.product_id}>
                      <div className="mb-2 flex items-center justify-between gap-3">
                        <p className="truncate text-sm font-semibold">
                          {item.product_name}
                        </p>
                        <span className="shrink-0 text-xs font-bold text-[#355E3B]">
                          {number(item.stock_quantity)} units
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-[#F0EDE6]">
                        <div
                          className={`h-full rounded-full ${
                            item.stock_quantity <= 5
                              ? "bg-[#C94B4B]"
                              : item.stock_quantity <= 20
                                ? "bg-[#B89A55]"
                                : "bg-[#78A88A]"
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

          <Panel
            title="Recent staff activity"
            subtitle="Latest accepted and completed collection tasks"
          >
            {data.activities.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#73766E]">
                No recent staff activity found.
              </p>
            ) : (
              <div className="space-y-4">
                {data.activities.map((activity) => (
                  <div
                    key={activity.id}
                    className="flex items-start gap-3"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#E5EFE3] text-sm text-[#355E3B]">
                      ✓
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-[#252923]">
                        {activity.staff_name}
                      </p>
                      <p className="mt-0.5 text-xs text-[#73766E]">
                        {activity.label}
                      </p>
                    </div>
                    <span className="shrink-0 text-[10px] text-[#73766E]">
                      {relativeTime(activity.at)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Panel>

          <footer className="pb-3 text-center text-xs text-[#8A8C84]">
            PocketMart Admin Dashboard
          </footer>
        </div>
      </main>
    </div>
  );
}
