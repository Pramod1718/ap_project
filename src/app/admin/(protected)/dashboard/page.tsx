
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
    pendingTaskCountResult,
    acceptedTaskCountResult,
    completedTaskCountResult,
    cancelledTaskCountResult,
    sessionActivityResult,
    counterTaskResult,
    productTaskResult,
    recentBillsResult,
    inventoryResult,
    recentTasksResult,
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

    supabase
      .from("staff_tasks")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending"),

    supabase
      .from("staff_tasks")
      .select("id", { count: "exact", head: true })
      .eq("status", "accepted"),

    supabase
      .from("staff_tasks")
      .select("id", { count: "exact", head: true })
      .eq("status", "collected"),

    supabase
      .from("staff_tasks")
      .select("id", { count: "exact", head: true })
      .eq("status", "cancelled"),

    supabase
      .from("shopping_sessions")
      .select("started_at")
      .gte("started_at", startDate.toISOString())
      .order("started_at", { ascending: true }),

    supabase
      .from("staff_tasks")
      .select("collection_counter,status")
      .not("collection_counter", "is", null),

    supabase
      .from("staff_tasks")
      .select(
        "cart_items!staff_tasks_cart_item_id_fkey(product_id,products!cart_items_product_id_fkey(name,image_url))",
      )
      .limit(1000),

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

    supabase
      .from("staff_tasks")
      .select(
        "id,assigned_staff_id,status,accepted_at,collected_at,requested_at",
      )
      .not("assigned_staff_id", "is", null)
      .or("accepted_at.not.is.null,collected_at.not.is.null")
      .order("requested_at", { ascending: false })
      .limit(12),
  ]);

  const errors: Record<string, string | null> = {
    profile: getErrorMessage(profileResult.error),
    customers: getErrorMessage(customerCountResult.error),
    staff: getErrorMessage(staffCountResult.error),
    products: getErrorMessage(productCountResult.error),
    bills: getErrorMessage(billCountResult.error),
    sessions: getErrorMessage(activeSessionCountResult.error),
    pendingTasks: getErrorMessage(pendingTaskCountResult.error),
    acceptedTasks: getErrorMessage(acceptedTaskCountResult.error),
    completedTasks: getErrorMessage(completedTaskCountResult.error),
    cancelledTasks: getErrorMessage(cancelledTaskCountResult.error),
    activity: getErrorMessage(sessionActivityResult.error),
    counters: getErrorMessage(counterTaskResult.error),
    requestedProducts: getErrorMessage(productTaskResult.error),
    recentBills: getErrorMessage(recentBillsResult.error),
    inventory: getErrorMessage(inventoryResult.error),
    recentTasks: getErrorMessage(recentTasksResult.error),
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

  for (const session of sessionActivityResult.data ?? []) {
    if (!session.started_at) continue;

    const key = getDateKey(new Date(session.started_at));

    if (activityMap.has(key)) {
      activityMap.set(key, (activityMap.get(key) ?? 0) + 1);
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

  // Count tasks assigned to each existing collection counter.
  const counterNames = ["Counter 1", "Counter 2", "Counter 3"];

  const counters: CounterItem[] = counterNames.map((name) => {
    const matchingTasks = (counterTaskResult.data ?? []).filter(
      (task) => task.collection_counter === name,
    );

    return {
      name,
      pending: matchingTasks.filter((task) => task.status === "pending")
        .length,
      accepted: matchingTasks.filter((task) => task.status === "accepted")
        .length,
      collected: matchingTasks.filter((task) => task.status === "collected")
        .length,
    };
  });

  // Aggregate product requests through the existing staff_tasks -> cart_items -> products relationships.
  type ProductTaskRow = {
    cart_items:
      | {
          product_id: string;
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
          product_id: string;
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

  const productCounts = new Map<string, ProductRequestItem>();

  for (const row of (productTaskResult.data ?? []) as unknown as ProductTaskRow[]) {
    const cartItem = Array.isArray(row.cart_items)
      ? row.cart_items[0]
      : row.cart_items;

    if (!cartItem?.product_id) continue;

    const product = Array.isArray(cartItem.products)
      ? cartItem.products[0]
      : cartItem.products;

    if (!product?.name) continue;

    const existing = productCounts.get(cartItem.product_id);

    if (existing) {
      existing.request_count += 1;
    } else {
      productCounts.set(cartItem.product_id, {
        product_id: cartItem.product_id,
        product_name: product.name,
        image_url: product.image_url,
        request_count: 1,
      });
    }
  }

  const topProducts = Array.from(productCounts.values())
    .sort((a, b) => b.request_count - a.request_count)
    .slice(0, 5);

  // Resolve customer names for the latest bills.
  const billRows = recentBillsResult.data ?? [];

  const customerIds = [
    ...new Set(billRows.map((bill) => bill.customer_id).filter(Boolean)),
  ];

  const customerNames = new Map<string, string>();

  if (customerIds.length > 0) {
    const { data: customers, error } = await supabase
      .from("profiles")
      .select("id,full_name")
      .in("id", customerIds);

    errors.billCustomers = getErrorMessage(error);

    for (const customer of customers ?? []) {
      customerNames.set(
        customer.id,
        customer.full_name || "Customer",
      );
    }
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

  // Resolve product names for the lowest-stock inventory records.
  const inventoryRows = inventoryResult.data ?? [];

  const inventoryProductIds = [
    ...new Set(inventoryRows.map((item) => item.product_id).filter(Boolean)),
  ];

  const inventoryNames = new Map<string, string>();

  if (inventoryProductIds.length > 0) {
    const { data: products, error } = await supabase
      .from("products")
      .select("id,name")
      .in("id", inventoryProductIds);

    errors.inventoryProducts = getErrorMessage(error);

    for (const product of products ?? []) {
      inventoryNames.set(product.id, product.name);
    }
  }

  const inventory: InventoryItem[] = inventoryRows.map((item) => ({
    product_id: item.product_id,
    product_name:
      inventoryNames.get(item.product_id) ?? "Unknown product",
    stock_quantity: Number(item.stock_quantity ?? 0),
    updated_at: item.updated_at,
  }));

  // Resolve staff names for recent accepted/collected task activity.
  const taskRows = recentTasksResult.data ?? [];

  const staffIds = [
    ...new Set(
      taskRows
        .map((task) => task.assigned_staff_id)
        .filter((id): id is string => Boolean(id)),
    ),
  ];

  const staffNames = new Map<string, string>();

  if (staffIds.length > 0) {
    const { data: staff, error } = await supabase
      .from("profiles")
      .select("id,full_name")
      .in("id", staffIds);

    errors.activityStaff = getErrorMessage(error);

    for (const member of staff ?? []) {
      staffNames.set(member.id, member.full_name || "Staff member");
    }
  }

  const activities: ActivityItem[] = taskRows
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
    pendingCollections: pendingTaskCountResult.count,
    acceptedTasks: acceptedTaskCountResult.count,
    completedTasks: completedTaskCountResult.count,
    cancelledTasks: cancelledTaskCountResult.count,
    activitySeries,
    topProducts,
    counters,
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
