
"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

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

type ProductForm = {
  name: string;
  barcode: string;
  brand: string;
  description: string;
  image_url: string;
  unit: string;
  price: string;
  gst_rate: string;
  hsn_code: string;
  gst_category: string;
  stock_quantity: string;
};

function createForm(product: Product): ProductForm {
  return {
    name: product.name,
    barcode: product.barcode,
    brand: product.brand ?? "",
    description: product.description ?? "",
    image_url: product.image_url ?? "",
    unit: product.unit ?? "",
    price: product.price === null ? "" : String(product.price),
    gst_rate:
      product.gst_rate === null ? "" : String(product.gst_rate),
    hsn_code: product.hsn_code ?? "",
    gst_category: product.gst_category ?? "",
    stock_quantity: String(product.stock_quantity),
  };
}

export default function ProductTable({
  products,
}: {
  products: Product[];
}) {
  const router = useRouter();

  const [search, setSearch] = useState("");
  const [editingProduct, setEditingProduct] =
    useState<Product | null>(null);
  const [form, setForm] = useState<ProductForm | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return products;

    return products.filter((product) =>
      [
        product.name,
        product.barcode,
        product.brand ?? "",
      ].some((value) => value.toLowerCase().includes(query))
    );
  }, [products, search]);

  function startEditing(product: Product) {
    setEditingProduct(product);
    setForm(createForm(product));
    setMessage("");
    setIsError(false);
  }

  function cancelEditing() {
    setEditingProduct(null);
    setForm(null);
    setMessage("");
    setIsError(false);
  }

  function updateField(
    field: keyof ProductForm,
    value: string
  ) {
    setForm((previous) =>
      previous ? { ...previous, [field]: value } : previous
    );
  }

  async function saveProduct(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!editingProduct || !form) return;

    setSaving(true);
    setMessage("");
    setIsError(false);

    try {
      const response = await fetch("/api/admin/products", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          id: editingProduct.id,
          ...form,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Could not update product.");
      }

      setMessage("Product and inventory updated successfully.");
      setEditingProduct(null);
      setForm(null);
      router.refresh();
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Something went wrong."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section>
      {editingProduct && form && (
        <div className="mb-7 rounded-2xl border border-[#DCD8CC] bg-white p-6 shadow-sm">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold text-[#173B2F]">
                Edit Product
              </h2>
              <p className="mt-1 text-sm text-[#81897F]">
                Update product information and inventory.
              </p>
            </div>

            <button
              type="button"
              onClick={cancelEditing}
              disabled={saving}
              className="rounded-lg border border-[#DCD8CC] px-4 py-2 text-sm text-[#536055] disabled:opacity-50"
            >
              Cancel
            </button>
          </div>

          <form
            onSubmit={saveProduct}
            className="grid gap-5 sm:grid-cols-2"
          >
            {(
              [
                ["name", "Product Name"],
                ["barcode", "Barcode"],
                ["brand", "Brand"],
                ["unit", "Unit"],
                ["price", "Price (₹)"],
                ["gst_rate", "GST Rate (%)"],
                ["hsn_code", "HSN Code"],
                ["gst_category", "GST Category"],
                ["image_url", "Product Image URL"],
                ["stock_quantity", "Stock Quantity"],
              ] as const
            ).map(([field, label]) => (
              <div key={field}>
                <label className="mb-2 block text-sm font-medium text-[#304539]">
                  {label}
                </label>

                <input
                  type={
                    field === "price" ||
                    field === "gst_rate" ||
                    field === "stock_quantity"
                      ? "number"
                      : "text"
                  }
                  required={
                    field === "name" ||
                    field === "barcode" ||
                    field === "price" ||
                    field === "stock_quantity"
                  }
                  min={
                    field === "price" ||
                    field === "gst_rate" ||
                    field === "stock_quantity"
                      ? "0"
                      : undefined
                  }
                  max={field === "gst_rate" ? "100" : undefined}
                  step={
                    field === "stock_quantity"
                      ? "1"
                      : field === "price" || field === "gst_rate"
                        ? "0.01"
                        : undefined
                  }
                  value={form[field]}
                  disabled={saving}
                  onChange={(event) =>
                    updateField(field, event.target.value)
                  }
                  className="w-full rounded-xl border border-[#DCD8CC] bg-[#FDFCF9] px-4 py-3 text-sm outline-none focus:border-[#355E3B] disabled:opacity-60"
                />
              </div>
            ))}

            <div className="sm:col-span-2">
              <label className="mb-2 block text-sm font-medium text-[#304539]">
                Description
              </label>

              <textarea
                rows={3}
                value={form.description}
                disabled={saving}
                onChange={(event) =>
                  updateField("description", event.target.value)
                }
                className="w-full rounded-xl border border-[#DCD8CC] bg-[#FDFCF9] px-4 py-3 text-sm outline-none focus:border-[#355E3B] disabled:opacity-60"
              />
            </div>

            {message && (
              <div
                role="status"
                className={`rounded-xl p-3 text-sm sm:col-span-2 ${
                  isError
                    ? "border border-red-200 bg-red-50 text-red-700"
                    : "border border-green-200 bg-green-50 text-green-800"
                }`}
              >
                {message}
              </div>
            )}

            <div className="flex gap-3 sm:col-span-2">
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-[#355E3B] px-6 py-3 text-sm font-semibold text-white hover:bg-[#173B2F] disabled:opacity-60"
              >
                {saving ? "Saving..." : "Save Changes"}
              </button>

              <button
                type="button"
                disabled={saving}
                onClick={cancelEditing}
                className="rounded-xl border border-[#DCD8CC] px-6 py-3 text-sm font-semibold text-[#536055] disabled:opacity-60"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="mb-5">
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search by product name, barcode or brand..."
          className="w-full rounded-xl border border-[#DCD8CC] bg-white px-4 py-3 text-sm text-[#26372D] outline-none focus:border-[#355E3B] sm:max-w-md"
        />

        <p className="mt-2 text-xs text-[#81897F]">
          Showing {filteredProducts.length} of {products.length} products
        </p>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#E8E4DA] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1100px] text-left text-sm">
            <thead className="bg-[#F2F0E8] text-xs text-[#536055]">
              <tr>
                <th className="px-5 py-4 font-semibold">Product</th>
                <th className="px-5 py-4 font-semibold">Barcode</th>
                <th className="px-5 py-4 font-semibold">Brand</th>
                <th className="px-5 py-4 font-semibold">Unit</th>
                <th className="px-5 py-4 font-semibold">Price</th>
                <th className="px-5 py-4 font-semibold">Stock</th>
                <th className="px-5 py-4 font-semibold">GST</th>
                <th className="px-5 py-4 font-semibold">GST Status</th>
                <th className="px-5 py-4 font-semibold">Action</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-[#F0EEE8]">
              {filteredProducts.map((product) => (
                <tr key={product.id} className="hover:bg-[#FBFAF7]">
                  <td className="px-5 py-4">
                    <p className="font-semibold text-[#304539]">
                      {product.name}
                    </p>
                    <p className="mt-1 max-w-xs truncate text-xs text-[#899187]">
                      {product.description || "No description"}
                    </p>
                  </td>

                  <td className="px-5 py-4 font-mono text-xs text-[#536055]">
                    {product.barcode}
                  </td>

                  <td className="px-5 py-4 text-[#536055]">
                    {product.brand || "—"}
                  </td>

                  <td className="px-5 py-4 text-[#536055]">
                    {product.unit || "—"}
                  </td>

                  <td className="px-5 py-4 font-semibold text-[#173B2F]">
                    {product.price === null
                      ? "—"
                      : `₹${Number(product.price).toFixed(2)}`}
                  </td>

                  <td className="px-5 py-4">
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-medium ${
                        product.stock_quantity <= 5
                          ? "bg-red-50 text-red-700"
                          : "bg-[#E5EFE3] text-[#355E3B]"
                      }`}
                    >
                      {product.stock_quantity}
                    </span>
                  </td>

                  <td className="px-5 py-4 text-[#536055]">
                    {product.gst_rate === null
                      ? "—"
                      : `${product.gst_rate}%`}
                  </td>

                  <td className="px-5 py-4">
                    <span className="rounded-full bg-[#F5F1E7] px-3 py-1 text-xs capitalize text-[#806B43]">
                      {product.gst_verification_status}
                    </span>
                  </td>

                  <td className="px-5 py-4">
                    <button
                      type="button"
                      onClick={() => startEditing(product)}
                      className="rounded-lg bg-[#355E3B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#173B2F]"
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))}

              {filteredProducts.length === 0 && (
                <tr>
                  <td
                    colSpan={9}
                    className="px-5 py-10 text-center text-sm text-[#81897F]"
                  >
                    No matching products found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
