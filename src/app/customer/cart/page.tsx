
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { ProductImage } from "@/components/ui/product-image";
import { CartSkeleton } from "@/components/ui/skeleton";
import { CardCheckout } from "@/components/payment/card-checkout";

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
type PaymentMethodChoice = "counter" | "online";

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
  config?: { display: { hide: { method: string }[]; preferences: { show_default_blocks: boolean } } };
  theme?: { color: string };
  modal?: { ondismiss?: () => void };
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
  const [undoItem, setUndoItem] = useState<CartItem | null>(null);
  const undoTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [errorMessage, setErrorMessage] = useState("");
  const [checkoutStep, setCheckoutStep] = useState<CheckoutStep>("cart");

  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [checkoutBill, setCheckoutBill] =
    useState<CheckoutBill | null>(null);
  const [selectedPaymentMethod, setSelectedPaymentMethod] =
    useState<PaymentMethodChoice>("counter");
  const [paymentBusy, setPaymentBusy] = useState(false);
  const [paymentMessage, setPaymentMessage] = useState("");
  const [verificationPending, setVerificationPending] = useState(false);
  const [paymentSuccess, setPaymentSuccess] = useState(false);

  useEffect(
    () => () => {
      if (undoTimeoutRef.current) clearTimeout(undoTimeoutRef.current);
    },
    []
  );

  useEffect(() => {
    const billId = checkoutBill?.bill_id ?? "";
    if (!billId || selectedPaymentMethod !== "online") return;

    let active = true;

    async function refreshOnlinePaymentStatus() {
      try {
        const response = await fetch(
          `/api/payments/razorpay/status?billId=${encodeURIComponent(billId)}`,
          { cache: "no-store" }
        );
        if (!response.ok) return;

        const result = await response.json();
        if (!active) return;

        if (result.status === "paid") {
          setPaymentBusy(false);
          setVerificationPending(false);
          setPaymentSuccess(true);
          setPaymentMessage("Payment confirmed. Your bill is marked as paid.");
        } else if (result.paymentStatus === "failed") {
          setPaymentBusy(false);
          setVerificationPending(false);
          setPaymentMessage("The payment was not completed. You can retry online payment.");
        }
      } catch (error) {
        console.warn("Payment status refresh failed:", error);
      }
    }

    void refreshOnlinePaymentStatus();
    const interval = window.setInterval(() => {
      void refreshOnlinePaymentStatus();
    }, 5000);

    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [checkoutBill?.bill_id, selectedPaymentMethod, router]);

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

  async function submitCheckout(method: PaymentMethodChoice) {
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
      setSelectedPaymentMethod(method);

      try {
        window.sessionStorage.setItem(storageKey, window.crypto.randomUUID());
      } catch (storageError) {
        console.warn("Could not rotate the checkout idempotency key:", storageError);
      }

      
      setCheckoutStep("payment");
      if (method === "online") void startOnlinePayment(generatedBill);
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

  async function startOnlinePayment(bill: CheckoutBill) {
    if (paymentBusy) return;

    setPaymentBusy(true);
    setPaymentMessage("");
    setVerificationPending(false);
    setPaymentSuccess(false);
    setErrorMessage("");

    try {
      const scriptLoaded = await loadRazorpayScript();

      if (!scriptLoaded || !window.Razorpay) {
        throw new Error("Could not load the payment window. Please try again.");
      }

      const orderResponse = await fetch("/api/payments/razorpay/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ billId: bill.bill_id }),
      });

      const orderData = await orderResponse.json();

      if (!orderResponse.ok) {
        throw new Error(orderData.error || "Could not start online payment.");
      }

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
        config: {
          display: {
            hide: [
              { method: "wallet" },
              { method: "emi" },
              { method: "paylater" },
              { method: "cardless_emi" },
              { method: "bank_transfer" },
              { method: "cod" },
            ],
            preferences: { show_default_blocks: true },
          },
        },
        theme: { color: "#173B2F" },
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

            setPaymentSuccess(true);
            setPaymentMessage(
              "Payment verified successfully. Your bill is now marked as paid."
            );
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
        setPaymentSuccess(false);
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
          : "We couldn't start online payment. Your bill remains pending; please retry."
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

                <p className="mt-5 text-sm font-semibold uppercase tracking-wider text-[#A68A45]">
                  Before checkout
                </p>

                <h2 className="mt-2 text-2xl font-bold text-[#173B2F] sm:text-3xl">
                  Have you finished shopping?
                </h2>

                <p className="mt-3 text-sm leading-6 text-gray-600">
                  Confirm that you have finished shopping. You will then
                  choose how you want to pay. Products still in your cart
                  will not be included in the bill.
                </p>

                <div className="mt-5 rounded-xl border border-[#B6A58A]/50 bg-white p-4 text-left">
                  <div className="flex justify-between gap-3 text-sm">
                    <span className="text-gray-600">
                      Requested products
                    </span>
                    <span data-numeric className="font-semibold text-[#173B2F]">
                      {submittedItems.length}
                    </span>
                  </div>

                  <div className="mt-2 flex justify-between gap-3 text-sm">
                    <span className="text-gray-600">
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
                    onClick={() => setCheckoutStep("payment-choice")}
                    disabled={
                      checkoutBusy ||
                      submittedItems.length === 0 ||
                      hasUnavailableRequestedProducts
                    }
                    className="min-h-12 rounded-full bg-[#355E3B] px-6 py-3 font-semibold text-white transition hover:bg-[#173B2F] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    I have completed shopping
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
              <div className="mx-auto max-w-xl rounded-2xl bg-[#F7F5EE] p-6 sm:p-8">
                <p className="text-sm font-semibold uppercase tracking-wider text-[#A68A45]">
                  Payment method
                </p>
                <h2 className="mt-2 text-2xl font-bold text-[#173B2F] sm:text-3xl">
                  How would you like to pay?
                </h2>
                <p className="mt-2 text-sm leading-6 text-gray-600">
                  Your bill is created after you select a payment method.
                  Choose Pay at counter to generate your digital bill now.
                </p>

                <div className="mt-6 rounded-xl border border-[#B6A58A]/50 bg-white p-4">
                  <div className="flex justify-between gap-3 text-sm text-gray-600">
                    <span>Requested products</span>
                    <strong className="text-[#173B2F]">{submittedItems.length}</strong>
                  </div>
                  <div className="mt-2 flex justify-between gap-3">
                    <span className="font-semibold text-[#173B2F]">Estimated total</span>
                    <strong data-numeric className="text-xl text-[#355E3B]">
                      {formatPrice(requestedTotal)}
                    </strong>
                  </div>
                </div>

                <div className="mt-6 grid gap-3">
                  <button
                    type="button"
                    onClick={() => void submitCheckout("counter")}
                    disabled={checkoutBusy || submittedItems.length === 0 || hasUnavailableRequestedProducts}
                    className="min-h-14 rounded-xl bg-[#355E3B] px-5 py-4 text-left text-white transition hover:bg-[#173B2F] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <span className="block font-semibold">
                      {checkoutBusy ? "Generating your bill..." : "Pay at counter"}
                    </span>
                    <span className="mt-1 block text-sm text-white/80">
                      Generate your digital bill and pay at the assigned store counter.
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void submitCheckout("online")}
                    disabled={checkoutBusy || submittedItems.length === 0 || hasUnavailableRequestedProducts}
                    className="min-h-14 rounded-xl border border-[#B6A58A]/60 bg-white px-5 py-4 text-left text-[#173B2F] transition hover:bg-[#F7F5EE] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <span className="block font-semibold">
                      {checkoutBusy ? "Preparing secure payment..." : "Pay online with Razorpay"}
                    </span>
                    <span className="mt-1 block text-sm text-gray-600">
                      Pay securely using UPI, cards or netbanking after staff verifies your products.
                    </span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setCheckoutStep("confirmation")}
                  disabled={checkoutBusy}
                  className="mt-5 min-h-11 w-full rounded-full border border-[#B6A58A] bg-white px-5 py-3 font-semibold text-[#173B2F] hover:bg-white/70 disabled:opacity-60"
                >
                  Back
                </button>
              </div>
            ) : checkoutStep === "payment" ? (
              <div className="mx-auto max-w-2xl">
                <div className="rounded-2xl bg-[#F7F5EE] p-5 sm:p-8">
                  <p className="text-sm font-semibold uppercase tracking-wider text-[#A68A45]">
                    Bill generated
                  </p>

                  <h2 className="mt-2 text-2xl font-bold text-[#173B2F] sm:text-3xl">
                    Your PocketMart bill
                  </h2>

                  <p className="mt-2 text-sm leading-6 text-gray-600">
                    {selectedPaymentMethod === "online"
                      ? "Your bill is ready. Complete payment securely through Razorpay. Your order is confirmed only after payment is verified."
                      : "Your digital bill is ready. Show this bill at your assigned counter and pay the amount there."}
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
                      <p data-numeric className="text-sm text-gray-500">
                        Bill Number: #{checkoutBill.bill_number}
                      </p>

                      <div className="mt-3 flex justify-between text-sm text-gray-600">
                        <span>Subtotal</span>
                        <span data-numeric>
                          {formatPrice(checkoutBill.subtotal)}
                        </span>
                      </div>

                      <div className="mt-2 flex justify-between text-sm text-gray-600">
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


                  <div className="mt-6 rounded-2xl border border-[#B6A58A]/60 bg-white p-5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#A68A45]">Payment method selected</p>
                    {selectedPaymentMethod === "online" ? (
                      <>
                        <h3 className="mt-2 text-xl font-bold text-[#173B2F]">Pay online with Razorpay</h3>
                        <p className="mt-2 text-sm leading-6 text-gray-600">
                          Use UPI, debit or credit card, or netbanking. Do not retry if your bank has already confirmed a payment and the status is still updating.
                        </p>
                        <div className="mt-4 flex items-center justify-between rounded-xl bg-[#F7F5EE] p-4">
                          <span className="text-sm font-medium text-[#173B2F]">Payment status</span>
                          <span className="rounded-full bg-[#F5EBD2] px-3 py-1 text-xs font-semibold text-[#765F2D]">
                            {verificationPending ? "Confirmation pending" : paymentBusy ? "Opening payment" : "Awaiting payment"}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => checkoutBill && void startOnlinePayment(checkoutBill)}
                          disabled={paymentBusy || verificationPending || !checkoutBill}
                          className="mt-4 min-h-12 w-full rounded-full bg-[#355E3B] px-5 py-3 font-semibold text-white transition hover:bg-[#173B2F] disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {verificationPending
                            ? "Waiting for payment confirmation..."
                            : paymentBusy
                              ? "Processing..."
                              : "Retry online payment"}
                        </button>
                      </>
                    ) : (
                      <>
                        <h3 className="mt-2 text-xl font-bold text-[#173B2F]">Pay at your assigned counter</h3>
                        <p className="mt-2 text-sm leading-6 text-gray-600">
                          No online payment has been started. Visit the counter shown in your customer dashboard. Store staff will confirm cash or UPI received and update your bill.
                        </p>
                        <div className="mt-4 flex items-center justify-between rounded-xl bg-[#F7F5EE] p-4">
                          <span className="text-sm font-medium text-[#173B2F]">Payment status</span>
                          <span className="rounded-full bg-[#F5EBD2] px-3 py-1 text-xs font-semibold text-[#765F2D]">Pending at counter</span>
                        </div>
                      </>
                    )}
                  </div>

                  {paymentMessage && (
                    <p
                      role="status"
                      className="mt-4 rounded-xl border border-[#B6A58A]/60 bg-white p-4 text-sm leading-6 text-[#173B2F]"
                    >
                      {paymentMessage}
                    </p>
                  )}

                  <div className="mt-6 rounded-xl border border-[#A68A45]/30 bg-white/70 p-4 text-sm leading-6 text-gray-600">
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

                <p className="mt-2 text-sm text-gray-600">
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

                <p className="mt-2 text-sm text-gray-600">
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
                          className="flex h-20 w-20 items-center justify-center rounded-xl bg-[#F7F5EE] text-2xl text-[#A68A45] sm:h-24 sm:w-24"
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
                            <p data-numeric className="mt-1 text-sm text-gray-600">
                              {formatPrice(unitPrice)}{" "}
                              {product.unit ? `/ ${product.unit}` : "each"}
                            </p>

                            <p data-numeric className="mt-2 font-semibold text-[#355E3B]">
                              Subtotal:{" "}
                              {formatPrice(unitPrice * item.quantity)}
                            </p>

                            <p data-numeric className="mt-1 text-xs text-gray-500">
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

                  <p className="mt-2 text-sm text-gray-600">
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
                    className="w-full rounded-full bg-[#A68A45] px-6 py-4 font-semibold text-white transition hover:bg-[#8F7539] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {submittedItems.length === 0
                      ? "Request a Product First"
                      : "Checkout"}
                  </button>

                  <p className="mt-3 text-center text-sm text-gray-600">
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

        <p className="mt-5 text-center text-sm text-gray-500">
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
