import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import AdminDashboard, {
  type ActivityItem,
  type DashboardData,
  type InventoryItem,
  type OrderItem,
} from "./dashboard";

const dashboardTimeZone = "Asia/Kolkata";

export const instant = false;

export default async function AdminDashboardPage() {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    console.error("Admin dashboard could not load the current user:", userError);
  }

  const today = new Date();
  const [
    profileResult,
    customerCountResult,
    productCountResult,
    orderCountResult,
    pendingCountResult,
    recentOrdersResult,
    stockResult,
    acceptedActivityResult,
    collectedActivityResult,
  ] = await Promise.all([
    user
      ? supabase
          .from("profiles")
          .select("full_name")
          .eq("id", user.id)
          .maybeSingle()
      : Promise.resolve({ data: null, error: userError }),
    supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "customer"),
    supabase.from("products").select("id", { count: "exact", head: true }),
    supabase.from("bills").select("id", { count: "exact", head: true }),
    supabase
      .from("staff_tasks")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending"),
    supabase
      .from("bills")
      .select("id, bill_number, customer_id, total_amount, status, created_at")
      .order("created_at", { ascending: false })
      .limit(6),
    supabase
      .from("inventory")
      .select("product_id, stock_quantity, updated_at")
      .order("stock_quantity", { ascending: true })
      .limit(5),
    supabase
      .from("staff_tasks")
      .select(
        "id, assigned_staff_id, status, requested_at, accepted_at, collected_at"
      )
      .not("assigned_staff_id", "is", null)
      .not("accepted_at", "is", null)
      .in("status", ["accepted", "collected"])
      .order("accepted_at", { ascending: false, nullsFirst: false })
      .limit(30),
    supabase
      .from("staff_tasks")
      .select(
        "id, assigned_staff_id, status, requested_at, accepted_at, collected_at"
      )
      .not("assigned_staff_id", "is", null)
      .not("collected_at", "is", null)
      .eq("status", "collected")
      .order("collected_at", { ascending: false, nullsFirst: false })
      .limit(30),
  ]);

  const profileName = profileResult.data?.full_name?.trim();
  if (profileResult.error) {
    console.error("Admin dashboard profile query failed:", profileResult.error);
  }
  if (customerCountResult.error) {
    console.error("Admin dashboard customer query failed:", customerCountResult.error);
  }
  if (productCountResult.error) {
    console.error("Admin dashboard product query failed:", productCountResult.error);
  }
  if (orderCountResult.error) {
    console.error("Admin dashboard order query failed:", orderCountResult.error);
  }
  if (pendingCountResult.error) {
    console.error("Admin dashboard pending collection query failed:", pendingCountResult.error);
  }
  if (recentOrdersResult.error) {
    console.error("Admin dashboard recent orders query failed:", recentOrdersResult.error);
  }
  if (stockResult.error) {
    console.error("Admin dashboard inventory query failed:", stockResult.error);
  }
  if (acceptedActivityResult.error || collectedActivityResult.error) {
    console.error(
      "Admin dashboard staff activity query failed:",
      acceptedActivityResult.error ?? collectedActivityResult.error
    );
  }

  const recentOrders = (recentOrdersResult.data ?? []) as OrderItem[];
  const stockRows = (stockResult.data ?? []) as {
    product_id: string;
    stock_quantity: number;
    updated_at: string | null;
  }[];
  const acceptedActivityRows = (acceptedActivityResult.data ?? []) as {
    id: string;
    assigned_staff_id: string | null;
    status: string;
    requested_at: string;
    accepted_at: string | null;
    collected_at: string | null;
  }[];
  const collectedActivityRows = (collectedActivityResult.data ?? []) as typeof acceptedActivityRows;
  const activityRowsById = new Map(
    acceptedActivityRows.map((row) => [row.id, row])
  );
  collectedActivityRows.forEach((row) => activityRowsById.set(row.id, row));
  const activityRows = [...activityRowsById.values()];
  const relatedCustomerIds = [
    ...new Set(recentOrders.map((order) => order.customer_id).filter(Boolean)),
  ];
  const relatedProductIds = [...new Set(stockRows.map((row) => row.product_id))];
  const relatedStaffIds = [
    ...new Set(
      activityRows
        .map((row) => row.assigned_staff_id)
        .filter((id): id is string => Boolean(id))
    ),
  ];

  const [customersResult, productsResult, staffResult] = await Promise.all([
    relatedCustomerIds.length
      ? supabase
          .from("profiles")
          .select("id, full_name")
          .in("id", relatedCustomerIds)
      : Promise.resolve({ data: [], error: null }),
    relatedProductIds.length
      ? supabase
          .from("products")
          .select("id, name")
          .in("id", relatedProductIds)
      : Promise.resolve({ data: [], error: null }),
    relatedStaffIds.length
      ? supabase
          .from("profiles")
          .select("id, full_name")
          .in("id", relatedStaffIds)
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (customersResult.error) {
    console.error("Admin dashboard customer names query failed:", customersResult.error);
  }
  if (productsResult.error) {
    console.error("Admin dashboard product names query failed:", productsResult.error);
  }
  if (staffResult.error) {
    console.error("Admin dashboard staff names query failed:", staffResult.error);
  }

  const customers = new Map(
    (customersResult.data ?? []).map((profile) => [
      profile.id,
      profile.full_name || "Customer",
    ])
  );
  const products = new Map(
    (productsResult.data ?? []).map((product) => [product.id, product.name])
  );
  const staff = new Map(
    (staffResult.data ?? []).map((profile) => [
      profile.id,
      profile.full_name || "Staff member",
    ])
  );

  const orders: OrderItem[] = recentOrders.map((order) => ({
    ...order,
    customer_name: customers.get(order.customer_id) ?? "Customer",
  }));
  const inventory: InventoryItem[] = stockRows.map((row) => ({
    ...row,
    product_name: products.get(row.product_id) ?? "Product",
  }));
  const activities: ActivityItem[] = activityRows
    .map((row) => {
      const event =
        row.collected_at && row.status === "collected"
          ? { label: "Completed a collection", at: row.collected_at }
          : row.accepted_at
            ? { label: "Accepted a collection", at: row.accepted_at }
            : null;

      return event
        ? {
            id: row.id,
            staff_name: staff.get(row.assigned_staff_id ?? "") ?? "Staff member",
            label: event.label,
            at: event.at,
            timestamp: Date.parse(event.at),
          }
        : null;
    })
    .filter(
      (
        item
      ): item is ActivityItem & { timestamp: number } =>
        item !== null && Number.isFinite(item.timestamp)
    )
    .sort((left, right) => right.timestamp - left.timestamp)
    .slice(0, 5);

  const data: DashboardData = {
    adminName: profileName || "Administrator",
    adminProfileError: Boolean(profileResult.error),
    adminEmail: user?.email ?? "",
    currentDate: new Intl.DateTimeFormat("en-IN", {
      timeZone: dashboardTimeZone,
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(today),
    totalOrders: orderCountResult.error ? null : orderCountResult.count,
    totalCustomers: customerCountResult.error ? null : customerCountResult.count,
    pendingCollections: pendingCountResult.error
      ? null
      : pendingCountResult.count,
    totalProducts: productCountResult.error ? null : productCountResult.count,
    errors: {
      totalOrders: orderCountResult.error?.message ?? null,
      totalCustomers: customerCountResult.error?.message ?? null,
      pendingCollections: pendingCountResult.error?.message ?? null,
      totalProducts: productCountResult.error?.message ?? null,
      recentOrders: recentOrdersResult.error?.message ?? customersResult.error?.message ?? null,
      inventory: stockResult.error?.message ?? productsResult.error?.message ?? null,
      staffActivity:
        acceptedActivityResult.error?.message ??
        collectedActivityResult.error?.message ??
        staffResult.error?.message ??
        null,
    },
    orders,
    inventory,
    activities,
  };

  return <AdminDashboard data={data} />;
}
