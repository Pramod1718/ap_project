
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

const editableCoreFields = [
  ["name", "Product name", "text"],
  ["barcode", "Barcode", "text"],
  ["brand", "Brand", "text"],
  ["unit", "Unit", "text"],
  ["price", "Price (₹)", "number"],
  ["stock_quantity", "Stock quantity", "number"],
] as const satisfies readonly (readonly [keyof ProductForm, string, "text" | "number"])[];

const editableExtraFields = [
  ["gst_rate", "GST rate (%)", "number"],
  ["hsn_code", "HSN code", "text"],
  ["gst_category", "GST category", "text"],
  ["image_url", "Product image URL", "text"],
] as const satisfies readonly (readonly [keyof ProductForm, string, "text" | "number"])[];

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

  const groupedProducts = useMemo(() => {
    const groups = new Map<string, { key: string; brand: string; products: Product[] }>();

    for (const product of filteredProducts) {
      const brand = product.brand?.trim() || "Unbranded";
      const key = brand.toLocaleLowerCase();
      const existing = groups.get(key);
      if (existing) {
        existing.products.push(product);
      } else {
        groups.set(key, { key, brand, products: [product] });
      }
    }

    return [...groups.values()]
      .map((group) => ({
        ...group,
        products: [...group.products].sort((a, b) =>
          a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
        ),
        totalStock: group.products.reduce((total, product) => total + product.stock_quantity, 0),
      }))
      .sort((a, b) => a.brand.localeCompare(b.brand, undefined, { sensitivity: "base" }));
  }, [filteredProducts]);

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
            className="grid gap-x-5 gap-y-4 sm:grid-cols-2"
          >
            <h3 className="text-sm font-semibold text-[#355E3B] sm:col-span-2">
              Product details
            </h3>
            {editableCoreFields.map(([field, label, type]) => (
              <div key={field}>
                <label htmlFor={`edit-product-${field}`} className="pm-field-label">
                  {label}
                  {["name", "barcode", "price", "stock_quantity"].includes(field) && (
                    <span aria-hidden="true"> *</span>
                  )}
                </label>
                <input
                  id={`edit-product-${field}`}
                  name={field}
                  type={type}
                  inputMode={type === "number" ? "decimal" : undefined}
                  required={
                    field === "name" ||
                    field === "barcode" ||
                    field === "price" ||
                    field === "stock_quantity"
                  }
                  min={type === "number" ? "0" : undefined}
                  step={field === "stock_quantity" ? "1" : field === "price" ? "0.01" : undefined}
                  value={form[field]}
                  placeholder={field === "price" ? "0.00" : field === "stock_quantity" ? "0" : undefined}
                  disabled={saving}
                  onChange={(event) =>
                    updateField(field, event.target.value)
                  }
                  className="pm-field-control disabled:cursor-not-allowed disabled:opacity-60"
                />
              </div>
            ))}

            <details className="rounded-xl border border-[#E8E4DA] bg-[#FBFAF7] p-4 sm:col-span-2">
              <summary className="min-h-10 cursor-pointer py-2 text-sm font-semibold text-[#355E3B] focus-visible:outline-offset-2">
                Optional product information
              </summary>
              <div className="mt-4 grid gap-x-5 gap-y-4 sm:grid-cols-2">
                {editableExtraFields.map(([field, label, type]) => (
                  <div key={field}>
                    <label htmlFor={`edit-product-${field}`} className="pm-field-label">
                      {label}
                    </label>
                    <input
                      id={`edit-product-${field}`}
                      name={field}
                      type={type}
                      inputMode={type === "number" ? "decimal" : undefined}
                      min={type === "number" ? "0" : undefined}
                      max={field === "gst_rate" ? "100" : undefined}
                      step={field === "gst_rate" ? "0.01" : undefined}
                      value={form[field]}
                      placeholder={field === "gst_rate" ? "e.g. 5" : undefined}
                      disabled={saving}
                      onChange={(event) => updateField(field, event.target.value)}
                      className="pm-field-control disabled:cursor-not-allowed disabled:opacity-60"
                    />
                  </div>
                ))}
                <div className="sm:col-span-2">
                  <label htmlFor="edit-product-description" className="pm-field-label">
                    Description
                  </label>
                  <textarea
                    id="edit-product-description"
                    name="description"
                    rows={3}
                    value={form.description}
                    disabled={saving}
                    onChange={(event) => updateField("description", event.target.value)}
                    className="pm-field-control min-h-24 disabled:cursor-not-allowed disabled:opacity-60"
                    placeholder="Add a short product description"
                  />
                </div>
              </div>
            </details>

            {message && (
              <div
                role="status"
                className={`rounded-xl p-3 text-sm sm:col-span-2 ${
                  isError
                    ? "border border-[#E8C5BD] bg-[#FFF1ED] text-[#7E3327]"
                    : "border border-[#BDD2BE] bg-[#EDF5ED] text-[#265335]"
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
                {saving ? "Saving..." : "Save changes"}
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
        <label htmlFor="product-search" className="sr-only">
          Search products by name, barcode or brand
        </label>
        <input
          id="product-search"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search by product name, barcode or brand..."
          className="pm-field-control bg-white sm:max-w-md"
        />

        <p className="mt-2 text-xs text-[#81897F]" role="status" aria-live="polite">
          Showing {filteredProducts.length} of {products.length} products
        </p>
      </div>

      <div className="space-y-3">
        {groupedProducts.map((group, index) => (
          <details
            key={group.key}
            className="group overflow-hidden rounded-2xl border border-[#E8E4DA] bg-white shadow-sm"
            open={index === 0}
          >
            <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 px-5 py-4 hover:bg-[#FBFAF7] [&::-webkit-details-marker]:hidden">
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#EAF0E8] text-sm font-bold text-[#355E3B]">
                  {group.brand.slice(0, 1).toUpperCase()}
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-[#173B2F]">{group.brand}</span>
                  <span className="mt-1 block text-xs text-[#81897F]">{group.products.length} {group.products.length === 1 ? "product" : "products"} · {group.totalStock} units in stock</span>
                </span>
              </div>
              <span className="flex items-center gap-3 text-xs font-semibold text-[#536055]">
                <span className="rounded-full bg-[#F2F0E8] px-3 py-1.5">{group.products.length} SKUs</span>
                <span aria-hidden="true" className="text-lg transition-transform group-open:rotate-180">⌄</span>
              </span>
            </summary>
            <div className="overflow-x-auto border-t border-[#EEEAE0]">
              <table className="w-full min-w-[980px] text-left text-sm">
                <thead className="bg-[#F8F7F2] text-xs text-[#536055]">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Product</th>
                    <th className="px-5 py-3 font-semibold">Barcode</th>
                    <th className="px-5 py-3 font-semibold">Unit</th>
                    <th className="px-5 py-3 font-semibold">Price</th>
                    <th className="px-5 py-3 font-semibold">Stock</th>
                    <th className="px-5 py-3 font-semibold">GST</th>
                    <th className="px-5 py-3 font-semibold">GST Status</th>
                    <th className="px-5 py-3 font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0EEE8]">
                  {group.products.map((product) => (
                    <tr key={product.id} className="hover:bg-[#FBFAF7]">
                      <td className="px-5 py-4">
                        <p className="font-semibold text-[#304539]">{product.name}</p>
                        <p className="mt-1 max-w-xs truncate text-xs text-[#899187]">{product.description || "No description"}</p>
                      </td>
                      <td className="px-5 py-4 font-mono text-xs text-[#536055]">{product.barcode}</td>
                      <td className="px-5 py-4 text-[#536055]">{product.unit || "—"}</td>
                      <td className="px-5 py-4 font-semibold text-[#173B2F]">
                        {product.price === null ? "—" : `₹${Number(product.price).toFixed(2)}`}
                      </td>
                      <td className="px-5 py-4">
                        <span className={`rounded-full px-3 py-1 text-xs font-medium ${product.stock_quantity <= 5 ? "bg-red-50 text-red-700" : "bg-[#E5EFE3] text-[#355E3B]"}`}>
                          {product.stock_quantity}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-[#536055]">{product.gst_rate === null ? "—" : `${product.gst_rate}%`}</td>
                      <td className="px-5 py-4">
                        <span className="rounded-full bg-[#F5F1E7] px-3 py-1 text-xs capitalize text-[#806B43]">{product.gst_verification_status}</span>
                      </td>
                      <td className="px-5 py-4">
                        <button
                          type="button"
                          onClick={() => startEditing(product)}
                          aria-label={`Edit ${product.name}`}
                          className="rounded-lg bg-[#355E3B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#173B2F]"
                        >
                          Edit
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        ))}
        {groupedProducts.length === 0 && (
          <div className="rounded-2xl border border-[#E8E4DA] bg-white px-5 py-12 text-center text-sm text-[#81897F]">
            No matching products found.
          </div>
        )}
      </div>
    </section>
  );
}
