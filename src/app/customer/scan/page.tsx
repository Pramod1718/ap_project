
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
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
  price: number;
};

type CartItem = {
  id: string;
  quantity: number;
  products: {
    id: string;
    name: string;
    price: number;
    image_url: string | null;
    unit: string | null;
  } | null;
};

export default function ScanPage() {
  const router = useRouter();

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const processingRef = useRef(false);
  const requestCollectionInFlightRef = useRef(false);
  const collectionSubmissionLockedRef = useRef(false);

  const [accessReady, setAccessReady] = useState(false);
  const [sessionId, setSessionId] = useState("");
  const [sessionCode, setSessionCode] = useState("");
  const [scanning, setScanning] = useState(false);
  const [loading, setLoading] = useState(false);
  const [product, setProduct] = useState<Product | null>(null);
  const [message, setMessage] = useState("");

  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartLoading, setCartLoading] = useState(false);
  const [cartBusy, setCartBusy] = useState(false);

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

      setSessionId(session.id);
      setSessionCode(session.session_code);
      setAccessReady(true);
    }

    checkAccess();

    return () => {
      cancelled = true;
    };
  }, [router]);

  // Load the current shopping session's cart.
  const loadCart = useCallback(async () => {
    if (!sessionId) {
      return {
        success: false,
        items: [] as CartItem[],
        message: "Could not identify your active shopping session.",
      };
    }

    setCartLoading(true);

    try {
      const supabase = createClient();

      const { data, error } = await supabase
        .from("shopping_cart_items")
        .select(`
          id,
          quantity,
          products (
            id,
            name,
            price,
            image_url,
            unit
          )
        `)
        .eq("shopping_session_id", sessionId)
        .eq("status", "active")
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Cart loading error:", error);
        const message =
          typeof error === "object" &&
          error !== null &&
          "message" in error &&
          typeof error.message === "string"
            ? error.message
            : "Could not load your cart.";
        setMessage(message);
        return { success: false, items: [] as CartItem[], message };
      }

      const items = (data || []) as unknown as CartItem[];
      if (items.length === 0) {
        collectionSubmissionLockedRef.current = false;
      }
      setCart(items);
      return { success: true, items, message: "" };
    } catch (error) {
      console.error("Unexpected cart loading error:", error);
      const message =
        typeof error === "object" &&
        error !== null &&
        "message" in error &&
        typeof error.message === "string"
          ? error.message
          : "Something went wrong while loading your cart.";
      setMessage(message);
      return { success: false, items: [] as CartItem[], message };
    } finally {
      setCartLoading(false);
    }
  }, [sessionId]);

  useEffect(() => {
    if (accessReady && sessionId) {
      void loadCart();
    }
  }, [accessReady, sessionId, loadCart]);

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
          "id, barcode, name, brand, description, image_url, unit, price"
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

      setProduct({
        ...data,
        price: Number(data.price),
      } as Product);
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

  // Add a product to the cart.
  async function addToCart() {
    if (!product || !sessionId || cartBusy) return;

    setCartBusy(true);
    setMessage("");

    try {
      const supabase = createClient();

      const { data: existingItem, error: findError } = await supabase
        .from("shopping_cart_items")
        .select("id, quantity")
        .eq("shopping_session_id", sessionId)
        .eq("product_id", product.id)
        .eq("status", "active")
        .maybeSingle();

      if (findError) {
        throw findError;
      }

      if (existingItem) {
        const { error } = await supabase
          .from("shopping_cart_items")
          .update({
            quantity: existingItem.quantity + 1,
            updated_at: new Date().toISOString(),
          })
          .eq("id", existingItem.id);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("shopping_cart_items")
          .insert({
            shopping_session_id: sessionId,
            product_id: product.id,
            quantity: 1,
          });

        if (error) throw error;
      }

      const refreshResult = await loadCart();
      if (refreshResult.success && refreshResult.items.length > 0) {
        collectionSubmissionLockedRef.current = false;
      }
      setMessage(`${product.name} added to your cart successfully!`);
      setProduct(null);
    } catch (error) {
      console.error("Add to cart error:", error);
      setMessage("Could not add this product to your cart. Please try again.");
    } finally {
      setCartBusy(false);
    }
  }

  // Change cart quantity.
  async function updateQuantity(item: CartItem, change: number) {
    if (cartBusy) return;

    const newQuantity = item.quantity + change;

    setCartBusy(true);
    setMessage("");

    try {
      const supabase = createClient();

      if (newQuantity <= 0) {
        const { error } = await supabase
          .from("shopping_cart_items")
          .delete()
          .eq("id", item.id)
          .eq("status", "active");

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("shopping_cart_items")
          .update({
            quantity: newQuantity,
            updated_at: new Date().toISOString(),
          })
          .eq("id", item.id)
          .eq("status", "active");

        if (error) throw error;
      }

      await loadCart();
    } catch (error) {
      console.error("Cart update error:", error);
      setMessage("Could not update your cart. Please try again.");
    } finally {
      setCartBusy(false);
    }
  }

  // Remove an item from the cart.
  async function removeFromCart(itemId: string) {
    if (cartBusy) return;

    setCartBusy(true);
    setMessage("");

    try {
      const supabase = createClient();

      const { error } = await supabase
        .from("shopping_cart_items")
        .delete()
        .eq("id", itemId)
        .eq("status", "active");

      if (error) throw error;

      await loadCart();
    } catch (error) {
      console.error("Remove cart item error:", error);
      setMessage("Could not remove this product. Please try again.");
    } finally {
      setCartBusy(false);
    }
  }

  // Submit the current customer cart to the original cart and staff.
  async function requestCollection() {
    if (
      requestCollectionInFlightRef.current ||
      collectionSubmissionLockedRef.current ||
      !sessionId ||
      cart.length === 0 ||
      cartBusy
    ) {
      return;
    }

    requestCollectionInFlightRef.current = true;

    try {
      const confirmed = window.confirm(
        "Send all products in your cart to staff for collection?"
      );

      if (!confirmed) {
        requestCollectionInFlightRef.current = false;
        return;
      }

      setCartBusy(true);
      setMessage("");

      const supabase = createClient();

      const { data, error } = await supabase.rpc(
        "submit_shopping_cart_for_collection"
      );

      if (error) throw error;

      const uuidPattern =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

      if (typeof data !== "string" || !uuidPattern.test(data)) {
        throw new Error(
          "The collection request response was invalid. Your cart was not cleared."
        );
      }

      collectionSubmissionLockedRef.current = true;

      const refreshResult = await loadCart();

      if (!refreshResult.success) {
        setCart([]);
        setProduct(null);
        setMessage(
          "Your collection request was submitted successfully, but the cart could not be refreshed. Please refresh the page to verify the cart is empty."
        );
        return;
      }

      if (refreshResult.items.length > 0) {
        setMessage(
          "The collection request was sent, but active cart items remain. Please refresh or try again."
        );
        return;
      }

      setCart([]);
      setProduct(null);
      setMessage(
        "Your collection request has been sent to staff successfully. You can continue scanning new products."
      );

      console.log("Original cart created:", data);
    } catch (error) {
      console.error("Request collection error:", error);
      const errorMessage =
        typeof error === "object" &&
        error !== null &&
        "message" in error &&
        typeof error.message === "string"
          ? error.message
          : error instanceof Error
            ? error.message
            : "Could not send your collection request. Please try again.";
      setMessage(errorMessage);
    } finally {
      requestCollectionInFlightRef.current = false;
      setCartBusy(false);
    }
  }

  async function handleScanAgain() {
    setProduct(null);
    setMessage("");
    await startScanner();
  }

  function handleBack() {
    void stopScanner();
    router.push("/customer/dashboard");
  }

  const cartTotal = cart.reduce((total, item) => {
    return total +
      Number(item.products?.price ?? 0) * item.quantity;
  }, 0);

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
            <div className="mt-5 rounded-xl border border-[#B6A58A]/50 bg-[#F7F5EE] p-4 text-center text-sm text-[#173B2F]">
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

              <p className="mt-4 text-2xl font-bold text-[#355E3B]">
                ₹{product.price.toFixed(2)}
              </p>

              <button
                onClick={() => void addToCart()}
                disabled={cartBusy}
                className="mt-5 w-full rounded-full bg-[#355E3B] px-6 py-4 font-semibold text-white transition hover:bg-[#173B2F] disabled:opacity-50"
              >
                {cartBusy ? "Adding..." : "Add to Cart"}
              </button>

              <button
                onClick={handleScanAgain}
                className="mt-3 w-full rounded-full border border-[#B6A58A] px-6 py-3 font-semibold text-[#173B2F] transition hover:bg-white"
              >
                Scan Another Product
              </button>
            </div>
          )}
        </section>

        {/* Shopping Cart */}
        <section className="mt-7 rounded-3xl border border-[#B6A58A]/40 bg-white p-6 shadow-sm sm:p-8">

          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold text-[#173B2F]">
              Your Cart
            </h2>

            <span className="rounded-full bg-[#F7F5EE] px-4 py-2 text-sm font-semibold text-[#355E3B]">
              {cart.reduce((sum, item) => sum + item.quantity, 0)} items
            </span>
            <Link
              href="/customer/cart"
              className="rounded-full border border-[#B6A58A] px-4 py-2 text-sm font-semibold text-[#173B2F] transition hover:bg-[#F7F5EE]"
            >
              My Cart
            </Link>
          </div>

          {cartLoading ? (
            <p className="mt-6 text-center text-gray-500">
              Loading your cart...
            </p>
          ) : cart.length === 0 ? (
            <p className="mt-6 rounded-xl bg-[#F7F5EE] p-6 text-center text-gray-600">
              Your cart is empty. Scan a product to get started.
            </p>
          ) : (
            <div className="mt-6 space-y-4">
              {cart.map((item) => {
                const cartProduct = item.products;

                if (!cartProduct) return null;

                return (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-[#B6A58A]/40 p-4"
                  >
                    <div className="flex gap-4">

                      {cartProduct.image_url && (
                        <img
                          src={cartProduct.image_url}
                          alt={cartProduct.name}
                          className="h-20 w-20 rounded-xl bg-[#F7F5EE] object-contain"
                        />
                      )}

                      <div className="min-w-0 flex-1">
                        <h3 className="font-bold text-[#173B2F]">
                          {cartProduct.name}
                        </h3>

                        <p className="mt-1 text-sm text-gray-600">
                          ₹{Number(cartProduct.price).toFixed(2)} each
                        </p>

                        <p className="mt-1 font-semibold text-[#355E3B]">
                          ₹{(
                            Number(cartProduct.price) * item.quantity
                          ).toFixed(2)}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between">

                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => void updateQuantity(item, -1)}
                          disabled={cartBusy}
                          className="h-9 w-9 rounded-full border border-[#B6A58A] font-bold text-[#173B2F] disabled:opacity-50"
                        >
                          −
                        </button>

                        <span className="min-w-5 text-center font-semibold text-[#173B2F]">
                          {item.quantity}
                        </span>

                        <button
                          onClick={() => void updateQuantity(item, 1)}
                          disabled={cartBusy}
                          className="h-9 w-9 rounded-full bg-[#355E3B] font-bold text-white disabled:opacity-50"
                        >
                          +
                        </button>
                      </div>

                      <button
                        onClick={() => void removeFromCart(item.id)}
                        disabled={cartBusy}
                        className="text-sm font-semibold text-red-600 hover:text-red-800 disabled:opacity-50"
                      >
                        Remove
                      </button>

                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="mt-6 border-t border-[#B6A58A]/50 pt-5">
            <div className="flex items-center justify-between">
              <span className="text-lg font-semibold text-[#173B2F]">
                Total Amount
              </span>

              <span className="text-2xl font-bold text-[#355E3B]">
                ₹{cartTotal.toFixed(2)}
              </span>
            </div>
          </div>

          {cart.length > 0 && (
            <button
              onClick={() => void requestCollection()}
              disabled={cartBusy || cartLoading}
              className="mt-6 w-full rounded-full bg-[#A68A45] px-6 py-4 font-semibold text-white transition hover:bg-[#8F7438] disabled:opacity-50"
            >
              {cartBusy ? "Sending Request..." : "Request Collection"}
            </button>
          )}

        </section>

        <p className="mt-5 text-center text-sm text-gray-500">
          Scan. Select. Collect.
        </p>

      </div>
    </main>
  );
}
