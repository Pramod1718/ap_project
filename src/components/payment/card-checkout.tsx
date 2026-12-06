"use client";

import { useEffect, useState } from "react";

type CardCheckoutProps = {
  amount: number;
  billNumber?: number;
  processing?: boolean;
  success?: boolean;
  message?: string;
  onPay: () => void;
  onDemoSuccess?: () => void;
  onReset?: () => void;
};

function money(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value);
}

export function CardCheckout({
  amount,
  billNumber,
  processing = false,
  success = false,
  message = "",
  onPay,
  onDemoSuccess,
  onReset,
}: CardCheckoutProps) {
  const [showBack, setShowBack] = useState(false);
  const [demoMode, setDemoMode] = useState(true);
  const [demoProcessing, setDemoProcessing] = useState(false);
  const [demoSuccess, setDemoSuccess] = useState(false);

  useEffect(() => {
    if (!demoProcessing) return;
    const timeout = window.setTimeout(() => {
      setDemoProcessing(false);
      setDemoSuccess(true);
      onDemoSuccess?.();
    }, 1900);
    return () => window.clearTimeout(timeout);
  }, [demoProcessing, onDemoSuccess]);

  const isProcessing = processing || demoProcessing;
  const isSuccess = success || demoSuccess;

  function resetDemo() {
    setDemoProcessing(false);
    setDemoSuccess(false);
    setShowBack(false);
    onReset?.();
  }

  function pay() {
    if (demoMode) {
      setDemoSuccess(false);
      setDemoProcessing(true);
      return;
    }
    onPay();
  }

  return (
    <main className="min-h-[calc(100vh-3rem)] bg-[#f3f4f6] px-3 py-5 sm:px-6 sm:py-8">
      <div className="mx-auto w-full max-w-[400px] overflow-hidden rounded-[30px] bg-white shadow-[0_24px_70px_rgba(15,23,42,0.16)]">
        <header className="relative isolate min-h-[126px] overflow-hidden bg-[#254edb] px-6 pb-12 pt-6 text-white">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={resetDemo}
              aria-label="Back to cart"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-2xl transition hover:bg-white/25"
            >
              ‹
            </button>
            <h1 className="text-lg font-semibold tracking-wide">Add New Card</h1>
            <span className="w-10" aria-hidden="true" />
          </div>
          <div className="absolute -bottom-10 left-[-8%] h-20 w-[116%] rounded-[50%] bg-white" />
        </header>

        <section className="relative px-5 pb-5 pt-1 sm:px-6">
          <div className="relative z-10 -mt-2 [perspective:1100px]">
            <div
              className={`relative aspect-[1.62/1] w-full rounded-[19px] shadow-[0_18px_32px_rgba(15,23,42,0.22)] transition-transform duration-700 [transform-style:preserve-3d] ${showBack ? "[transform:rotateY(180deg)]" : ""} ${isProcessing ? "shadow-[0_0_35px_rgba(239,68,68,0.38)]" : ""} ${isSuccess ? "shadow-[0_0_38px_rgba(22,163,74,0.35)]" : ""}`}
            >
              <div className="absolute inset-0 overflow-hidden rounded-[19px] bg-gradient-to-br from-[#222a47] via-[#171d33] to-[#111626] p-5 text-white [backface-visibility:hidden]">
                <div className="flex items-start justify-between">
                  <div className="flex items-center">
                    <span className="h-8 w-8 rounded-full bg-[#e43d3d]" />
                    <span className="-ml-3 h-8 w-8 rounded-full bg-[#f59e0b]/95 mix-blend-screen" />
                  </div>
                  <span className="text-xs tracking-[0.18em] text-white/75">12/29</span>
                </div>
                <div className="mt-7 whitespace-nowrap text-[clamp(15px,4.4vw,20px)] font-medium tracking-[0.14em]">
                  •••• •••• •••• 3445
                </div>
                <div className="mt-5">
                  <p className="text-[9px] uppercase tracking-[0.22em] text-white/55">Card Holder</p>
                  <p className="mt-1 text-sm font-semibold tracking-[0.2em]">POCKETMART CUSTOMER</p>
                </div>
                <div className="absolute bottom-4 right-5 text-[10px] font-semibold tracking-[0.24em] text-white/55">PREVIEW</div>
              </div>
              <div className="absolute inset-0 overflow-hidden rounded-[19px] bg-gradient-to-br from-[#222a47] to-[#111626] pt-7 [backface-visibility:hidden] [transform:rotateY(180deg)]">
                <div className="h-10 bg-[#080d1b]" />
                <div className="mx-5 mt-5 flex h-9 items-center justify-end rounded bg-[#f4f2ed] px-3 text-sm tracking-[0.32em] text-[#263047]">•••</div>
                <p className="mx-5 mt-3 text-[8px] leading-3 text-white/50">Card details are entered only in Razorpay's secure checkout. This visual card is a non-interactive preview.</p>
              </div>
            </div>
          </div>

          <div className="mt-5 flex items-center justify-between">
            <p className="text-sm font-semibold text-[#172033]">Card preview</p>
            <button
              type="button"
              onClick={() => setShowBack((value) => !value)}
              className="text-xs font-semibold text-[#254edb] underline underline-offset-4"
            >
              {showBack ? "Show front" : "Show back"}
            </button>
          </div>

          {isSuccess ? (
            <div className="flex min-h-[310px] flex-col items-center justify-center py-8 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#16a34a] text-3xl text-white shadow-[0_0_0_10px_rgba(22,163,74,0.10)]">✓</div>
              <h2 className="mt-5 text-xl font-bold text-[#172033]">Payment Successful!</h2>
              <p className="mt-2 max-w-[270px] text-sm leading-6 text-slate-500">
                Your transaction of {money(amount)} has been processed successfully.
              </p>
              <button type="button" onClick={resetDemo} className="mt-7 rounded-full bg-[#254edb] px-7 py-3 text-sm font-semibold text-white hover:bg-[#1d3fb8]">
                Reset / Pay Again
              </button>
            </div>
          ) : isProcessing ? (
            <div className="flex min-h-[310px] flex-col items-center justify-center py-8 text-center">
              <div className="h-10 w-10 animate-spin rounded-full border-[3px] border-[#dbe3ff] border-t-[#254edb]" />
              <h2 className="mt-5 text-base font-semibold text-[#172033]">Processing Transaction...</h2>
              <p className="mt-2 text-sm text-slate-500">Please wait while we confirm the payment.</p>
            </div>
          ) : (
            <>
              <div className="mt-5 space-y-4">
                <div>
                  <label className="mb-2 block text-xs font-semibold text-slate-700">Card Number</label>
                  <button type="button" onClick={() => setShowBack(false)} className="flex min-h-12 w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 text-left text-sm text-slate-500">
                    <span>Enter securely in Razorpay Checkout</span>
                    <span className="rounded-md bg-white px-2 py-1 text-[10px] font-bold tracking-wider text-[#254edb]">CARD</span>
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <span className="mb-2 block text-xs font-semibold text-slate-700">Expiry Date</span>
                    <div className="flex min-h-12 items-center rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm text-slate-400">MM / YY</div>
                  </div>
                  <div>
                    <span className="mb-2 block text-xs font-semibold text-slate-700">CVV</span>
                    <button type="button" onClick={() => setShowBack(true)} className="min-h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 text-left text-sm text-slate-400">Entered securely by Razorpay</button>
                  </div>
                </div>
                <div>
                  <span className="mb-2 block text-xs font-semibold text-slate-700">Name on Card</span>
                  <div className="flex min-h-12 items-center rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm text-slate-400">Provided securely in payment window</div>
                </div>
                <div className="rounded-xl border border-amber-200 bg-[#fff8e8] px-3 py-3 text-xs leading-5 text-[#805b1b]">
                  Your card number, expiry and CVV are collected directly by Razorpay. PocketMart never reads or stores your card details.
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span className="flex h-4 w-4 items-center justify-center rounded bg-[#16a34a] text-[10px] text-white">✓</span>
                  Securely save card and details
                </div>
                <div className="flex items-center justify-center gap-5 border-t border-slate-100 pt-4 text-[10px] font-bold tracking-widest text-slate-400">
                  <span>VISA</span><span>MC</span><span>AMEX</span><span>JCB</span><span>DISC</span>
                </div>
              </div>

              <div className="mt-5 rounded-xl bg-slate-50 p-4">
                <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
                  <input type="checkbox" checked={demoMode} onChange={(event) => setDemoMode(event.target.checked)} className="accent-[#254edb]" />
                  Demo Animation Mode
                </label>
                <p className="mt-1 pl-6 text-[11px] leading-4 text-slate-500">
                  Demo mode shows the animation only. It does not create a bill payment or charge an account.
                </p>
              </div>
              {message && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-xs leading-5 text-red-700">{message}</p>}
              <footer className="sticky bottom-0 -mx-5 mt-5 flex items-center justify-between gap-3 border-t border-slate-100 bg-white px-5 py-4 sm:-mx-6 sm:px-6">
                <div>
                  <p className="text-lg font-bold text-[#172033]">{money(amount)}</p>
                  <p className="text-xs text-slate-500">Bill {billNumber ? `#${billNumber}` : "total"} · <span className="text-[#254edb]">View Details</span></p>
                </div>
                <button type="button" onClick={pay} className="rounded-full bg-[#254edb] px-7 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-200 transition hover:-translate-y-0.5 hover:bg-[#1d3fb8]">
                  {demoMode ? "Preview Pay →" : "Pay Now →"}
                </button>
              </footer>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
