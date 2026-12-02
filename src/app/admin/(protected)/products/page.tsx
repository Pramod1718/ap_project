
import { Suspense } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { TableSkeleton } from "@/components/ui/skeleton";
import ProductTable from "./product-table";
import AddProductForm from "./add-product-form";

export const instant = false;

type Product = {
  id: string;
  barcode: string;
  name: string;
  brand: string | null;
  description: string | null;
  image_url: string | null;
  unit: string | null;
  price: number | null;
  gst_rate: number | null;
  hsn_code: string | null;
  gst_category: string | null;
  gst_verification_status: string;
  stock_quantity: number;
};

async function ProductsContent() {
  const supabase = await createClient();

  const [
    { data: products, error: productsError },
    { data: inventory, error: inventoryError },
  ] = await Promise.all([
    supabase
      .from("products")
      .select(
        "id, barcode, name, brand, description, image_url, unit, price, gst_rate, hsn_code, gst_category, gst_verification_status"
      )
      .order("created_at", { ascending: false }),

    supabase
      .from("inventory")
      .select("product_id, stock_quantity"),
  ]);

  const error = productsError || inventoryError;

  const stockMap = new Map(
    (inventory ?? []).map((item) => [
      item.product_id,
      item.stock_quantity,
    ])
  );

  const productList: Product[] = (products ?? []).map((product) => ({
    ...product,
    stock_quantity: stockMap.get(product.id) ?? 0,
  }));

  const brands = [...new Set(
    productList
      .map((product) => product.brand?.trim())
      .filter((brand): brand is string => Boolean(brand))
  )].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));

  return (
    <main className="min-h-screen bg-[#F7F5EE] px-4 py-6 text-[#26372D] sm:px-7 lg:px-10">
      <div className="mx-auto max-w-[1500px]">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link
              href="/admin/dashboard"
              className="text-xs font-medium text-[#66806B] hover:text-[#173B2F]"
            >
              ← Back to Dashboard
            </Link>

            <h1 className="mt-3 text-3xl font-bold text-[#173B2F]">
              Product Catalogue
            </h1>

            <p className="mt-2 text-sm text-[#81897F]">
              Manage products, pricing, GST and inventory.
            </p>
          </div>

          <div className="rounded-xl border border-[#DCD8CC] bg-white px-4 py-3">
            <p className="text-xs text-[#81897F]">Total Products</p>
            <p className="mt-1 text-2xl font-semibold text-[#173B2F]">
              {productList.length}
            </p>
          </div>
        </header>

        <div className="mb-8">
          <AddProductForm brands={brands} />
        </div>

        {error ? (
          <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
            Could not load products: {error.message}
          </div>
        ) : productList.length === 0 ? (
          <div className="rounded-2xl border border-[#E8E4DA] bg-white p-10 text-center">
            <h2 className="text-lg font-semibold text-[#173B2F]">
              No products found
            </h2>
            <p className="mt-2 text-sm text-[#81897F]">
              Your product catalogue is currently empty.
            </p>
          </div>
        ) : (
          <ProductTable products={productList} />
        )}

        <footer className="mt-6 text-xs text-[#899187]">
          PocketMart Admin · Product Catalogue
        </footer>
      </div>
    </main>
  );
}

export default function ProductsPage() {
  return (
    <Suspense
      fallback={<TableSkeleton label="Loading product catalogue" />}
    >
      <ProductsContent />
    </Suspense>
  );
}
