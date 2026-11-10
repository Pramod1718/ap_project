
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Html5Qrcode,
  Html5QrcodeSupportedFormats,
} from "html5-qrcode";
import { createClient } from "@/lib/supabase/client";

type Product = {
  id: string;
  barcode: string;
  name: string;
  brand: string | null;
  description: string | null;
  image_url: string | null;
  unit: string | null;
};

export default function ScanPage() {
  const router = useRouter();

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const processingRef = useRef(false);

  const [accessReady, setAccessReady] = useState(false);
  const [sessionCode, setSessionCode] = useState("");
  const [scanning, setScanning] = useState(false);
  const [loading, setLoading] = useState(false);
  const [product, setProduct] = useState<Product | null>(null);
  const [message, setMessage] = useState("");

  // Check login and active shopping session.
  useEffect(() => {
    let cancelled = false;

    async function checkAccess() {
      const supabase = createClient();

      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (cancelled) return;

      if (authError || !authData.user) {
        router.replace("/login");
        return;
      }

      const { data: session, error: sessionError } = await supabase
        .from("shopping_sessions")
        .select("id, session_code")
        .eq("customer_id", authData.user.id)
        .eq("status", "active")
        .order("started_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (cancelled) return;

      if (sessionError || !session) {
        router.replace("/customer/dashboard");
        return;
      }

      setSessionCode(session.session_code);
      setAccessReady(true);
    }

    checkAccess();

    return () => {
      cancelled = true;
    };
  }, [router]);

  // Look up a scanned barcode in Supabase.
  const findProduct = useCallback(async (barcode: string) => {
    setLoading(true);
    setMessage("");
    setProduct(null);

    try {
      const supabase = createClient();

      const { data, error } = await supabase
        .from("products")
        .select(
          "id, barcode, name, brand, description, image_url, unit"
        )
        .eq("barcode", barcode)
        .maybeSingle();

      if (error) {
        console.error("Product lookup error:", error);
        setMessage("Could not search for this product. Please try again.");
        return;
      }

      if (!data) {
        setMessage(`No product found for barcode ${barcode}.`);
        return;
      }

      setProduct(data as Product);
    } catch (error) {
      console.error("Unexpected product lookup error:", error);
      setMessage("Something went wrong while searching for the product.");
    } finally {
      setLoading(false);
    }
  }, []);

  // Stop the camera scanner.
  const stopScanner = useCallback(async () => {
    const scanner = scannerRef.current;

    if (!scanner) {
      setScanning(false);
      return;
    }

    try {
      if (scanner.isScanning) {
        await scanner.stop();
      }
    } catch (error) {
      console.error("Scanner stop error:", error);
    }

    try {
      scanner.clear();
    } catch (error) {
      console.error("Scanner clear error:", error);
    }

    scannerRef.current = null;
    setScanning(false);
  }, []);

  // Start the phone camera.
  const startScanner = useCallback(async () => {
    if (scannerRef.current || scanning) return;

    setMessage("");
    setProduct(null);
    processingRef.current = false;

    try {
      const scanner = new Html5Qrcode("pocketmart-reader", {
        formatsToSupport: [
          Html5QrcodeSupportedFormats.EAN_13,
          Html5QrcodeSupportedFormats.EAN_8,
          Html5QrcodeSupportedFormats.UPC_A,
          Html5QrcodeSupportedFormats.UPC_E,
          Html5QrcodeSupportedFormats.CODE_128,
          Html5QrcodeSupportedFormats.CODE_39,
        ],
        verbose: false,
      });

      scannerRef.current = scanner;

      await scanner.start(
        { facingMode: "environment" },
        {
          fps: 10,
          qrbox: { width: 260, height: 150 },
          aspectRatio: 1.5,
        },
        async (decodedText) => {
          if (processingRef.current) return;

          processingRef.current = true;

          await stopScanner();

          const barcode = decodedText.trim();
          await findProduct(barcode);
        },
        () => {
          // Ignore temporary camera decode failures.
        }
      );

      setScanning(true);
    } catch (error) {
      console.error("Camera start error:", error);

      scannerRef.current = null;
      setScanning(false);

      setMessage(
        "Unable to start the camera. Allow camera permission and open PocketMart using its secure HTTPS link."
      );
    }
  }, [findProduct, scanning, stopScanner]);

  // Clean up the camera when leaving the page.
  useEffect(() => {
    return () => {
      const scanner = scannerRef.current;

      if (scanner) {
        if (scanner.isScanning) {
          void scanner.stop().catch(console.error);
        }
        scanner.clear();
        scannerRef.current = null;
      }
    };
  }, []);

  async function handleScanAgain() {
    setProduct(null);
    setMessage("");
    await startScanner();
  }

  function handleBack() {
    void stopScanner();
    router.push("/customer/dashboard");
  }

  if (!accessReady) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-[#F7F5EE]">
        <p className="text-[#173B2F] font-medium">
          Checking your shopping session...
        </p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#F7F5EE] px-4 py-8">
      <div className="mx-auto max-w-2xl">
        <button
          onClick={handleBack}
          className="mb-6 text-sm font-semibold text-[#355E3B] hover:text-[#173B2F]"
        >
          ← Back to Dashboard
        </button>

        <section className="rounded-3xl border border-[#B6A58A]/40 bg-white p-6 shadow-sm sm:p-8">
          <div className="mb-6 text-center">
            <p className="text-sm font-semibold uppercase tracking-wider text-[#A68A45]">
              PocketMart
            </p>

            <h1 className="mt-2 text-3xl font-bold text-[#173B2F]">
              Scan Your Product
            </h1>

            <p className="mt-2 text-sm text-gray-600">
              Scan a product barcode to view its details.
            </p>

            <p className="mt-4 inline-block rounded-full bg-[#F7F5EE] px-4 py-2 text-sm font-semibold text-[#355E3B]">
              Shopping ID: {sessionCode}
            </p>
          </div>

          <div
            id="pocketmart-reader"
            className="min-h-[180px] w-full overflow-hidden rounded-2xl border border-[#B6A58A]/50 bg-[#F7F5EE]"
          />

          {!scanning && !product && (
            <button
              onClick={startScanner}
              className="mt-5 w-full rounded-full bg-[#355E3B] px-6 py-4 font-semibold text-white transition hover:bg-[#173B2F]"
            >
              Start Camera Scanner
            </button>
          )}

          {scanning && (
            <button
              onClick={() => void stopScanner()}
              className="mt-5 w-full rounded-full border border-[#B6A58A] px-6 py-4 font-semibold text-[#173B2F] transition hover:bg-[#F7F5EE]"
            >
              Stop Scanner
            </button>
          )}

          {loading && (
            <p className="mt-5 text-center font-medium text-[#355E3B]">
              Searching for product...
            </p>
          )}

          {message && (
            <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-center text-sm text-red-700">
              {message}
            </div>
          )}

          {product && (
            <div className="mt-7 rounded-2xl border border-[#B6A58A]/50 bg-[#F7F5EE] p-5">
              <p className="mb-4 text-sm font-semibold uppercase tracking-wider text-[#A68A45]">
                Product Found
              </p>

              {product.image_url && (
                <img
                  src={product.image_url}
                  alt={product.name}
                  className="mx-auto mb-5 max-h-48 rounded-xl object-contain"
                />
              )}

              <h2 className="text-2xl font-bold text-[#173B2F]">
                {product.name}
              </h2>

              {product.brand && (
                <p className="mt-1 text-gray-600">
                  Brand: {product.brand}
                </p>
              )}

              {product.description && (
                <p className="mt-3 text-sm leading-6 text-gray-700">
                  {product.description}
                </p>
              )}

              {product.unit && (
                <p className="mt-2 text-sm text-gray-600">
                  Unit: {product.unit}
                </p>
              )}

              <p className="mt-3 text-xs text-gray-500">
                Barcode: {product.barcode}
              </p>

              <button
                onClick={handleScanAgain}
                className="mt-6 w-full rounded-full bg-[#355E3B] px-6 py-3 font-semibold text-white transition hover:bg-[#173B2F]"
              >
                Scan Another Product
              </button>
            </div>
          )}
        </section>

        <p className="mt-5 text-center text-sm text-gray-500">
          Scan. Select. Collect.
        </p>
      </div>
    </main>
  );
}
