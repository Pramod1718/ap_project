"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Html5Qrcode, Html5QrcodeSupportedFormats } from "html5-qrcode";

type Department = { id: string; name: string };

const initialForm = {
  name: "", brand: "", category: "", department_id: "",
  barcode_start: "PM0001", barcode_end: "PM0050",
  manufacturer_barcode: "", description: "", image_url: "", unit: "",
  price: "", gst_rate: "", hsn_code: "", gst_category: "",
};

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className="pm-field-label">{label}</span>{children}</label>;
}

export default function AddProductForm({ departments }: { departments: Department[] }) {
  const router = useRouter();
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const [form, setForm] = useState(initialForm);
  const [saving, setSaving] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  const update = (key: keyof typeof initialForm, value: string) =>
    setForm((current) => ({ ...current, [key]: value }));

  useEffect(() => {
    if (!cameraOpen) return;

    let cancelled = false;
    let scanner: Html5Qrcode | null = null;

    async function startReader() {
      try {
        // The reader element is visible before html5-qrcode measures it.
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
            update("manufacturer_barcode", decoded);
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

  async function stopBarcodeCamera() {
    setCameraOpen(false);
  }

  function startBarcodeCamera() {
    setMessage("");
    setIsError(false);
    setCameraOpen(true);
  }

  const startNumber = Number(/(\d+)$/.exec(form.barcode_start)?.[1] ?? NaN);
  const endNumber = Number(/(\d+)$/.exec(form.barcode_end)?.[1] ?? NaN);
  const prefixStart = /^(.*?)(\d+)$/.exec(form.barcode_start);
  const prefixEnd = /^(.*?)(\d+)$/.exec(form.barcode_end);
  const validRange = Boolean(
    prefixStart && prefixEnd && prefixStart[1] === prefixEnd[1] &&
    prefixStart[2].length === prefixEnd[2].length &&
    Number.isInteger(startNumber) && endNumber >= startNumber &&
    endNumber - startNumber < 1000
  );
  const itemCount = validRange ? endNumber - startNumber + 1 : 0;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!validRange) {
      setIsError(true);
      setMessage("Enter a valid range, for example PM0001 to PM0050 (maximum 1000 items).");
      return;
    }
    setSaving(true);
    setMessage("");
    setIsError(false);
    try {
      const response = await fetch("/api/admin/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save products.");
      setMessage(result.message || "Products added successfully.");
      setForm({ ...initialForm, department_id: form.department_id });
      router.refresh();
    } catch (error) {
      setIsError(true);
      setMessage(error instanceof Error ? error.message : "Something went wrong.");
    } finally {
      setSaving(false);
    }
  }

  const control = "pm-field-control";
  return (
    <section className="rounded-2xl border border-[#E8E4DA] bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-5">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#A68A45]">Inventory setup</p>
        <h2 className="mt-1 text-xl font-bold text-[#173B2F]">Add individually barcoded product</h2>
        <p className="mt-1 text-sm text-[#81897F]">Enter product details once. PocketMart creates one inventory record for every barcode in the range.</p>
      </div>

      <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
        <Field label="Section">
          <select required value={form.department_id} onChange={(e) => update("department_id", e.target.value)} className={control}>
            <option value="">Choose a section</option>
            {departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}
          </select>
        </Field>
        <Field label="Category">
          <input required value={form.category} onChange={(e) => update("category", e.target.value)} placeholder="e.g. Peanut Butter" className={control}/>
        </Field>
        <Field label="Product name">
          <input required value={form.name} onChange={(e) => update("name", e.target.value)} placeholder="e.g. Classic Peanut Butter" className={control}/>
        </Field>
        <Field label="Brand">
          <input value={form.brand} onChange={(e) => update("brand", e.target.value)} placeholder="e.g. Pintola" className={control}/>
        </Field>
        <Field label="Pack size">
          <input value={form.unit} onChange={(e) => update("unit", e.target.value)} placeholder="e.g. 1 kg" className={control}/>
        </Field>
        <Field label="Price per item (₹)">
          <input required type="number" min="0" step="0.01" value={form.price} onChange={(e) => update("price", e.target.value)} placeholder="e.g. 399" className={control}/>
        </Field>

        <div className="sm:col-span-2 rounded-xl border border-[#E8E4DA] bg-[#FBFAF7] p-4">
          <h3 className="text-sm font-bold text-[#173B2F]">Unique barcode range</h3>
          <p className="mt-1 text-xs text-[#73766E]">Choose the first and last internal barcode. Each item receives one unique code.</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="First barcode">
              <input required value={form.barcode_start} onChange={(e) => update("barcode_start", e.target.value.toUpperCase())} placeholder="PM0001" className={control}/>
            </Field>
            <Field label="Last barcode">
              <input required value={form.barcode_end} onChange={(e) => update("barcode_end", e.target.value.toUpperCase())} placeholder="PM0050" className={control}/>
            </Field>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#EAF1E8] px-3 py-3">
            <span className="text-sm font-semibold text-[#355E3B]">Automatic opening stock</span>
            <strong className="text-lg text-[#173B2F]">{itemCount} units</strong>
          </div>
          {!validRange && <p className="mt-2 text-xs text-red-700">Use the same prefix and number length, such as PM0001 to PM0050.</p>}
        </div>

        <div className="sm:col-span-2 rounded-xl border border-[#E8E4DA] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#173B2F]">Manufacturer barcode (optional)</h3>
              <p className="mt-1 text-xs text-[#73766E]">Use the camera to read the barcode printed on the original packaging.</p>
            </div>
            <button type="button" onClick={() => cameraOpen ? void stopBarcodeCamera() : void startBarcodeCamera()} className="rounded-lg bg-[#355E3B] px-4 py-2 text-sm font-semibold text-white">
              {cameraOpen ? "Stop camera" : "Open barcode reader"}
            </button>
          </div>
          <input value={form.manufacturer_barcode} onChange={(e) => update("manufacturer_barcode", e.target.value)} placeholder="Scan or type the manufacturer's barcode" className={`${control} mt-3`}/>
          <div className={`mt-3 overflow-hidden rounded-lg border border-[#B6A58A] ${cameraOpen ? "block" : "hidden"}`}><div id="admin-product-barcode-reader" className="w-full"/></div>
        </div>

        <details className="sm:col-span-2 rounded-xl border border-[#E8E4DA] bg-[#FBFAF7] p-4">
          <summary className="cursor-pointer text-sm font-semibold text-[#355E3B]">Optional product information</summary>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="GST rate (%)"><input type="number" min="0" max="100" step="0.01" value={form.gst_rate} onChange={(e) => update("gst_rate", e.target.value)} className={control}/></Field>
            <Field label="HSN code"><input value={form.hsn_code} onChange={(e) => update("hsn_code", e.target.value)} className={control}/></Field>
            <Field label="GST category"><input value={form.gst_category} onChange={(e) => update("gst_category", e.target.value)} className={control}/></Field>
            <Field label="Image URL"><input type="url" value={form.image_url} onChange={(e) => update("image_url", e.target.value)} placeholder="https://" className={control}/></Field>
            <Field label="Description"><textarea rows={2} value={form.description} onChange={(e) => update("description", e.target.value)} className={control}/></Field>
          </div>
        </details>

        {message && <div role="status" className={`sm:col-span-2 rounded-xl border p-3 text-sm ${isError ? "border-red-200 bg-red-50 text-red-700" : "border-green-200 bg-green-50 text-green-800"}`}>{message}</div>}
        <div className="sm:col-span-2 flex flex-wrap gap-3">
          <button type="submit" disabled={saving || !validRange} className="rounded-xl bg-[#355E3B] px-6 py-3 text-sm font-bold text-white hover:bg-[#173B2F] disabled:opacity-50">{saving ? "Saving items..." : `Add ${itemCount} individually barcoded items`}</button>
          <button type="button" disabled={saving} onClick={() => { setForm({ ...initialForm, department_id: form.department_id }); setMessage(""); }} className="rounded-xl border border-[#DCD8CC] px-5 py-3 text-sm font-semibold text-[#536055]">Clear</button>
        </div>
      </form>
    </section>
  );
}
