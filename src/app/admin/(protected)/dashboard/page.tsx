
import { Suspense } from "react";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import AdminDashboard, {
  type ActivityDay,
  type ActivityItem,
  type CounterItem,
  type DashboardData,
  type InventoryItem,
  type OrderItem,
  type ProductRequestItem,
} from "./dashboard";

const dashboardTimeZone = "Asia/Kolkata";

export const instant = false;

function getDateKey(value: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: dashboardTimeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(value);

  const year = parts.find((part) => part.type === "year")?.value ?? "";
  const month = parts.find((part) => part.type === "month")?.value ?? "";
  const day = parts.find((part) => part.type === "day")?.value ?? "";

  return `${year}-${month}-${day}`;
}

async function loadSessionActivity(
  supabase: Awaited<ReturnType<typeof createClient>>,
  startDate: Date,
): Promise<{ activityCounts: Map<string, number>; error: string | null }> {
  const activityCounts = new Map<string, number>();
  const pageSize = 500;
  const firstPage = await supabase
    .from("shopping_sessions")
    .select("id,started_at", { count: "exact" })
    .gte("started_at", startDate.toISOString())
    .order("id", { ascending: true })
    .range(0, pageSize - 1);

  if (firstPage.error) {
    return { activityCounts, error: firstPage.error.message };
  }
  if (firstPage.count === null) {
    return {
      activityCounts,
      error: "Session activity could not be verified as complete.",
    };
  }

  let totalRows = 0;
  let lastId: string | null = null;
  let page = firstPage.data ?? [];

  while (true) {
    if (page.length === 0 && totalRows < firstPage.count) {
      return {
        activityCounts: new Map(),
        error: "Session records changed while dashboard activity was loading. Refresh to try again.",
      };
    }

    for (const session of page) {
      totalRows += 1;
      lastId = session.id;
      if (!session.started_at) continue;
      const key = getDateKey(new Date(session.started_at));
      activityCounts.set(key, (activityCounts.get(key) ?? 0) + 1);
    }

    if (totalRows >= firstPage.count) break;
    if (!lastId) {
      return {
        activityCounts: new Map(),
        error: "Session activity could not be paginated completely.",
      };
    }

    const { data, error } = await supabase
      .from("shopping_sessions")
      .select("id,started_at")
      .gte("started_at", startDate.toISOString())
      .gt("id", lastId)
      .order("id", { ascending: true })
      .limit(pageSize);

    if (error) return { activityCounts: new Map(), error: error.message };
    page = data ?? [];
  }

  return { activityCounts, error: null };
}

function getDayLabel(value: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: dashboardTimeZone,
    weekday: "short",
  }).format(value);
}

function getCurrentDate() {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: dashboardTimeZone,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());
}

function getErrorMessage(error: { message?: string } | null) {
  return error?.message ?? null;
}

type DashboardTaskRow = {
  id: string;
  assigned_staff_id: string | null;
  status: string;
  collection_counter: string | null;
  requested_at: string;
  accepted_at: string | null;
  collected_at: string | null;
  cart_items:
    | {
        product_id: string;
        products:
          | { name: string; image_url: string | null }
          | { name: string; image_url: string | null }[]
          | null;
      }
    | {
        product_id: string;
        products:
          | { name: string; image_url: string | null }
          | { name: string; image_url: string | null }[]
          | null;
      }[]
    | null;
};

const dashboardTaskPageSize = 500;

type DashboardTaskSummary = {
  counts: {
    pending: number;
    accepted: number;
    collected: number;
    cancelled: number;
  };
  counters: CounterItem[];
  productCounts: Map<string, ProductRequestItem>;
  recentTasks: DashboardTaskRow[];
};

function createEmptyDashboardTaskSummary(): DashboardTaskSummary {
  return {
    counts: { pending: 0, accepted: 0, collected: 0, cancelled: 0 },
    counters: ["Counter 1", "Counter 2", "Counter 3"].map((name) => ({
      name,
      pending: 0,
      accepted: 0,
      collected: 0,
    })),
    productCounts: new Map(),
    recentTasks: [],
  };
}

async function loadDashboardTasks(
  supabase: Awaited<ReturnType<typeof createClient>>,
): Promise<{ summary: DashboardTaskSummary; error: string | null }> {
  const summary = createEmptyDashboardTaskSummary();
  const selection = `
    id,
    assigned_staff_id,
    status,
    collection_counter,
    requested_at,
    accepted_at,
    collected_at,
    cart_items!staff_tasks_cart_item_id_fkey(
      product_id,
      products!cart_items_product_id_fkey(name,image_url)
    )
  `;
  const firstPage = await supabase
    .from("staff_tasks")
    .select(selection, { count: "exact" })
    .order("id", { ascending: true })
    .range(0, dashboardTaskPageSize - 1);

  if (firstPage.error) {
    return { summary, error: firstPage.error.message };
  }
  if (firstPage.count === null) {
    return {
      summary,
      error: "Task statistics could not be verified as complete.",
    };
  }

  let totalRows = 0;
  let lastId: string | null = null;
  let page = (firstPage.data ?? []) as DashboardTaskRow[];

  while (true) {
    if (page.length === 0 && totalRows < firstPage.count) {
      return {
        summary: createEmptyDashboardTaskSummary(),
        error: "Task records changed while dashboard statistics were loading. Refresh to try again.",
      };
    }

    for (const task of page) {
      totalRows += 1;
      lastId = task.id;

      if (task.status === "pending") summary.counts.pending += 1;
      if (task.status === "accepted") summary.counts.accepted += 1;
      if (task.status === "collected") summary.counts.collected += 1;
      if (task.status === "cancelled") summary.counts.cancelled += 1;

      const counter = summary.counters.find(
        (item) => item.name === task.collection_counter,
      );
      if (counter) {
        if (task.status === "pending") counter.pending += 1;
        if (task.status === "accepted") counter.accepted += 1;
        if (task.status === "collected") counter.collected += 1;
      }

      const cartItem = Array.isArray(task.cart_items)
        ? task.cart_items[0]
        : task.cart_items;
      const product = Array.isArray(cartItem?.products)
        ? cartItem.products[0]
        : cartItem?.products;

      if (cartItem?.product_id && product?.name) {
        const existing = summary.productCounts.get(cartItem.product_id);
        if (existing) {
          existing.request_count += 1;
        } else {
          summary.productCounts.set(cartItem.product_id, {
            product_id: cartItem.product_id,
            product_name: product.name,
            image_url: product.image_url,
            request_count: 1,
          });
        }
      }

      if (
        task.assigned_staff_id &&
        (task.accepted_at !== null || task.collected_at !== null)
      ) {
        summary.recentTasks.push(task);
      }
    }

    summary.recentTasks.sort(
      (a, b) =>
        new Date(b.requested_at).getTime() -
        new Date(a.requested_at).getTime(),
    );
    summary.recentTasks = summary.recentTasks.slice(0, 12);

    if (totalRows >= firstPage.count) break;
    if (!lastId) {
      return {
        summary: createEmptyDashboardTaskSummary(),
        error: "Task statistics could not be paginated completely.",
      };
    }

    const { data, error } = await supabase
      .from("staff_tasks")
      .select(selection)
      .gt("id", lastId)
      .order("id", { ascending: true })
      .limit(dashboardTaskPageSize);

    if (error) {
      return { summary: createEmptyDashboardTaskSummary(), error: error.message };
    }
    page = (data ?? []) as DashboardTaskRow[];
  }

  return { summary, error: null };
}

function DashboardLoading() {
  return (
    <div className="min-h-screen bg-[#F7F5EE] p-8">
      <div className="mx-auto max-w-7xl animate-pulse space-y-6">
        <div className="h-16 rounded-xl bg-[#E5E0D5]" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, index) => (
            <div
              key={index}
              className="h-32 rounded-2xl bg-[#E5E0D5]"
            />
          ))}
        </div>
        <div className="grid gap-5 xl:grid-cols-2">
          <div className="h-72 rounded-2xl bg-[#E5E0D5]" />
          <div className="h-72 rounded-2xl bg-[#E5E0D5]" />
        </div>
      </div>
    </div>
  );
}

async function DashboardContent() {
  await connection();

  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F5EE] p-6">
        <div className="rounded-2xl border border-[#E5E0D5] bg-white p-8 text-center shadow-sm">
          <h1 className="text-xl font-bold text-[#173B2F]">
            Unable to load admin dashboard
          </h1>
          <p className="mt-2 text-sm text-[#73766E]">
            Your login session could not be verified. Please sign in again.
          </p>
          <a
            href="/admin/login"
            className="mt-5 inline-block rounded-xl bg-[#355E3B] px-5 py-3 text-sm font-semibold text-white"
          >
            Go to admin login
          </a>
        </div>
      </div>
    );
  }

  const now = new Date();
  const startDate = new Date(now.getTime() - 29 * 24 * 60 * 60 * 1000);

  const [
    profileResult,
    customerCountResult,
    staffCountResult,
    productCountResult,
    billCountResult,
    activeSessionCountResult,
    sessionActivityResult,
    dashboardTasksResult,
    recentBillsResult,
    inventoryResult,
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name")
      .eq("id", user.id)
      .maybeSingle(),

    supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "customer"),

    supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "staff"),

    supabase
      .from("products")
      .select("id", { count: "exact", head: true }),

    supabase
      .from("bills")
      .select("id", { count: "exact", head: true }),

    supabase
      .from("shopping_sessions")
      .select("id", { count: "exact", head: true })
      .eq("status", "active"),

    loadSessionActivity(supabase, startDate),

    loadDashboardTasks(supabase),

    supabase
      .from("bills")
      .select(
        "id,bill_number,customer_id,total_amount,status,created_at",
      )
      .order("created_at", { ascending: false })
      .limit(6),

    supabase
      .from("inventory")
      .select("product_id,stock_quantity,updated_at")
      .order("stock_quantity", { ascending: true })
      .limit(5),

  ]);

  const errors: Record<string, string | null> = {
    profile: getErrorMessage(profileResult.error),
    customers: getErrorMessage(customerCountResult.error),
    staff: getErrorMessage(staffCountResult.error),
    products: getErrorMessage(productCountResult.error),
    bills: getErrorMessage(billCountResult.error),
    sessions: getErrorMessage(activeSessionCountResult.error),
    activity: sessionActivityResult.error,
    tasks: dashboardTasksResult.error,
    recentBills: getErrorMessage(recentBillsResult.error),
    inventory: getErrorMessage(inventoryResult.error),
  };

  // Build the last 30 calendar days of shopping activity.
  const activityMap = new Map<string, number>();

  for (let index = 0; index < 30; index += 1) {
    const date = new Date(
      Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        now.getUTCDate() - (29 - index),
      ),
    );

    activityMap.set(getDateKey(date), 0);
  }

  if (!sessionActivityResult.error) {
    for (const [key, count] of sessionActivityResult.activityCounts) {
      if (activityMap.has(key)) {
        activityMap.set(key, count);
      }
    }
  }

  const activitySeries: ActivityDay[] = Array.from(
    activityMap.entries(),
  ).map(([date, sessions]) => {
    const parsedDate = new Date(`${date}T12:00:00`);

    return {
      date,
      label: getDayLabel(parsedDate),
      sessions,
    };
  });

  const taskSummary = dashboardTasksResult.summary;
  const topProducts = Array.from(taskSummary.productCounts.values())
    .sort((a, b) => b.request_count - a.request_count)
    .slice(0, 5);

  const billRows = recentBillsResult.data ?? [];
  const activityTaskRows = taskSummary.recentTasks;
  const profileIds = [
    ...new Set([
      ...billRows.map((bill) => bill.customer_id),
      ...activityTaskRows
        .map((task) => task.assigned_staff_id)
        .filter((id): id is string => Boolean(id)),
    ]),
  ];
  const customerNames = new Map<string, string>();
  const staffNames = new Map<string, string>();
  const inventoryRows = inventoryResult.data ?? [];
  const inventoryProductIds = [
    ...new Set(inventoryRows.map((item) => item.product_id).filter(Boolean)),
  ];
  const inventoryNames = new Map<string, string>();

  const [profilesResult, inventoryProductsResult] = await Promise.all([
    profileIds.length > 0
      ? supabase
          .from("profiles")
          .select("id,full_name")
          .in("id", profileIds)
      : Promise.resolve({ data: [], error: null }),
    inventoryProductIds.length > 0
      ? supabase
          .from("products")
          .select("id,name")
          .in("id", inventoryProductIds)
      : Promise.resolve({ data: [], error: null }),
  ]);

  errors.billCustomers = getErrorMessage(profilesResult.error);
  errors.activityStaff = getErrorMessage(profilesResult.error);
  errors.inventoryProducts = getErrorMessage(inventoryProductsResult.error);

  for (const profile of profilesResult.data ?? []) {
    customerNames.set(profile.id, profile.full_name || "Customer");
    staffNames.set(profile.id, profile.full_name || "Staff member");
  }
  for (const product of inventoryProductsResult.data ?? []) {
    inventoryNames.set(product.id, product.name);
  }

  const orders: OrderItem[] = billRows.map((bill) => ({
    id: bill.id,
    bill_number: Number(bill.bill_number),
    customer_id: bill.customer_id,
    customer_name: customerNames.get(bill.customer_id) ?? "Customer",
    total_amount: Number(bill.total_amount ?? 0),
    status: bill.status ?? "unknown",
    created_at: bill.created_at,
  }));
  const inventory: InventoryItem[] = inventoryRows.map((item) => ({
    product_id: item.product_id,
    product_name:
      inventoryNames.get(item.product_id) ?? "Unknown product",
    stock_quantity: Number(item.stock_quantity ?? 0),
    updated_at: item.updated_at,
  }));

  const activities: ActivityItem[] = activityTaskRows
    .map((task) => {
      const isCollected = task.status === "collected";

      const timestamp = isCollected
        ? task.collected_at
        : task.accepted_at;

      if (!timestamp || !task.assigned_staff_id) return null;

      return {
        id: task.id,
        staff_name:
          staffNames.get(task.assigned_staff_id) ?? "Staff member",
        label: isCollected
          ? "Completed a collection task"
          : "Accepted a collection task",
        at: timestamp,
      };
    })
    .filter((item): item is ActivityItem => item !== null)
    .sort(
      (a, b) => new Date(b.at).getTime() - new Date(a.at).getTime(),
    )
    .slice(0, 8);

  const data: DashboardData = {
    adminName: profileResult.data?.full_name || "Administrator",
    adminEmail: user.email ?? "",
    currentDate: getCurrentDate(),
    totalOrders: billCountResult.count,
    totalCustomers: customerCountResult.count,
    totalStaff: staffCountResult.count,
    totalProducts: productCountResult.count,
    activeSessions: activeSessionCountResult.count,
    pendingCollections: errors.tasks ? null : taskSummary.counts.pending,
    acceptedTasks: errors.tasks ? null : taskSummary.counts.accepted,
    completedTasks: errors.tasks ? null : taskSummary.counts.collected,
    cancelledTasks: errors.tasks ? null : taskSummary.counts.cancelled,
    activitySeries,
    topProducts,
    counters: taskSummary.counters,
    orders,
    inventory,
    activities,
    errors,
  };

  return <AdminDashboard data={data} />;
}

export default function AdminDashboardPage() {
  return (
    <Suspense fallback={<DashboardLoading />}>
      <DashboardContent />
    </Suspense>
  );
}
