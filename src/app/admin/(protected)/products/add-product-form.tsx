
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const initialForm = {
  name: "",
  barcode: "",
  brand: "",
  description: "",
  image_url: "",
  unit: "",
  price: "",
  stock_quantity: "0",
  gst_rate: "",
  hsn_code: "",
  gst_category: "",
};

export default function AddProductForm() {
  const router = useRouter();

  const [form, setForm] = useState(initialForm);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  function updateField(
    field: keyof typeof initialForm,
    value: string
  ) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  const fields = [
    { name: "name", label: "Product Name", required: true },
    { name: "barcode", label: "Barcode", required: true },
    { name: "brand", label: "Brand" },
    { name: "unit", label: "Unit (e.g. 500g, 1L)" },
    {
      name: "price",
      label: "Price (₹)",
      type: "number",
      required: true,
      step: "0.01",
    },
    {
      name: "stock_quantity",
      label: "Opening Stock Quantity",
      type: "number",
      required: true,
      step: "1",
    },
    {
      name: "gst_rate",
      label: "GST Rate (%)",
      type: "number",
      step: "0.01",
    },
    { name: "hsn_code", label: "HSN Code" },
    { name: "gst_category", label: "GST Category" },
    { name: "image_url", label: "Product Image URL" },
  ] as const;

  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setSaving(true);
    setMessage("");
    setIsError(false);

    try {
      const response = await fetch("/api/admin/products", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(form),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Could not save product.");
      }

      setMessage("Product and opening stock added successfully.");
      setForm(initialForm);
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
    <section className="rounded-2xl border border-[#E8E4DA] bg-white p-6 shadow-sm">
      <h2 className="text-xl font-semibold text-[#173B2F]">
        Add New Product
      </h2>

      <p className="mt-2 text-sm text-[#81897F]">
        Enter product details and its opening inventory quantity.
      </p>

      <form
        className="mt-6 grid gap-5 sm:grid-cols-2"
        onSubmit={handleSubmit}
      >
        {fields.map((field) => (
          <div key={field.name}>
            <label className="mb-2 block text-sm font-medium text-[#304539]">
              {field.label}
              {"required" in field && field.required && (
                <span className="text-red-600"> *</span>
              )}
            </label>

            <input
              type={"type" in field ? field.type : "text"}
              required={"required" in field && field.required}
              min={
                "type" in field && field.type === "number"
                  ? "0"
                  : undefined
              }
              step={"step" in field ? field.step : undefined}
              value={form[field.name]}
              disabled={saving}
              onChange={(event) =>
                updateField(field.name, event.target.value)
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
            placeholder="Enter product description..."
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

        <div className="flex flex-wrap gap-3 sm:col-span-2">
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-[#355E3B] px-6 py-3 text-sm font-semibold text-white hover:bg-[#173B2F] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? "Saving Product..." : "Save Product"}
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => {
              setForm(initialForm);
              setMessage("");
              setIsError(false);
            }}
            className="rounded-xl border border-[#DCD8CC] px-6 py-3 text-sm font-semibold text-[#536055] disabled:opacity-60"
          >
            Clear Form
          </button>
        </div>
      </form>
    </section>
  );
}
