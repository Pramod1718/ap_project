
"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Html5Qrcode, Html5QrcodeSupportedFormats } from "html5-qrcode";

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

type ProductField = {
  name: keyof typeof initialForm;
  label: string;
  required?: boolean;
  type?: "text" | "number";
  step?: string;
  placeholder?: string;
  help?: string;
};

const productFields: ProductField[] = [
  { name: "name", label: "Product name", required: true, placeholder: "e.g. Whole wheat bread" },
  {
    name: "barcode",
    label: "Barcode",
    required: true,
    placeholder: "Enter the barcode as printed",
    help: "Enter the full code shown on the product packaging.",
  },
  { name: "brand", label: "Brand", placeholder: "Choose an existing brand or add a new one" },
  { name: "unit", label: "Unit", placeholder: "e.g. 500 g or 1 L" },
];

const inventoryFields: ProductField[] = [
  { name: "price", label: "Price (₹)", type: "number", required: true, step: "0.01", placeholder: "0.00" },
  { name: "stock_quantity", label: "Opening stock", type: "number", required: true, step: "1", placeholder: "0" },
];

const extraFields: ProductField[] = [
  { name: "gst_rate", label: "GST rate (%)", type: "number", step: "0.01", placeholder: "e.g. 5" },
  { name: "hsn_code", label: "HSN code", placeholder: "Optional" },
  { name: "gst_category", label: "GST category", placeholder: "Optional" },
  { name: "image_url", label: "Product image URL", placeholder: "https://..." },
];

export default function AddProductForm({ brands }: { brands: string[] }) {
  const router = useRouter();

  const [form, setForm] = useState(initialForm);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const scannerRef = useRef<Html5Qrcode | null>(null);

  useEffect(() => {
    if (!cameraOpen) return;
    let cancelled = false;
    let scanner: Html5Qrcode | null = null;

    async function startReader() {
      try {
        scanner = new Html5Qrcode("admin-product-barcode-reader", {
          formatsToSupport: [
            Html5QrcodeSupportedFormats.EAN_13,
            Html5QrcodeSupportedFormats.EAN_8,
            Html5QrcodeSupportedFormats.UPC_A,
            Html5QrcodeSupportedFormats.UPC_E,
            Html5QrcodeSupportedFormats.CODE_128,
            Html5QrcodeSupportedFormats.CODE_39,
            Html5QrcodeSupportedFormats.QR_CODE,
          ],
          verbose: false,
        });
        scannerRef.current = scanner;
        await scanner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 260, height: 120 } },
          (decoded) => {
            if (cancelled) return;
            updateField("barcode", decoded);
            setIsError(false);
            setMessage(`Barcode read successfully: ${decoded}`);
            setCameraOpen(false);
          },
          () => undefined,
        );
        if (cancelled && scanner.isScanning) await scanner.stop();
      } catch (error) {
        if (!cancelled) {
          console.error("Admin barcode camera error:", error);
          setCameraOpen(false);
          setIsError(true);
          setMessage("Camera could not start. Allow camera permission or enter the barcode manually.");
        }
      }
    }

    void startReader();
    return () => {
      cancelled = true;
      const activeScanner = scanner;
      if (activeScanner) {
        void (async () => {
          try {
            if (activeScanner.isScanning) await activeScanner.stop();
            await activeScanner.clear();
          } catch {}
          if (scannerRef.current === activeScanner) scannerRef.current = null;
        })();
      }
    };
  }, [cameraOpen]);

  function updateField(
    field: keyof typeof initialForm,
    value: string
  ) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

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
        Choose an existing brand or type a new one. Products with the same brand are automatically grouped together in the catalogue.
      </p>

      <form
        className="mt-6 grid gap-x-5 gap-y-4 sm:grid-cols-2"
        onSubmit={handleSubmit}
      >
        <h3 className="text-sm font-semibold text-[#355E3B] sm:col-span-2">
          Product details
        </h3>
        {productFields.map((field) => (
          <div key={field.name}>
            <label htmlFor={`product-${field.name}`} className="pm-field-label">
              {field.label}
              {field.required && <span aria-hidden="true"> *</span>}
            </label>
            <input
              id={`product-${field.name}`}
              name={field.name}
              type={field.type ?? "text"}
              inputMode={field.type === "number" ? "decimal" : undefined}
              required={field.required}
              min={field.type === "number" ? "0" : undefined}
              step={field.step}
              value={form[field.name]}
              placeholder={field.placeholder}
              list={field.name === "brand" ? "pocketmart-brand-options" : undefined}
              aria-describedby={field.name === "barcode" ? "product-barcode-help" : undefined}
              disabled={saving}
              onChange={(event) => updateField(field.name, event.target.value)}
              className="pm-field-control disabled:cursor-not-allowed disabled:opacity-60"
            />
            {field.name === "brand" && (
              <datalist id="pocketmart-brand-options">
                {brands.map((brand) => <option key={brand} value={brand} />)}
              </datalist>
            )}
            {field.name === "barcode" && (
              <div className="mt-3">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    setMessage("");
                    setIsError(false);
                    setCameraOpen((open) => !open);
                  }}
                  className="rounded-lg bg-[#355E3B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#173B2F] disabled:opacity-60"
                >
                  {cameraOpen ? "Stop barcode reader" : "Open barcode reader"}
                </button>
                <div className={`mt-3 overflow-hidden rounded-xl border border-[#B6A58A] ${cameraOpen ? "block" : "hidden"}`}>
                  <div id="admin-product-barcode-reader" className="w-full" />
                </div>
                <p className="mt-2 text-xs text-[#81897F]">Scan the product barcode. The decoded value will be entered into the barcode field above.</p>
              </div>
            )}
            {field.help && (
              <p id="product-barcode-help" className="pm-field-help">
                {field.help}
              </p>
            )}
          </div>
        ))}

        <h3 className="pt-2 text-sm font-semibold text-[#355E3B] sm:col-span-2">
          Price and stock
        </h3>
        {inventoryFields.map((field) => (
          <div key={field.name}>
            <label htmlFor={`product-${field.name}`} className="pm-field-label">
              {field.label}
              {field.required && <span aria-hidden="true"> *</span>}
            </label>
            <input
              id={`product-${field.name}`}
              name={field.name}
              type={field.type ?? "text"}
              inputMode="decimal"
              required={field.required}
              min="0"
              step={field.step}
              value={form[field.name]}
              placeholder={field.placeholder}
              disabled={saving}
              onChange={(event) => updateField(field.name, event.target.value)}
              className="pm-field-control disabled:cursor-not-allowed disabled:opacity-60"
            />
          </div>
        ))}

        <details className="rounded-xl border border-[#E8E4DA] bg-[#FBFAF7] p-4 sm:col-span-2">
          <summary className="min-h-10 cursor-pointer py-2 text-sm font-semibold text-[#355E3B] focus-visible:outline-offset-2">
            Optional product information
          </summary>
          <div className="mt-4 grid gap-x-5 gap-y-4 sm:grid-cols-2">
            {extraFields.map((field) => (
              <div key={field.name}>
                <label htmlFor={`product-${field.name}`} className="pm-field-label">
                  {field.label}
                </label>
                <input
                  id={`product-${field.name}`}
                  name={field.name}
                  type={field.type ?? "text"}
                  inputMode={field.type === "number" ? "decimal" : undefined}
                  min={field.type === "number" ? "0" : undefined}
                  max={field.name === "gst_rate" ? "100" : undefined}
                  step={field.step}
                  value={form[field.name]}
                  placeholder={field.placeholder}
                  disabled={saving}
                  onChange={(event) => updateField(field.name, event.target.value)}
                  className="pm-field-control disabled:cursor-not-allowed disabled:opacity-60"
                />
              </div>
            ))}
            <div className="sm:col-span-2">
              <label htmlFor="product-description" className="pm-field-label">
                Description
              </label>
              <textarea
                id="product-description"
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

        <div className="flex flex-wrap gap-3 sm:col-span-2">
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-[#355E3B] px-6 py-3 text-sm font-semibold text-white hover:bg-[#173B2F] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save product"}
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
            Clear form
          </button>
        </div>
      </form>
    </section>
  );
}
