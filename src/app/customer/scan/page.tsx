
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ProductImage } from "@/components/ui/product-image";
import {
  Html5Qrcode,
  Html5QrcodeSupportedFormats,
} from "html5-qrcode";
import { createClient } from "@/lib/supabase/client";
import {
  CartItemsSkeleton,
  ProductCardSkeleton,
  ScannerSkeleton,
} from "@/components/ui/skeleton";

type Product = {
  id: string;
  barcode: string;
  name: string;
  brand: string | null;
  description: string | null;
  image_url: string | null;
  unit: string | null;
  price: number;
  stock_quantity: number;
};

type CartItem = {
  id: string;
  quantity: number;
  status: "active" | "submitted";
  products: {
    id: string;
    name: string;
    price: number;
    image_url: string | null;
    unit: string | null;
  } | null;
};

const productCache = new Map<string, Product>();

export default function ScanPage() {
  const router = useRouter();

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const processingRef = useRef(false);
  const requestingItemRef = useRef<string | null>(null);

  const [accessReady, setAccessReady] = useState(false);
  const [sessionId, setSessionId] = useState("");
  const [sessionCode, setSessionCode] = useState("");
  const [scanning, setScanning] = useState(false);
  const [loading, setLoading] = useState(false);
  const [product, setProduct] = useState<Product | null>(null);
  const [productIsStale, setProductIsStale] = useState(false);
  const [message, setMessage] = useState("");

  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartLoading, setCartLoading] = useState(false);
  const [cartBusy, setCartBusy] = useState(false);
  const [requestingItemId, setRequestingItemId] = useState("");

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

    void checkAccess();

    return () => {
      cancelled = true;
    };
  }, [router]);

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
          status,
          products (
            id,
            name,
            price,
            image_url,
            unit
          )
        `)
        .eq("shopping_session_id", sessionId)
        .in("status", ["active", "submitted"])
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Cart loading error:", error);

        const errorMessage = "We couldn't load your cart. Please try again.";

        setMessage(errorMessage);

        return {
          success: false,
          items: [] as CartItem[],
          message: errorMessage,
        };
      }

      const items = (data || []) as unknown as CartItem[];

      setCart(items);

      return {
        success: true,
        items,
        message: "",
      };
    } catch (error) {
      console.error("Unexpected cart loading error:", error);

      const errorMessage = "We couldn't load your cart. Please try again.";

      setMessage(errorMessage);

      return {
        success: false,
        items: [] as CartItem[],
        message: errorMessage,
      };
    } finally {
      setCartLoading(false);
    }
  }, [sessionId]);

  useEffect(() => {
    if (accessReady && sessionId) {
      let active = true;
      queueMicrotask(() => {
        if (active) void loadCart();
      });

      return () => {
        active = false;
      };
    }
  }, [accessReady, sessionId, loadCart]);

  const findProduct = useCallback(async (barcode: string) => {
    const cachedProduct = productCache.get(barcode);

    setLoading(true);
    setProduct(cachedProduct ?? null);
    setProductIsStale(Boolean(cachedProduct));
    setMessage(
      cachedProduct ? "Refreshing the latest product and stock details..." : ""
    );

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
        setMessage(
          cachedProduct
            ? "Showing previously loaded details. The latest price and stock could not be verified; scan again before adding this item."
            : "Could not search for this product. Please try again."
        );
        return;
      }

      if (!data) {
        productCache.delete(barcode);
        setProduct(null);
        setProductIsStale(false);
        setMessage(`No product found for barcode ${barcode}.`);
        return;
      }

      const { data: inventory, error: inventoryError } = await supabase
        .from("inventory")
        .select("stock_quantity")
        .eq("product_id", data.id)
        .maybeSingle();

      if (inventoryError || !inventory) {
        console.error("Inventory lookup error:", inventoryError);
        setMessage(cachedProduct
          ? "Showing previously loaded details. Current stock could not be verified; scan again before adding this item."
          : "Stock information is unavailable for this product. Please contact staff."
        );
        return;
      }

      const stockQuantity = Number(inventory.stock_quantity);

      const currentProduct = {
        ...data,
        price: Number(data.price),
        stock_quantity: stockQuantity,
      } as Product;

      productCache.delete(barcode);
      productCache.set(barcode, currentProduct);
      if (productCache.size > 50) {
        const oldestBarcode = productCache.keys().next().value;
        if (oldestBarcode) productCache.delete(oldestBarcode);
      }

      setProduct(currentProduct);
      setProductIsStale(false);

      if (stockQuantity <= 0) {
        setMessage("This product is currently Out of Stock.");
      }
    } catch (error) {
      console.error("Unexpected product lookup error:", error);
      setMessage(
        cachedProduct
          ? "Showing previously loaded details. Current price and stock could not be verified; scan again before adding this item."
          : "Something went wrong while searching for the product."
      );
    } finally {
      setLoading(false);
    }
  }, []);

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

  // Add one unit through the secure database function.
  async function addToCart() {
    if (!product || !sessionId || cartBusy) return;

    setCartBusy(true);
    setMessage("");

    try {
      const supabase = createClient();

      const { data: inventory, error: inventoryError } = await supabase
        .from("inventory")
        .select("stock_quantity")
        .eq("product_id", product.id)
        .maybeSingle();

      if (inventoryError || !inventory) {
        throw new Error(
          "Could not verify product stock. Please try again."
        );
      }

      const availableStock = Number(inventory.stock_quantity);

      if (availableStock <= 0) {
        setProduct({
          ...product,
          stock_quantity: 0,
        });

        setMessage("This product is Out of Stock.");
        return;
      }

      const { data: existingItem, error: findError } = await supabase
        .from("shopping_cart_items")
        .select("id, quantity")
        .eq("shopping_session_id", sessionId)
        .eq("product_id", product.id)
        .eq("status", "active")
        .maybeSingle();

      if (findError) throw findError;

      const currentQuantity = existingItem?.quantity ?? 0;

      if (currentQuantity + 1 > availableStock) {
        setMessage(
          `Only ${availableStock} unit(s) are available in stock.`
        );
        return;
      }

      const { error: quantityError } = await supabase.rpc(
        "set_shopping_cart_item_quantity",
        {
          p_shopping_session_id: sessionId,
          p_product_id: product.id,
          p_quantity: currentQuantity + 1,
        }
      );

      if (quantityError) throw quantityError;

      await loadCart();

      setMessage(`${product.name} added to your cart successfully!`);
      setProduct(null);
    } catch (error) {
      console.error("Add to cart error:", error);

      setMessage("We couldn't add this product. Please check stock and try again.");
    } finally {
      setCartBusy(false);
    }
  }

  // Update quantity through the secure database function.
  async function updateQuantity(item: CartItem, change: number) {
    if (cartBusy || item.status !== "active") return;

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
        if (!item.products?.id) {
          throw new Error("Product details are unavailable.");
        }

        const { error } = await supabase.rpc(
          "set_shopping_cart_item_quantity",
          {
            p_shopping_session_id: sessionId,
            p_product_id: item.products.id,
            p_quantity: newQuantity,
          }
        );

        if (error) throw error;
      }

      await loadCart();
    } catch (error) {
      console.error("Cart update error:", error);

      setMessage("We couldn't update your cart. Please check stock and try again.");
    } finally {
      setCartBusy(false);
    }
  }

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

  // Request collection for ONE selected product.
  async function requestCollection(item: CartItem) {
    if (
      item.status !== "active" ||
      cartBusy ||
      requestingItemRef.current
    ) {
      return;
    }

    requestingItemRef.current = item.id;
    setRequestingItemId(item.id);
    setCartBusy(true);
    setMessage("");

    try {
      const confirmed = window.confirm(
        `Request collection for ${item.products?.name ?? "this product"}?`
      );

      if (!confirmed) return;

      const supabase = createClient();

      const { data, error } = await supabase.rpc(
        "request_shopping_cart_item",
        {
          p_shopping_cart_item_id: item.id,
        }
      );

      if (error) throw error;

      const uuidPattern =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

      if (typeof data !== "string" || !uuidPattern.test(data)) {
        throw new Error(
          "The request response was invalid. Please refresh your cart before trying again."
        );
      }

      // Confirm the database created a task visible to its requesting customer.
      const { data: createdTask, error: verifyTaskError } = await supabase
        .from("staff_tasks")
        .select("id, status")
        .eq("id", data)
        .maybeSingle();

      if (verifyTaskError || !createdTask) {
        console.error("Collection task verification failed:", verifyTaskError);
        throw new Error(
          "We could not confirm that your request reached the collection queue. Please refresh and try again."
        );
      }

      await loadCart();

      setMessage(
        `${item.products?.name ?? "Product"} has been requested successfully. Staff will collect this product.`
      );
    } catch (error) {
      console.error("Individual collection request error:", error);

      setMessage("We couldn't request this product for collection. Please try again.");
    } finally {
      requestingItemRef.current = null;
      setRequestingItemId("");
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
    return total + Number(item.products?.price ?? 0) * item.quantity;
  }, 0);

  const activeItemsCount = cart
    .filter((item) => item.status === "active")
    .reduce((sum, item) => sum + item.quantity, 0);

  const requestedItemsCount = cart
    .filter((item) => item.status === "submitted")
    .reduce((sum, item) => sum + item.quantity, 0);

  if (!accessReady) {
    return <ScannerSkeleton label="Verifying your shopping session" />;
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

          <div className="pm-scanner-stage">
            <div
              id="pocketmart-reader"
              className="min-h-[220px] w-full overflow-hidden rounded-2xl border border-[#B6A58A]/50 bg-[#F7F5EE]"
            />
            {!product && (
              <div className={`pm-scanner-overlay ${scanning ? "is-scanning" : "is-idle"}`} aria-hidden="true">
                <div className="pm-scanner-frame">
                  <span className="pm-scanner-corner pm-scanner-corner-tl" />
                  <span className="pm-scanner-corner pm-scanner-corner-tr" />
                  <span className="pm-scanner-corner pm-scanner-corner-bl" />
                  <span className="pm-scanner-corner pm-scanner-corner-br" />
                  <span className="pm-scanner-beam" />
                  <span className="pm-scanner-focus-dot" />
                </div>
                <p className="pm-scanner-hint">{scanning ? "Align the barcode inside the frame" : "Camera preview will appear here"}</p>
              </div>
            )}
          </div>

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

          {loading && !product && <ProductCardSkeleton />}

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
                <ProductImage
                  src={product.image_url}
                  alt={product.name}
                  width={192}
                  height={192}
                  className="mx-auto mb-5 h-auto max-h-48 w-auto rounded-xl object-contain"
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

              <div className="mt-3">
                {product.stock_quantity > 0 ? (
                  <p className="text-sm font-semibold text-[#355E3B]">
                    In Stock: {product.stock_quantity} units
                  </p>
                ) : (
                  <p className="text-sm font-bold text-red-600">
                    Out of Stock
                  </p>
                )}
              </div>

              <button
                onClick={() => void addToCart()}
                disabled={
                  cartBusy ||
                  loading ||
                  productIsStale ||
                  product.stock_quantity <= 0
                }
                className="mt-5 w-full rounded-full bg-[#355E3B] px-6 py-4 font-semibold text-white transition hover:bg-[#173B2F] disabled:cursor-not-allowed disabled:bg-gray-400 disabled:opacity-70"
              >
                {cartBusy
                  ? "Adding..."
                  : loading || productIsStale
                    ? "Verifying latest price and stock..."
                  : product.stock_quantity <= 0
                    ? "Out of Stock"
                    : "Add to Cart"}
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
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl font-bold text-[#173B2F]">
              Your Cart
            </h2>

            <span className="rounded-full bg-[#F7F5EE] px-4 py-2 text-sm font-semibold text-[#355E3B]">
              {activeItemsCount + requestedItemsCount} items
            </span>

            <Link
              href="/customer/cart"
              className="rounded-full border border-[#B6A58A] px-4 py-2 text-sm font-semibold text-[#173B2F] transition hover:bg-[#F7F5EE]"
            >
              My Cart
            </Link>
          </div>

          {cartLoading ? (
            <CartItemsSkeleton />
          ) : cart.length === 0 ? (
            <p className="mt-6 rounded-xl bg-[#F7F5EE] p-6 text-center text-gray-600">
              Your cart is empty. Scan a product to get started.
            </p>
          ) : (
            <div className="mt-6 space-y-4">
              {cart.map((item) => {
                const cartProduct = item.products;
                if (!cartProduct) return null;

                const isRequested = item.status === "submitted";
                const isRequesting = requestingItemId === item.id;

                return (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-[#B6A58A]/40 p-4"
                  >
                    <div className="flex gap-4">
                      {cartProduct.image_url && (
                        <ProductImage
                          src={cartProduct.image_url}
                          alt={cartProduct.name}
                          width={80}
                          height={80}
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

                        <span
                          className={`mt-2 inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
                            isRequested
                              ? "bg-green-100 text-green-800"
                              : "bg-[#F7F5EE] text-[#355E3B]"
                          }`}
                        >
                          {isRequested
                            ? "Requested for Collection"
                            : "In Cart"}
                        </span>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => void updateQuantity(item, -1)}
                          disabled={cartBusy || isRequested}
                          className="h-9 w-9 rounded-full border border-[#B6A58A] font-bold text-[#173B2F] disabled:opacity-40"
                        >
                          −
                        </button>

                        <span className="min-w-5 text-center font-semibold text-[#173B2F]">
                          {item.quantity}
                        </span>

                        <button
                          onClick={() => void updateQuantity(item, 1)}
                          disabled={cartBusy || isRequested}
                          className="h-9 w-9 rounded-full bg-[#355E3B] font-bold text-white disabled:opacity-40"
                        >
                          +
                        </button>
                      </div>

                      {!isRequested && (
                        <button
                          onClick={() => void removeFromCart(item.id)}
                          disabled={cartBusy}
                          className="text-sm font-semibold text-red-600 hover:text-red-800 disabled:opacity-50"
                        >
                          Remove
                        </button>
                      )}
                    </div>

                    {!isRequested ? (
                      <button
                        onClick={() => void requestCollection(item)}
                        disabled={cartBusy || cartLoading}
                        className="mt-4 w-full rounded-full bg-[#A68A45] px-5 py-3 font-semibold text-white transition hover:bg-[#8F7438] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {isRequesting
                          ? "Sending Request..."
                          : "Request Collection"}
                      </button>
                    ) : (
                      <p className="mt-4 text-center text-sm font-medium text-[#355E3B]">
                        This product has been sent to the collection team.
                      </p>
                    )}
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

            <p className="mt-2 text-xs text-gray-500">
              This is your cart estimate. Only requested products are eligible for checkout.
            </p>
          </div>
        </section>

        <p className="mt-5 text-center text-sm text-gray-500">
          Scan. Select. Collect.
        </p>
      </div>
    </main>
  );
}
