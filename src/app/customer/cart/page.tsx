
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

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

type CheckoutStep = "cart" | "confirmation" | "payment";
type PaymentChoice = "online" | "collection";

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

export default function CustomerCartPage() {
  const router = useRouter();

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [sessionCode, setSessionCode] = useState("");
  const [accessLoading, setAccessLoading] = useState(true);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartLoading, setCartLoading] = useState(false);
  const [cartBusy, setCartBusy] = useState(false);

  const [errorMessage, setErrorMessage] = useState("");
  const [checkoutStep, setCheckoutStep] = useState<CheckoutStep>("cart");
  const [paymentChoice, setPaymentChoice] =
    useState<PaymentChoice | null>(null);

  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [checkoutBill, setCheckoutBill] =
    useState<CheckoutBill | null>(null);
  const [paymentBusy, setPaymentBusy] = useState(false);
  const [paymentMessage, setPaymentMessage] = useState("");
  const [verificationPending, setVerificationPending] = useState(false);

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

      const items = data || [];

      const productIds = items
        .map((item: any) => item.products?.id)
        .filter(Boolean);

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
        items.map((item: any) => ({
          ...item,
          stock_quantity: stockMap.get(item.products?.id) ?? 0,
        })) as CartItem[]
      );
    } catch (error) {
      console.error("Cart loading error:", error);

      const message =
        typeof error === "object" &&
        error !== null &&
        "message" in error &&
        typeof error.message === "string"
          ? error.message
          : "Could not load your cart.";

      setErrorMessage(message);
    } finally {
      setCartLoading(false);
    }
  }, [sessionId]);

  useEffect(() => {
    if (sessionId) void loadCart();
  }, [sessionId, loadCart]);

  // Change quantity only for products that have not been requested.
  async function changeQuantity(item: CartItem, change: number) {
    if (!sessionId || cartBusy || item.status !== "active") return;

    setCartBusy(true);
    setErrorMessage("");

    try {
      const supabase = createClient();
      const newQuantity = item.quantity + change;

      if (change > 0) {
        if (!item.products?.id) {
          throw new Error("Product details are unavailable.");
        }

        const { data: inventory, error: inventoryError } =
          await supabase
            .from("inventory")
            .select("stock_quantity")
            .eq("product_id", item.products.id)
            .maybeSingle();

        if (inventoryError) throw inventoryError;

        const availableStock = Number(
          inventory?.stock_quantity ?? 0
        );

        if (newQuantity > availableStock) {
          setErrorMessage(
            availableStock === 0
              ? `${item.products.name} is currently out of stock.`
              : `Only ${availableStock} units of ${item.products.name} are available.`
          );
          return;
        }
      }

      const { error } =
        newQuantity <= 0
          ? await supabase
              .from("shopping_cart_items")
              .delete()
              .eq("id", item.id)
              .eq("shopping_session_id", sessionId)
              .eq("status", "active")
          : await supabase
              .from("shopping_cart_items")
              .update({
                quantity: newQuantity,
                updated_at: new Date().toISOString(),
              })
              .eq("id", item.id)
              .eq("shopping_session_id", sessionId)
              .eq("status", "active");

      if (error) throw error;

      await loadCart();
    } catch (error) {
      console.error("Cart quantity update error:", error);

      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Could not update the quantity. Please try again."
      );
    } finally {
      setCartBusy(false);
    }
  }

  async function removeItem(itemId: string) {
    if (!sessionId || cartBusy) return;

    setCartBusy(true);
    setErrorMessage("");

    try {
      const supabase = createClient();

      const { error } = await supabase
        .from("shopping_cart_items")
        .delete()
        .eq("id", itemId)
        .eq("shopping_session_id", sessionId)
        .eq("status", "active");

      if (error) throw error;

      await loadCart();
    } catch (error) {
      console.error("Cart item removal error:", error);
      setErrorMessage("Could not remove this product. Please try again.");
    } finally {
      setCartBusy(false);
    }
  }

  async function submitCheckout() {
    if (
      checkoutBusy ||
      !sessionId ||
      submittedItems.length === 0
    ) {
      return;
    }

    setCheckoutBusy(true);
    setErrorMessage("");

    try {
      const supabase = createClient();

      const { data, error } = await supabase.rpc(
        "submit_cart_for_checkout"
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

      setCheckoutBill({
        cart_id: result.cart_id,
        bill_id: result.bill_id,
        bill_number: Number(result.bill_number),
        subtotal: Number(result.subtotal),
        gst_total: Number(result.gst_total),
        total_amount: Number(result.total_amount),
        bill_status: result.bill_status,
      });

      setPaymentChoice(null);
      setCheckoutStep("payment");
    } catch (error) {
      console.error("Checkout submission error:", error);

      const message =
        typeof error === "object" &&
        error !== null &&
        "message" in error &&
        typeof error.message === "string"
          ? error.message
          : "Checkout failed. Please try again.";

      setErrorMessage(message);
    } finally {
      setCheckoutBusy(false);
    }
  }

  async function startOnlinePayment() {
    if (!checkoutBill || paymentBusy) return;

    setPaymentBusy(true);
    setPaymentMessage("");
    setErrorMessage("");

    try {
      // Load Razorpay Checkout.js.
      const scriptLoaded = await loadRazorpayScript();

      if (!scriptLoaded || !window.Razorpay) {
        throw new Error("Could not load the payment window. Please try again.");
      }

      // Ask our server to create or reuse an order for this bill.
      const orderResponse = await fetch("/api/payments/razorpay/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ billId: checkoutBill.bill_id }),
      });

      const orderData = await orderResponse.json();

      if (!orderResponse.ok) {
        throw new Error(orderData.error || "Could not start online payment.");
      }

      // Open Razorpay Checkout.
      const RazorpayCheckout = window.Razorpay;

      if (!RazorpayCheckout) {
        throw new Error("Razorpay Checkout is unavailable. Please try again.");
      }

      const razorpay = new RazorpayCheckout({
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency,
        name: "PocketMart",
        description: `Bill #${checkoutBill.bill_number}`,
        order_id: orderData.orderId,
        handler: async (response) => {
          try {
            const verifyResponse = await fetch(
              "/api/payments/razorpay/verify",
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  billId: checkoutBill.bill_id,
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
              error instanceof Error
                ? error.message
                : "Payment confirmation is pending. Please do not pay again."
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
          : "Could not start online payment. Please try again."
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
      <main className="flex min-h-screen items-center justify-center bg-[#F7F5EE] px-4">
        <p className="font-medium text-[#173B2F]">
          Checking your shopping session...
        </p>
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
                  Shopping ID: {sessionCode}
                </span>
              )}
            </div>
          </header>

          <div className="p-5 sm:p-8">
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
                  Confirm to generate your bill for the products
                  you have requested for collection. Products still
                  in your cart will not be included.
                </p>

                <div className="mt-5 rounded-xl border border-[#B6A58A]/50 bg-white p-4 text-left">
                  <div className="flex justify-between gap-3 text-sm">
                    <span className="text-gray-600">
                      Requested products
                    </span>
                    <span className="font-semibold text-[#173B2F]">
                      {submittedItems.length}
                    </span>
                  </div>

                  <div className="mt-2 flex justify-between gap-3 text-sm">
                    <span className="text-gray-600">
                      Estimated total
                    </span>
                    <span className="font-bold text-[#355E3B]">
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
                    {checkoutBusy
                      ? "Generating bill..."
                      : "Confirm and Generate Bill"}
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
                    Your bill has been generated. Review the amount and
                    choose how you would like to pay.
                  </p>

                  {checkoutBill && (
                    <div className="mt-5 rounded-xl border border-[#B6A58A]/50 bg-white p-5">
                      <p className="text-sm text-gray-500">
                        Bill Number: #{checkoutBill.bill_number}
                      </p>

                      <div className="mt-3 flex justify-between text-sm text-gray-600">
                        <span>Subtotal</span>
                        <span>
                          {formatPrice(checkoutBill.subtotal)}
                        </span>
                      </div>

                      <div className="mt-2 flex justify-between text-sm text-gray-600">
                        <span>GST</span>
                        <span>
                          {formatPrice(checkoutBill.gst_total)}
                        </span>
                      </div>

                      <div className="mt-4 flex justify-between border-t border-[#B6A58A]/40 pt-4">
                        <span className="font-bold text-[#173B2F]">
                          Total to Pay
                        </span>

                        <span className="text-xl font-bold text-[#355E3B]">
                          {formatPrice(checkoutBill.total_amount)}
                        </span>
                      </div>
                    </div>
                  )}

                  <p className="mt-7 text-sm font-semibold uppercase tracking-wider text-[#A68A45]">
                    Payment options
                  </p>

                  <h3 className="mt-2 text-xl font-bold text-[#173B2F]">
                    How would you like to pay?
                  </h3>

                  <div className="mt-6 grid gap-4 sm:grid-cols-2">
                    <button
                      type="button"
                      aria-pressed={paymentChoice === "online"}
                      onClick={() => setPaymentChoice("online")}
                      className={`min-h-36 rounded-2xl border p-5 text-left transition ${
                        paymentChoice === "online"
                          ? "border-[#355E3B] bg-white ring-2 ring-[#355E3B]/20"
                          : "border-[#B6A58A]/60 bg-white hover:border-[#355E3B]"
                      }`}
                    >
                      <span className="block font-bold text-[#173B2F]">
                        Pay Online
                      </span>

                      <span className="mt-2 block text-sm leading-6 text-gray-600">
                        Pay using supported online payment methods.
                      </span>
                    </button>

                    <button
                      type="button"
                      aria-pressed={paymentChoice === "collection"}
                      onClick={() => setPaymentChoice("collection")}
                      className={`min-h-36 rounded-2xl border p-5 text-left transition ${
                        paymentChoice === "collection"
                          ? "border-[#355E3B] bg-white ring-2 ring-[#355E3B]/20"
                          : "border-[#B6A58A]/60 bg-white hover:border-[#355E3B]"
                      }`}
                    >
                      <span className="block font-bold text-[#173B2F]">
                        Pay at Collection Counter
                      </span>

                      <span className="mt-2 block text-sm leading-6 text-gray-600">
                        Pay at the counter when collecting your products.
                      </span>
                    </button>
                  </div>

                  {paymentChoice === "online" && (
                    <div className="mt-5 space-y-3">
                      <p className="rounded-xl border border-[#B6A58A]/60 bg-white p-4 text-sm leading-6 text-[#173B2F]">
                        Pay securely using the payment methods available
                        through Razorpay.
                      </p>

                      <button
                        type="button"
                        onClick={() => void startOnlinePayment()}
                        disabled={paymentBusy || verificationPending || !checkoutBill}
                        className="w-full rounded-full bg-[#355E3B] px-6 py-4 font-semibold text-white transition hover:bg-[#173B2F] disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {verificationPending
                          ? "Payment Confirmation Pending"
                          : paymentBusy
                            ? "Opening payment..."
                            : `Pay ${checkoutBill ? formatPrice(checkoutBill.total_amount) : ""}`}
                      </button>
                    </div>
                  )}

                  {paymentChoice === "collection" && (
                    <p
                      role="status"
                      className="mt-5 rounded-xl border border-[#B6A58A]/60 bg-white p-4 text-sm leading-6 text-[#173B2F]"
                    >
                      Payment-at-counter recording is not connected yet.
                    </p>
                  )}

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
              <p className="rounded-2xl bg-[#F7F5EE] p-8 text-center text-[#6B756D]">
                Loading your cart...
              </p>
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

                  <span className="rounded-full bg-[#F7F5EE] px-3 py-1.5 text-sm font-semibold text-[#355E3B]">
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
                        <img
                          src={product.image_url}
                          alt={product.name}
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
                            <p className="mt-1 text-sm text-gray-600">
                              {formatPrice(unitPrice)}{" "}
                              {product.unit ? `/ ${product.unit}` : "each"}
                            </p>

                            <p className="mt-2 font-semibold text-[#355E3B]">
                              Subtotal:{" "}
                              {formatPrice(unitPrice * item.quantity)}
                            </p>

                            <p className="mt-1 text-xs text-gray-500">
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
                          <div className="text-sm font-semibold text-[#765D27]">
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

                              <span className="min-w-6 text-center font-semibold text-[#173B2F]">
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
                    Only products marked "Requested for Collection"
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
    </main>
  );
}
