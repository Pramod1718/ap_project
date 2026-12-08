
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { ProductImage } from "@/components/ui/product-image";
import { CartSkeleton } from "@/components/ui/skeleton";

type CartItem = {
  id: string;
  quantity: number;
  status: string;
  products: {
    id: string;
    name: string;
    price: number;
    image_url: string | null;
    unit: string | null;
  } | null;
  stock_quantity: number;
};

type CartQueryItem = Omit<CartItem, "stock_quantity" | "products"> & {
  products: NonNullable<CartItem["products"]> | NonNullable<CartItem["products"]>[] | null;
};

type CheckoutStep = "cart" | "confirmation" | "payment-choice" | "payment";

type CheckoutBill = {
  cart_id: string;
  bill_id: string;
  bill_number: number;
  subtotal: number;
  gst_total: number;
  total_amount: number;
  bill_status: string;
};

type RazorpaySuccessResponse = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};

type RazorpayOptions = {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  handler: (response: RazorpaySuccessResponse) => void | Promise<void>;
  method?: "upi" | "card";
  prefill?: { name?: string; email?: string; contact?: string };
  theme?: { color: string };
  modal?: {
    ondismiss?: () => void;
  };
};

type RazorpayInstance = {
  open: () => void;
  on: (
    event: "payment.failed",
    handler: (response: { error?: { description?: string } }) => void
  ) => void;
};

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => RazorpayInstance;
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

function formatPrice(amount: number) {
  return `₹${amount.toFixed(2)}`;
}

function getCheckoutIdempotencyKey(sessionId: string) {
  const storageKey = `pocketmart.checkout.${sessionId}`;
  const existingKey = window.sessionStorage.getItem(storageKey);

  if (existingKey && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(existingKey)) {
    return { storageKey, idempotencyKey: existingKey };
  }

  const idempotencyKey = window.crypto.randomUUID();
  window.sessionStorage.setItem(storageKey, idempotencyKey);
  return { storageKey, idempotencyKey };
}

export default function CustomerCartPage() {
  const router = useRouter();

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [sessionCode, setSessionCode] = useState("");
  const [accessLoading, setAccessLoading] = useState(true);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartLoading, setCartLoading] = useState(false);
  const [cartBusy, setCartBusy] = useState(false);
  const [requestingItemId, setRequestingItemId] = useState<string | null>(null);
  const [undoItem, setUndoItem] = useState<CartItem | null>(null);
  const undoTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [errorMessage, setErrorMessage] = useState("");
  const [checkoutStep, setCheckoutStep] = useState<CheckoutStep>("cart");

  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [checkoutBill, setCheckoutBill] =
    useState<CheckoutBill | null>(null);
  const [paymentBusy, setPaymentBusy] = useState(false);
  const [paymentMessage, setPaymentMessage] = useState("");
  const [verificationPending, setVerificationPending] = useState(false);
  const [selectedOnlineMethod, setSelectedOnlineMethod] = useState<"upi" | "card" | null>(null);
  const [onlineOrderCreated, setOnlineOrderCreated] = useState(false);
  const [customerPrefill, setCustomerPrefill] = useState<{
    name?: string;
    email?: string;
    contact?: string;
  } | null>(null);

  useEffect(
    () => () => {
      if (undoTimeoutRef.current) clearTimeout(undoTimeoutRef.current);
    },
    []
  );

  function offerUndo(item: CartItem) {
    if (undoTimeoutRef.current) clearTimeout(undoTimeoutRef.current);
    setUndoItem(item);
    undoTimeoutRef.current = setTimeout(() => {
      setUndoItem(null);
      undoTimeoutRef.current = null;
    }, 7000);
  }

  useEffect(() => {
    let cancelled = false;

    async function checkAccess() {
      try {
        const supabase = createClient();

        const { data: authData, error: authError } =
          await supabase.auth.getUser();

        if (cancelled) return;

        if (authError || !authData.user) {
          router.replace("/login");
          return;
        }

        const { data: profile } = await supabase
          .from("profiles")
          .select("full_name, phone")
          .eq("id", authData.user.id)
          .maybeSingle();

        const rawPhone = String(profile?.phone ?? "").trim();
        const phoneDigits = rawPhone.replace(/\D/g, "");
        const contact = rawPhone.startsWith("+")
          ? rawPhone.replace(/[^+\d]/g, "")
          : phoneDigits.length === 10
            ? `+91${phoneDigits}`
            : phoneDigits.length === 12 && phoneDigits.startsWith("91")
              ? `+${phoneDigits}`
              : phoneDigits.length === 11 && phoneDigits.startsWith("0")
                ? `+91${phoneDigits.slice(1)}`
                : undefined;

        setCustomerPrefill({
          name: profile?.full_name || undefined,
          email: authData.user.email || undefined,
          contact,
        });

        if (cancelled) return;

        const { data: session, error: sessionError } = await supabase
          .from("shopping_sessions")
          .select("id, session_code")
          .eq("customer_id", authData.user.id)
          .eq("status", "active")
          .order("started_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (cancelled) return;

        if (sessionError) {
          console.error("Shopping session loading error:", sessionError);
          setErrorMessage("Could not load your active shopping session.");
          return;
        }

        if (session) {
          setSessionId(session.id);
          setSessionCode(session.session_code);
        }
      } catch (error) {
        if (cancelled) return;

        console.error("Unexpected shopping session loading error:", error);
        setErrorMessage("Could not load your active shopping session.");
      } finally {
        if (!cancelled) setAccessLoading(false);
      }
    }

    void checkAccess();

    return () => {
      cancelled = true;
    };
  }, [router]);

  // Load active and submitted cart items with their current inventory.
  const loadCart = useCallback(async () => {
    if (!sessionId) return;

    setCartLoading(true);
    setErrorMessage("");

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

      if (error) throw error;

      const items = (data || []) as CartQueryItem[];

      const productIds = [
        ...new Set(
          items.flatMap((item) => {
            const product = Array.isArray(item.products)
              ? item.products[0]
              : item.products;
            return product ? [product.id] : [];
          }),
        ),
      ];

      let inventory: {
        product_id: string;
        stock_quantity: number;
      }[] = [];

      if (productIds.length > 0) {
        const { data: inventoryData, error: inventoryError } =
          await supabase
            .from("inventory")
            .select("product_id, stock_quantity")
            .in("product_id", productIds);

        if (inventoryError) throw inventoryError;

        inventory = inventoryData || [];
      }

      const stockMap = new Map(
        inventory.map((record) => [
          record.product_id,
          record.stock_quantity,
        ])
      );

      setCart(
        items.map((item) => {
          const product = Array.isArray(item.products)
            ? item.products[0] ?? null
            : item.products;

          return {
            ...item,
            products: product,
            stock_quantity: product
              ? stockMap.get(product.id) ?? 0
              : 0,
          };
        }),
      );
    } catch (error) {
      console.error("Cart loading error:", error);
      setErrorMessage("We couldn't load your cart. Refresh the page to try again.");
    } finally {
      setCartLoading(false);
    }
  }, [sessionId]);

  useEffect(() => {
    if (!sessionId) return;

    let active = true;
    queueMicrotask(() => {
      if (active) void loadCart();
    });

    return () => {
      active = false;
    };
  }, [sessionId, loadCart]);

  // Submit one active cart item to the collection queue for store staff.
  async function requestCollection(item: CartItem) {
    if (!sessionId || cartBusy || requestingItemId || item.status !== "active") return;

    setRequestingItemId(item.id);
    setErrorMessage("");

    try {
      const supabase = createClient();
      const { data: taskId, error } = await supabase.rpc(
        "request_shopping_cart_item",
        { p_shopping_cart_item_id: item.id }
      );

      if (error) throw error;
      if (typeof taskId !== "string" || taskId.length === 0) {
        throw new Error("The collection request was not confirmed. Please refresh your cart and try again.");
      }

      await loadCart();
    } catch (error) {
      console.error("Collection request error:", error);
      const detail =
        error && typeof error === "object" && "message" in error
          ? String(error.message)
          : "Please try again or contact store staff.";
      setErrorMessage(`Could not send ${item.products?.name ?? "this product"} to staff: ${detail}`);
    } finally {
      setRequestingItemId(null);
    }
  }

  // Update quantity through the database stock-validation RPC.
  async function changeQuantity(item: CartItem, change: number) {
    if (!sessionId || cartBusy || item.status !== "active") return;

    const previousCart = cart;
    const newQuantity = item.quantity + change;
    setCartBusy(true);
    setErrorMessage("");
    setCart((current) =>
      newQuantity <= 0
        ? current.filter((cartItem) => cartItem.id !== item.id)
        : current.map((cartItem) =>
            cartItem.id === item.id
              ? { ...cartItem, quantity: newQuantity }
              : cartItem
          )
    );

    try {
      const supabase = createClient();

      if (newQuantity <= 0) {
        const { error } = await supabase
          .from("shopping_cart_items")
          .delete()
          .eq("id", item.id)
          .eq("shopping_session_id", sessionId)
          .eq("status", "active");

        if (error) throw error;
        offerUndo(item);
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
      console.error("Cart quantity update error:", error);
      setCart(previousCart);

      setErrorMessage(
        "We couldn't update the quantity. Check stock availability and try again."
      );
    } finally {
      setCartBusy(false);
    }
  }

  async function removeItem(itemId: string) {
    if (!sessionId || cartBusy) return;
    const item = cart.find(
      (cartItem) => cartItem.id === itemId && cartItem.status === "active"
    );
    if (!item) return;

    const previousCart = cart;
    setCartBusy(true);
    setErrorMessage("");
    setCart((current) => current.filter((cartItem) => cartItem.id !== itemId));

    try {
      const supabase = createClient();

      const { error } = await supabase
        .from("shopping_cart_items")
        .delete()
        .eq("id", itemId)
        .eq("shopping_session_id", sessionId)
        .eq("status", "active");

      if (error) throw error;

      offerUndo(item);
      await loadCart();
    } catch (error) {
      console.error("Cart item removal error:", error);
      setCart(previousCart);
      setErrorMessage("Could not remove this product. Please try again.");
    } finally {
      setCartBusy(false);
    }
  }

  async function undoRemove() {
    if (!undoItem || !sessionId || cartBusy) return;

    const item = undoItem;
    const previousCart = cart;
    if (undoTimeoutRef.current) {
      clearTimeout(undoTimeoutRef.current);
      undoTimeoutRef.current = null;
    }
    setUndoItem(null);
    setCartBusy(true);
    setErrorMessage("");
    setCart((current) => {
      if (current.some((cartItem) => cartItem.id === item.id)) return current;
      return [...current, item].sort(
        (left, right) =>
          (left.products?.name ?? "").localeCompare(right.products?.name ?? "")
      );
    });

    try {
      const productId = item.products?.id;
      if (!productId) {
        throw new Error("Product details are unavailable.");
      }

      const supabase = createClient();
      const { error } = await supabase.rpc(
        "set_shopping_cart_item_quantity",
        {
          p_shopping_session_id: sessionId,
          p_product_id: productId,
          p_quantity: item.quantity,
        }
      );
      if (error) throw error;

      await loadCart();
    } catch (error) {
      console.error("Cart undo error:", error);
      setCart(previousCart);
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Could not restore this product. Please try again."
      );
      await loadCart();
    } finally {
      setCartBusy(false);
    }
  }

  async function submitCheckout(onlineMethod?: "upi" | "card") {
    if (
      checkoutBusy ||
      checkoutBill ||
      !sessionId ||
      submittedItems.length === 0
    ) {
      return;
    }

    setCheckoutBusy(true);
    setErrorMessage("");

    try {
      const supabase = createClient();
      const { data: activeCart, error: activeCartError } = await supabase
        .from("carts")
        .select("id")
        .eq("shopping_session_id", sessionId)
        .eq("status", "active")
        .maybeSingle();
      if (activeCartError || !activeCart) {
        throw new Error("Your active collection cart could not be found. Refresh and try again.");
      }

      const { data: taskRows, error: taskError } = await supabase
        .from("staff_tasks")
        .select("id,status,cart_items!inner(cart_id)")
        .eq("cart_items.cart_id", activeCart.id);
      if (taskError) throw taskError;
      if (!taskRows || taskRows.length === 0 || taskRows.some((task) => task.status !== "verified")) {
        throw new Error("You can generate the bill only after staff has scanned and verified every requested product. Check your dashboard tracker.");
      }

      const { storageKey, idempotencyKey } =
        getCheckoutIdempotencyKey(sessionId);

      const { data, error } = await supabase.rpc(
        "submit_cart_for_checkout_idempotent",
        { p_idempotency_key: idempotencyKey }
      );

      if (error) throw error;

      const result = Array.isArray(data) ? data[0] : data;

      if (
        !result ||
        !result.bill_id ||
        !result.cart_id ||
        !Number.isFinite(Number(result.total_amount)) ||
        Number(result.total_amount) < 0
      ) {
        throw new Error(
          "The bill could not be generated. Please try again."
        );
      }

      const generatedBill: CheckoutBill = {
        cart_id: result.cart_id,
        bill_id: result.bill_id,
        bill_number: Number(result.bill_number),
        subtotal: Number(result.subtotal),
        gst_total: Number(result.gst_total),
        total_amount: Number(result.total_amount),
        bill_status: result.bill_status,
      };
      setCheckoutBill(generatedBill);
      setSelectedOnlineMethod(onlineMethod ?? null);
      setOnlineOrderCreated(false);
      setPaymentMessage("");
      setVerificationPending(false);

      try {
        window.sessionStorage.setItem(storageKey, window.crypto.randomUUID());
      } catch (storageError) {
        console.warn("Could not rotate the checkout idempotency key:", storageError);
      }

      
      setCheckoutStep("payment");
    } catch (error) {
      console.error("Checkout submission error:", error);
      const detail =
        error && typeof error === "object" && "message" in error
          ? String(error.message)
          : "Review your cart and try again.";
      setErrorMessage(detail);
    } finally {
      setCheckoutBusy(false);
    }
  }

  async function startOnlinePayment(method: "upi" | "card", billOverride?: CheckoutBill) {
    const bill = billOverride ?? checkoutBill;
    if (!bill || paymentBusy || verificationPending) return;

    setSelectedOnlineMethod(method);
    setPaymentBusy(true);
    setPaymentMessage("");
    setErrorMessage("");

    try {
      const scriptLoaded = await loadRazorpayScript();

      if (!scriptLoaded || !window.Razorpay) {
        throw new Error("Could not load the payment window. Please try again.");
      }

      const orderResponse = await fetch("/api/payments/razorpay/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ billId: bill.bill_id, paymentMethod: method }),
      });

      const orderData = await orderResponse.json();

      if (!orderResponse.ok) {
        if (orderResponse.status === 409) {
          setOnlineOrderCreated(true);
        }
        throw new Error(orderData.error || "Could not start online payment.");
      }

      setOnlineOrderCreated(true);
      const RazorpayCheckout = window.Razorpay;

      if (!RazorpayCheckout) {
        throw new Error("Razorpay Checkout is unavailable. Please try again.");
      }

      const razorpay = new RazorpayCheckout({
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency,
        name: "PocketMart",
        description: `Bill #${bill.bill_number}`,
        order_id: orderData.orderId,
        method: customerPrefill?.email && customerPrefill?.contact ? method : undefined,
        prefill: customerPrefill ?? undefined,
        theme: { color: "#355E3B" },
        handler: async (response) => {
          try {
            const verifyResponse = await fetch(
              "/api/payments/razorpay/verify",
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  billId: bill.bill_id,
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_signature: response.razorpay_signature,
                }),
              }
            );

            const verifyData = await verifyResponse.json();

            if (!verifyResponse.ok || !verifyData.success) {
              throw new Error(
                verifyData.error ||
                  "Payment confirmation is pending. Please do not pay again."
              );
            }

            setPaymentMessage(
              "Payment verified successfully. Your bill is now marked as paid."
            );
            router.replace("/customer/dashboard");
          } catch (error) {
            console.error("Payment verification error:", error);
            setVerificationPending(true);
            setPaymentMessage(
              "Payment confirmation is still pending. Please do not pay again; refresh your order status or contact the store."
            );
          } finally {
            setPaymentBusy(false);
          }
        },
        modal: {
          ondismiss: () => {
            setPaymentBusy(false);
          },
        },
      });

      razorpay.on("payment.failed", (response) => {
        setPaymentMessage(
          response.error?.description ||
            "Payment was not completed. You can try again."
        );
        setPaymentBusy(false);
      });

      razorpay.open();
    } catch (error) {
      console.error("Online payment start error:", error);
      setPaymentMessage(
        error instanceof Error
          ? error.message
          : "We couldn't start online payment. Your bill is unchanged; please try again."
      );
      setPaymentBusy(false);
    }
  }

  const activeItems = cart.filter(
    (item) => item.status === "active"
  );

  const submittedItems = cart.filter(
    (item) => item.status === "submitted"
  );

  const hasUnavailableRequestedProducts = submittedItems.some(
    (item) => !item.products
  );

  const requestedTotal = submittedItems.reduce(
    (total, item) =>
      total +
      Number(item.products?.price ?? 0) * item.quantity,
    0
  );

  const itemCount = cart.reduce(
    (total, item) => total + item.quantity,
    0
  );

  if (accessLoading) {
    return (
      <main className="min-h-screen bg-[#F7F5EE] px-4 py-6 sm:py-10">
        <div className="mx-auto max-w-5xl">
          <CartSkeleton />
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#F7F5EE] px-4 py-6 sm:py-10">
      <div className="mx-auto max-w-5xl">
        <nav className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/customer/dashboard"
            className="text-sm font-semibold text-[#355E3B] hover:text-[#173B2F]"
          >
            ← Customer Dashboard
          </Link>

          <Link
            href="/customer/scan"
            className="rounded-full border border-[#B6A58A] px-4 py-2 text-sm font-semibold text-[#173B2F] transition hover:bg-white"
          >
            Scan Products
          </Link>
        </nav>

        <section className="overflow-hidden rounded-3xl border border-[#B6A58A]/40 bg-white shadow-sm">
          <header className="bg-[#173B2F] px-5 py-7 text-white sm:px-8 sm:py-9">
            <p className="text-sm font-semibold uppercase tracking-wider text-[#D7C79E]">
              PocketMart
            </p>

            <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h1 className="text-3xl font-bold sm:text-4xl">
                  My Cart
                </h1>

                <p className="mt-2 text-sm text-white/75">
                  Review your selected products before collection.
                </p>
              </div>

              {sessionCode && (
                <span className="rounded-full bg-white/10 px-4 py-2 text-sm font-semibold">
                  Shopping ID: <span data-numeric>{sessionCode}</span>
                </span>
              )}
            </div>
          </header>

          <div className="p-5 sm:p-8" aria-busy={cartBusy}>
            {errorMessage && (
              <p
                role="alert"
                className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
              >
                {errorMessage}
              </p>
            )}

            {checkoutStep === "confirmation" ? (
              <div className="mx-auto max-w-xl rounded-2xl bg-[#F7F5EE] p-6 text-center sm:p-10">
                <div
                  aria-hidden="true"
                  className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#A68A45]/15 text-2xl text-[#173B2F]"
                >
                  ✓
                </div>

                <p className="mt-5 text-sm font-semibold uppercase tracking-wider text-[#765F2D]">
                  Before checkout
                </p>

                <h2 className="mt-2 text-2xl font-bold text-[#173B2F] sm:text-3xl">
                  Have you finished shopping?
                </h2>

                <p className="mt-3 text-sm leading-6 text-[#526157]">
                  Confirm that you have finished shopping. Your bill will
                  be prepared for payment at the store counter. Products
                  still in your cart will not be included in the bill.
                </p>

                <div className="mt-5 rounded-xl border border-[#B6A58A]/50 bg-white p-4 text-left">
                  <div className="flex justify-between gap-3 text-sm">
                    <span className="text-[#526157]">
                      Requested products
                    </span>
                    <span data-numeric className="font-semibold text-[#173B2F]">
                      {submittedItems.length}
                    </span>
                  </div>

                  <div className="mt-2 flex justify-between gap-3 text-sm">
                    <span className="text-[#526157]">
                      Estimated total
                    </span>
                    <span data-numeric className="font-bold text-[#355E3B]">
                      {hasUnavailableRequestedProducts
                        ? "Unavailable"
                        : formatPrice(requestedTotal)}
                    </span>
                  </div>
                </div>

                <div className="mt-7 grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => void submitCheckout()}
                    disabled={
                      checkoutBusy ||
                      submittedItems.length === 0 ||
                      hasUnavailableRequestedProducts
                    }
                    className="min-h-12 rounded-full bg-[#355E3B] px-6 py-3 font-semibold text-white transition hover:bg-[#173B2F] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    Generate bill for counter payment
                  </button>

                  <button
                    type="button"
                    onClick={() => setCheckoutStep("cart")}
                    disabled={checkoutBusy}
                    className="min-h-12 rounded-full border border-[#B6A58A] bg-white px-6 py-3 font-semibold text-[#173B2F] transition hover:bg-[#F7F5EE] disabled:opacity-60"
                  >
                    Go back to cart
                  </button>
                </div>
              </div>
            ) : checkoutStep === "payment-choice" ? (
              <div className="pm-checkout-enter mx-auto max-w-[420px] overflow-hidden rounded-[30px] border border-[#B6A58A]/60 bg-white shadow-[0_18px_50px_rgba(23,59,47,0.12)]">
                <header className="bg-[#173B2F] px-5 py-6 text-white">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold uppercase tracking-wider text-[#D7C79E]">
                      PocketMart checkout
                    </p>
                    <span className="rounded-full border border-white/30 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white">
                      Secure payment
                    </span>
                  </div>
                  <h2 className="mt-3 text-2xl font-bold text-white">
                    Choose how to pay
                  </h2>
                  <p className="mt-2 text-sm leading-6 text-[#E6EDE3]">
                    Your bill is generated after staff verifies your collected products. You can pay online or at the store counter.
                  </p>
                  <div className="mt-5 flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider">
                    <span className="rounded-full bg-[#E5EFE3] px-2.5 py-1.5 text-[#173B2F]">01 Bill</span>
                    <span className="h-px flex-1 bg-white/35" />
                    <span className="rounded-full bg-[#D8C99F] px-2.5 py-1.5 text-[#173B2F]">02 Pay</span>
                    <span className="h-px flex-1 bg-white/35" />
                    <span className="rounded-full border border-white/35 px-2.5 py-1.5 text-white/85">03 Done</span>
                  </div>
                </header>

                <div className="bg-[#F7F5EE] p-5 sm:p-6">
                <div className="mt-1 rounded-2xl border border-[#B6A58A]/50 bg-white p-4 sm:p-5">
                  <div className="flex justify-between gap-3 text-sm text-[#526157]">
                    <span>Verified products</span>
                    <strong className="text-[#173B2F]">{submittedItems.length}</strong>
                  </div>
                  <div className="mt-3 flex items-end justify-between gap-3 border-t border-[#EEE8DC] pt-3">
                    <span className="font-semibold text-[#173B2F]">Estimated total</span>
                    <strong data-numeric className="text-2xl font-bold text-[#355E3B]">
                      {formatPrice(requestedTotal)}
                    </strong>
                  </div>
                </div>

                <div className="mt-6 space-y-3">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#765F2D]">
                    Online payment
                  </p>
                  <button
                    type="button"
                    onClick={() => void submitCheckout("upi")}
                    disabled={checkoutBusy || submittedItems.length === 0 || hasUnavailableRequestedProducts}
                    className="flex min-h-[76px] w-full items-center justify-between gap-4 rounded-2xl border border-[#B6A58A]/60 bg-white px-5 py-4 text-left transition hover:border-[#355E3B] hover:bg-[#FBFAF6] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <span>
                      <span className="block font-semibold text-[#173B2F]">UPI payment</span>
                      <span className="mt-1 block text-sm text-[#526157]">Pay with a supported UPI app or UPI ID.</span>
                    </span>
                    <span className="shrink-0 rounded-full bg-[#E5EFE3] px-3 py-2 text-xs font-bold text-[#355E3B]">UPI</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void submitCheckout("card")}
                    disabled={checkoutBusy || submittedItems.length === 0 || hasUnavailableRequestedProducts}
                    className="flex min-h-[76px] w-full items-center justify-between gap-4 rounded-2xl border border-[#B6A58A]/60 bg-white px-5 py-4 text-left transition hover:border-[#355E3B] hover:bg-[#FBFAF6] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <span>
                      <span className="block font-semibold text-[#173B2F]">Debit or credit card</span>
                      <span className="mt-1 block text-sm text-[#526157]">Card details are entered securely in Razorpay Checkout.</span>
                    </span>
                    <span className="shrink-0 rounded-full bg-[#E5EFE3] px-3 py-2 text-xs font-bold text-[#355E3B]">CARD</span>
                  </button>
                </div>

                <div className="mt-6 border-t border-[#B6A58A]/50 pt-5">
                  <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-[#765F2D]">
                    Or pay in store
                  </p>
                  <button
                    type="button"
                    onClick={() => void submitCheckout()}
                    disabled={checkoutBusy || submittedItems.length === 0 || hasUnavailableRequestedProducts}
                    className="min-h-14 w-full rounded-2xl bg-[#355E3B] px-5 py-4 text-left text-white transition hover:bg-[#173B2F] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <span className="block font-semibold">
                      {checkoutBusy ? "Generating your bill..." : "Pay at counter"}
                    </span>
                    <span className="mt-1 block text-sm text-white/85">
                      Keep your bill and pay cash or UPI at your assigned counter.
                    </span>
                  </button>
                </div>

                <p className="mt-5 text-center text-xs leading-5 text-[#665F52]">
                  Your payment is confirmed only after the server verifies it. PocketMart never collects or stores your card details.
                </p>

                <button
                  type="button"
                  onClick={() => setCheckoutStep("confirmation")}
                  disabled={checkoutBusy}
                  className="mt-5 min-h-11 w-full rounded-full border border-[#B6A58A] bg-white px-5 py-3 font-semibold text-[#173B2F] hover:bg-white/70 disabled:opacity-60"
                >
                  Back
                </button>
                </div>
              </div>
            ) : checkoutStep === "payment" ? (
              <div className="mx-auto max-w-2xl">
                <div className="rounded-2xl bg-[#F7F5EE] p-5 sm:p-8">
                  <p className="text-sm font-semibold uppercase tracking-wider text-[#765F2D]">
                    Bill generated
                  </p>

                  <h2 className="mt-2 text-2xl font-bold text-[#173B2F] sm:text-3xl">
                    Your PocketMart bill
                  </h2>

                  <p className="mt-2 text-sm leading-6 text-[#526157]">
                    Your bill is ready. Complete your online payment here, or present the bill at your assigned counter if you chose in-store payment.
                  </p>

                  {checkoutBill && (
                    <div className="mt-5 rounded-xl border border-[#B6A58A]/50 bg-white p-5">
                      <div className="mb-4 space-y-2 border-b border-[#EEE8DC] pb-4">
                        {submittedItems.map((item) => (
                          <div key={item.id} className="flex justify-between gap-4 text-sm">
                            <span className="text-[#526157]">{item.products?.name || "Product"} × {item.quantity}</span>
                            <span data-numeric className="font-medium text-[#173B2F]">
                              {formatPrice(Number(item.products?.price || 0) * item.quantity)}
                            </span>
                          </div>
                        ))}
                      </div>
                      <p data-numeric className="text-sm text-[#665F52]">
                        Bill Number: #{checkoutBill.bill_number}
                      </p>

                      <div className="mt-3 flex justify-between text-sm text-[#526157]">
                        <span>Subtotal</span>
                        <span data-numeric>
                          {formatPrice(checkoutBill.subtotal)}
                        </span>
                      </div>

                      <div className="mt-2 flex justify-between text-sm text-[#526157]">
                        <span>GST</span>
                        <span data-numeric>
                          {formatPrice(checkoutBill.gst_total)}
                        </span>
                      </div>

                      <div className="mt-4 flex justify-between border-t border-[#B6A58A]/40 pt-4">
                        <span className="font-bold text-[#173B2F]">
                          Total to Pay
                        </span>

                        <span data-numeric className="text-xl font-bold text-[#355E3B]">
                          {formatPrice(checkoutBill.total_amount)}
                        </span>
                      </div>
                    </div>
                  )}


                  {selectedOnlineMethod ? (
                    <div className="pm-checkout-enter mt-6 rounded-2xl border border-[#B6A58A]/60 bg-white p-5">
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#765F2D]">Online payment selected</p>
                      <h3 className="mt-2 text-xl font-bold text-[#173B2F]">
                        {selectedOnlineMethod === "upi" ? "Pay using UPI" : "Pay using a card"}
                      </h3>
                      <p className="mt-2 text-sm leading-6 text-[#526157]">
                        {selectedOnlineMethod === "upi"
                          ? "Continue to Razorpay Checkout to choose a supported UPI app and complete payment securely."
                          : "Continue to Razorpay Checkout to securely enter your debit or credit card details."}
                      </p>
                      <div className="mt-4 flex items-center justify-between rounded-xl bg-[#F7F5EE] p-4">
                        <span className="text-sm font-medium text-[#173B2F]">Payment status</span>
                        <span className="rounded-full bg-[#F5EBD2] px-3 py-1 text-xs font-semibold text-[#765F2D]">
                          {verificationPending ? "Confirmation pending" : paymentBusy ? "Processing" : "Awaiting payment"}
                        </span>
                      </div>
                      {!verificationPending && (
                        <button
                          type="button"
                          onClick={() => void startOnlinePayment(selectedOnlineMethod)}
                          disabled={paymentBusy}
                          className="mt-4 min-h-12 w-full rounded-full bg-[#355E3B] px-5 py-3 font-semibold text-white transition hover:bg-[#173B2F] disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {paymentBusy ? "Opening secure checkout..." : "Continue with " + (selectedOnlineMethod === "upi" ? "UPI" : "card")}
                        </button>
                      )}
                      {!onlineOrderCreated && !paymentBusy && !verificationPending && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedOnlineMethod(null);
                            setPaymentMessage("");
                          }}
                          className="mt-3 min-h-11 w-full rounded-full border border-[#B6A58A] bg-white px-5 py-3 font-semibold text-[#173B2F] transition hover:bg-[#F7F5EE]"
                        >
                          Choose Pay at Counter instead
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="mt-6 rounded-2xl border border-[#B6A58A]/60 bg-white p-5">
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#765F2D]">Payment method selected</p>
                      <h3 className="mt-2 text-xl font-bold text-[#173B2F]">Pay at your assigned counter</h3>
                      <p className="mt-2 text-sm leading-6 text-[#526157]">
                        Your bill is ready, but no payment has been taken online.
                        Visit the counter shown in your customer dashboard. Store staff
                        will confirm cash or UPI received and update your bill.
                      </p>
                      <div className="mt-4 flex items-center justify-between rounded-xl bg-[#F7F5EE] p-4">
                        <span className="text-sm font-medium text-[#173B2F]">Payment status</span>
                        <span className="rounded-full bg-[#F5EBD2] px-3 py-1 text-xs font-semibold text-[#765F2D]">Pending at counter</span>
                      </div>
                    </div>
                  )}

                  {paymentMessage && (
                    <div
                      role="status"
                      className="mt-4 rounded-xl border border-[#B6A58A]/60 bg-white p-4 text-sm leading-6 text-[#173B2F]"
                    >
                      <p>{paymentMessage}</p>
                      {verificationPending && (
                        <Link
                          href="/customer/dashboard"
                          className="mt-3 inline-flex font-semibold text-[#355E3B] underline hover:text-[#173B2F]"
                        >
                          View order status
                        </Link>
                      )}
                    </div>
                  )}

                  <div className="mt-6 rounded-xl border border-[#A68A45]/30 bg-white/70 p-4 text-sm leading-6 text-[#526157]">
                    Your bill remains pending until the server verifies
                    successful payment. Your products cannot be handed
                    over until payment is confirmed.
                  </div>
                </div>
              </div>
            ) : !sessionId ? (
              <div className="rounded-2xl bg-[#F7F5EE] p-6 text-center sm:p-10">
                <h2 className="text-xl font-bold text-[#173B2F]">
                  No active shopping session
                </h2>

                <p className="mt-2 text-sm text-[#526157]">
                  Start shopping from your dashboard to add products
                  to your cart.
                </p>

                <Link
                  href="/customer/dashboard"
                  className="mt-5 inline-flex rounded-full bg-[#355E3B] px-6 py-3 font-semibold text-white transition hover:bg-[#173B2F]"
                >
                  Go to Dashboard
                </Link>
              </div>
            ) : cartLoading && cart.length === 0 ? (
              <CartSkeleton />
            ) : cart.length === 0 ? (
              <div className="rounded-2xl bg-[#F7F5EE] p-6 text-center sm:p-10">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#A68A45]/10 text-2xl">
                  🛒
                </div>

                <h2 className="mt-4 text-xl font-bold text-[#173B2F]">
                  Your cart is empty
                </h2>

                <p className="mt-2 text-sm text-[#526157]">
                  Scan a product to add it to your shopping list.
                </p>

                <Link
                  href="/customer/scan"
                  className="mt-5 inline-flex rounded-full bg-[#355E3B] px-6 py-3 font-semibold text-white transition hover:bg-[#173B2F]"
                >
                  Scan Products
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-lg font-bold text-[#173B2F]">
                    My Products
                  </h2>

                  <span data-numeric className="rounded-full bg-[#F7F5EE] px-3 py-1.5 text-sm font-semibold text-[#355E3B]">
                    {itemCount} {itemCount === 1 ? "item" : "items"}
                  </span>
                </div>

                {submittedItems.length > 0 && (
                  <div className="rounded-xl border border-[#A68A45]/30 bg-[#F7F5EE] p-4 text-sm text-[#173B2F]">
                    {submittedItems.length} product{" "}
                    {submittedItems.length === 1 ? "has" : "have"} been
                    requested for collection. Only these products
                    will be included in checkout.
                  </div>
                )}

                {cart.map((item) => {
                  const product = item.products;
                  const unitPrice = Number(product?.price ?? 0);
                  const isSubmitted = item.status === "submitted";

                  return (
                    <article
                      key={item.id}
                      className="grid gap-4 rounded-2xl border border-[#B6A58A]/40 p-4 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center sm:p-5"
                    >
                      {product?.image_url ? (
                        <ProductImage
                          src={product.image_url}
                          alt={product.name}
                          width={96}
                          height={96}
                          className="h-20 w-20 rounded-xl bg-[#F7F5EE] object-contain sm:h-24 sm:w-24"
                        />
                      ) : (
                        <div
                          aria-hidden="true"
                          className="flex h-20 w-20 items-center justify-center rounded-xl bg-[#F7F5EE] text-2xl text-[#765F2D] sm:h-24 sm:w-24"
                        >
                          🛍️
                        </div>
                      )}

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-bold text-[#173B2F]">
                            {product?.name ?? "Product details unavailable"}
                          </h3>

                          {isSubmitted && (
                            <span className="rounded-full bg-[#A68A45]/15 px-3 py-1 text-xs font-semibold text-[#765D27]">
                              Requested for Collection
                            </span>
                          )}

                          {!isSubmitted && (
                            <span className="rounded-full bg-[#355E3B]/10 px-3 py-1 text-xs font-semibold text-[#355E3B]">
                              In Cart
                            </span>
                          )}
                        </div>

                        {product ? (
                          <>
                            <p data-numeric className="mt-1 text-sm text-[#526157]">
                              {formatPrice(unitPrice)}{" "}
                              {product.unit ? `/ ${product.unit}` : "each"}
                            </p>

                            <p data-numeric className="mt-2 font-semibold text-[#355E3B]">
                              Subtotal:{" "}
                              {formatPrice(unitPrice * item.quantity)}
                            </p>

                            <p data-numeric className="mt-1 text-xs text-[#665F52]">
                              Available stock: {item.stock_quantity}
                            </p>

                            {!isSubmitted &&
                              item.quantity > item.stock_quantity && (
                                <p className="mt-1 text-sm font-medium text-red-700">
                                  Your cart quantity exceeds current stock.
                                  Please reduce it.
                                </p>
                              )}
                          </>
                        ) : (
                          <p className="mt-1 text-sm text-red-700">
                            Price and subtotal unavailable
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
                        {isSubmitted ? (
                          <div data-numeric className="text-sm font-semibold text-[#765D27]">
                            Quantity: {item.quantity}
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center gap-3">
                              <button
                                type="button"
                                onClick={() => void changeQuantity(item, -1)}
                                disabled={cartBusy}
                                aria-label={`Decrease quantity of ${product?.name ?? "product"}`}
                                className="h-10 w-10 rounded-full border border-[#B6A58A] text-lg font-bold text-[#173B2F] transition hover:bg-[#F7F5EE] disabled:opacity-50"
                              >
                                −
                              </button>

                              <span data-numeric className="min-w-6 text-center font-semibold text-[#173B2F]">
                                {item.quantity}
                              </span>

                              <button
                                type="button"
                                onClick={() => void changeQuantity(item, 1)}
                                disabled={
                                  cartBusy ||
                                  !product ||
                                  item.quantity >= item.stock_quantity
                                }
                                aria-label={`Increase quantity of ${product?.name ?? "product"}`}
                                title={
                                  item.quantity >= item.stock_quantity
                                    ? "Maximum available stock reached"
                                    : "Increase quantity"
                                }
                                className="h-10 w-10 rounded-full bg-[#355E3B] text-lg font-bold text-white transition hover:bg-[#173B2F] disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                +
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => void removeItem(item.id)}
                              disabled={cartBusy}
                              className="text-sm font-semibold text-red-600 hover:text-red-800 disabled:opacity-50"
                            >
                              Remove
                            </button>
                            <button
                              type="button"
                              onClick={() => void requestCollection(item)}
                              disabled={cartBusy || requestingItemId !== null || !product || item.quantity > item.stock_quantity}
                              className="min-h-11 rounded-full bg-[#355E3B] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#173B2F] disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {requestingItemId === item.id ? "Sending request..." : "Request Collection"}
                            </button>
                          </>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {checkoutStep === "cart" && (
              <>
                <div className="mt-6 border-t border-[#B6A58A]/50 pt-5">
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-lg font-semibold text-[#173B2F]">
                      Estimated requested products total
                    </span>

                    <span className="text-2xl font-bold text-[#355E3B]">
                      {hasUnavailableRequestedProducts
                        ? "Unavailable"
                        : formatPrice(requestedTotal)}
                    </span>
                  </div>

                  <p className="mt-2 text-sm text-[#526157]">
                    Only products marked &quot;Requested for Collection&quot;
                    are included in this checkout estimate.
                  </p>

                  {activeItems.length > 0 && (
                    <p className="mt-2 text-sm text-[#765D27]">
                      {activeItems.length} product
                      {activeItems.length === 1 ? " is" : "s are"} still
                      in your cart and will not be included until requested.
                    </p>
                  )}

                  {hasUnavailableRequestedProducts && (
                    <p className="mt-2 text-sm text-red-700">
                      Some requested product details could not be loaded.
                      Please refresh your cart.
                    </p>
                  )}
                </div>

                <div className="mt-6">
                  <button
                    type="button"
                    onClick={() => setCheckoutStep("confirmation")}
                    disabled={
                      !sessionId ||
                      submittedItems.length === 0 ||
                      hasUnavailableRequestedProducts ||
                      cartBusy ||
                      cartLoading
                    }
                    className="w-full rounded-full bg-[#173B2F] px-6 py-4 font-semibold text-white transition hover:bg-[#355E3B] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {submittedItems.length === 0
                      ? "Request a Product First"
                      : "Checkout"}
                  </button>

                  <p className="mt-3 text-center text-sm text-[#526157]">
                    {submittedItems.length === 0
                      ? "Request collection for at least one product before checkout."
                      : "Only your requested products will be included in the bill."}
                  </p>

                  <p className="mt-2 text-center text-sm">
                    <Link
                      href="/customer/scan"
                      className="font-semibold text-[#355E3B] underline hover:text-[#173B2F]"
                    >
                      Continue scanning
                    </Link>
                  </p>
                </div>
              </>
            )}
          </div>
        </section>

        <p className="mt-5 text-center text-sm text-[#665F52]">
          Scan. Select. Collect.
        </p>
      </div>
      {undoItem && (
        <div
          role="status"
          className="pm-safe-area fixed inset-x-0 bottom-0 z-40 flex justify-center"
        >
          <div className="flex w-full max-w-xl items-center justify-between gap-4 rounded-2xl border border-[#B6A58A]/60 bg-white p-3 shadow-xl sm:mb-4">
            <p className="min-w-0 text-sm text-[#173B2F]">
              Removed {undoItem.products?.name ?? "product"}.
            </p>
            <button
              type="button"
              onClick={() => void undoRemove()}
              disabled={cartBusy}
              className="min-h-11 shrink-0 rounded-full px-4 font-semibold text-[#355E3B] hover:bg-[#F7F5EE] disabled:opacity-50"
            >
              Undo
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
