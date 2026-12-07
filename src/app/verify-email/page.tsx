"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function VerifyEmailPage() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [resendWait, setResendWait] = useState(0);
  const [otpState, setOtpState] = useState("idle");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the signup email is read from the browser URL after hydration.
    setEmail((params.get("email") ?? "").trim().toLowerCase());
  }, []);

  useEffect(() => {
    if (resendWait <= 0) return;
    const timer = window.setTimeout(() => setResendWait((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [resendWait]);

  async function handleVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");

    if (!email) {
      setError("Your email address is missing. Please return to sign up and try again.");
      return;
    }
    if (!/^\d{6}$/.test(code)) {
      setError("Enter the 6-digit code sent to your email.");
      inputRef.current?.focus();
      return;
    }

    setIsVerifying(true);
    try {
      const supabase = createClient();
      const { data, error: verifyError } = await supabase.auth.verifyOtp({
        email,
        token: code,
        type: "signup",
      });

      if (verifyError || !data.session) {
        setOtpState("error");
        setError(verifyError?.message || "That code could not be verified. Check it and try again.");
        return;
      }

      setOtpState("success");
    } catch (verifyError) {
      console.error("PocketMart email OTP verification error:", verifyError);
      setError("We couldn't verify your email right now. Please try again.");
    } finally {
      setIsVerifying(false);
    }
  }

  async function handleResend() {
    if (!email || isResending || resendWait > 0) return;
    setError("");
    setNotice("");
    setIsResending(true);
    try {
      const supabase = createClient();
      const { error: resendError } = await supabase.auth.resend({
        type: "signup",
        email,
      });
      if (resendError) {
        setError(resendError.message || "We couldn't send another code. Please wait and try again.");
        return;
      }
      setCode("");
      setNotice("A fresh verification code has been sent to your inbox.");
      setResendWait(30);
      inputRef.current?.focus();
    } catch (resendError) {
      console.error("PocketMart OTP resend error:", resendError);
      setError("We couldn't resend the code. Please try again.");
    } finally {
      setIsResending(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#F7F5EE] px-4 py-8 text-[#173B2F] sm:grid sm:place-items-center">
      <div className="mx-auto flex w-full max-w-[460px] flex-col">
        <Link href="/" className="mb-8 inline-flex items-center gap-3 self-center sm:self-start">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[#173B2F] text-lg font-bold text-[#F7F5EE] shadow-md">P</span>
          <span>
            <span className="block font-serif text-xl font-semibold tracking-tight">PocketMart</span>
            <span className="block text-[9px] font-semibold uppercase tracking-[0.2em] text-[#765F2D]">Scan. Select. Collect.</span>
          </span>
        </Link>

        <section className="overflow-hidden rounded-[28px] border border-[#B6A58A]/60 bg-white shadow-[0_24px_70px_rgba(23,59,47,0.14)]">
          <div className="bg-gradient-to-br from-[#173B2F] via-[#254D38] to-[#355E3B] px-7 pb-8 pt-9 text-[#F7F5EE] sm:px-9">
            <div className="mb-6 grid h-12 w-12 place-items-center rounded-2xl border border-[#A68A45]/50 bg-white/10 text-[#D7C28B]">
              <svg viewBox="0 0 24 24" fill="none" className="h-6 w-6" aria-hidden="true">
                <rect x="3" y="5" width="18" height="14" rx="2.5" stroke="currentColor" strokeWidth="1.6" />
                <path d="m4 7 8 6 8-6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M16.5 3.5v3M19.5 3.5v3" stroke="#D7C28B" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </div>
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#D7C28B]">One last step</p>
            <h1 className="mt-2 font-serif text-3xl font-medium tracking-tight sm:text-[36px]">Verify your email</h1>
            <p className="mt-3 max-w-sm text-sm leading-6 text-white/75">
              Enter the 6-digit code we sent to your inbox to activate your PocketMart account.
            </p>
          </div>

          <div className="px-6 py-8 sm:px-9 sm:py-9">
            <div className="rounded-xl border border-[#B6A58A]/50 bg-[#F7F5EE] px-4 py-3">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#687368]">Code sent to</p>
              <p className="mt-1 break-all text-sm font-semibold text-[#173B2F]">{email || "Loading email address..."}</p>
            </div>

            {otpState === "success" ? (
              <div className="success-panel mt-7 rounded-2xl border border-[#B6A58A]/50 bg-[#F7F5EE] px-5 py-8 text-center">
                <p className="text-lg font-semibold text-[#173B2F]">Email verified</p>
                <p className="mt-2 text-sm text-[#687368]">Your PocketMart account is ready.</p>
                <div className="success-glow mx-auto mt-7 grid h-24 w-24 place-items-center rounded-[28px] border-2 border-[#355E3B] bg-[#EAF1E8]">
                  <svg viewBox="0 0 48 48" className="h-12 w-12" fill="none" aria-hidden="true">
                    <path className="success-check" d="m11 25 8 8 18-19" stroke="#355E3B" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
                <button type="button" onClick={() => router.replace("/customer/dashboard")} className="mt-8 min-h-12 w-full rounded-full border-2 border-[#355E3B] bg-[#355E3B] px-5 py-3 text-sm font-bold text-[#F7F5EE] shadow-[0_0_0_4px_rgba(53,94,59,0.12)] transition hover:bg-[#173B2F]">
                  Continue
                </button>
              </div>
            ) : (
            <form onSubmit={handleVerify} className="mt-7">
              <label htmlFor="email-otp" className="mb-3 block text-sm font-semibold text-[#173B2F]">Your 6-digit verification code</label>
              <div
                className={`otp-entry relative grid grid-cols-6 gap-2 ${otpState === "error" ? "otp-entry-error" : ""}`}
                onClick={() => inputRef.current?.focus()}
              >
                {Array.from({ length: 6 }, (_, index) => (
                  <span
                    key={index}
                    className={`otp-digit relative grid aspect-[0.82] place-items-center overflow-hidden rounded-xl border text-2xl font-semibold tabular-nums transition-all duration-200 sm:aspect-square sm:text-[28px] ${code[index] ? "otp-digit-filled" : ""} ${index === Math.min(code.length, 5) && code.length < 6 && otpState !== "error" ? "otp-digit-current" : ""} ${
                      code[index]
                        ? "border-[#355E3B] bg-[#F1F4EC] text-[#173B2F] shadow-[0_0_0_2px_rgba(53,94,59,0.08)]"
                        : "border-[#B6A58A]/70 bg-[#FBFAF6] text-[#173B2F]"
                    }`}
                  >
                    {code[index] || <span className="h-1.5 w-1.5 rounded-full bg-[#B6A58A]/70" />}
                    {(otpState === "error" || (index === Math.min(code.length, 5) && code.length < 6)) && (
                      <span aria-hidden="true" className={`${otpState === "error" ? "otp-error-mark" : "otp-active-glow"} pointer-events-none absolute inset-0 grid place-items-center rounded-xl`}>{otpState === "error" ? <span className="text-2xl font-bold">×</span> : null}</span>
                    )}
                  </span>
                ))}
                <input
                  ref={inputRef}
                  id="email-otp"
                  aria-label="Six-digit email verification code"
                  autoComplete="one-time-code"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={6}
                  value={code}
                  onChange={(event) => {
                    setCode(event.target.value.replace(/\D/g, "").slice(0, 6));
                    setError("");
                    setOtpState("idle");
                  }}
                  className="absolute inset-0 h-full w-full cursor-text opacity-0"
                  disabled={isVerifying}
                />
              </div>
              <p className="mt-3 text-xs leading-5 text-[#687368]">Check your inbox and spam folder. The code is for this signup only.</p>

              {error && <p role="alert" className="mt-4 rounded-xl border border-[#E8C5BD] bg-[#FFF1ED] px-3 py-2.5 text-sm text-[#7E3327]">{error}</p>}
              {notice && <p role="status" className="mt-4 rounded-xl border border-[#BDD2BE] bg-[#EDF5ED] px-3 py-2.5 text-sm text-[#265335]">{notice}</p>}

              <button
                type="submit"
                disabled={isVerifying || code.length !== 6 || !email}
                className="mt-6 min-h-12 w-full rounded-xl bg-[#355E3B] px-5 py-3 text-sm font-bold text-[#F7F5EE] shadow-[0_5px_14px_rgba(23,59,47,0.18)] transition hover:bg-[#173B2F] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#A68A45] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isVerifying ? "Verifying..." : "Verify email"}
              </button>
            </form>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-center gap-1 text-sm text-[#687368]">
              <span>Didn&apos;t receive a code?</span>
              <button
                type="button"
                onClick={handleResend}
                disabled={isResending || resendWait > 0 || !email}
                className="rounded px-1 font-bold text-[#355E3B] underline decoration-[#A68A45] underline-offset-4 hover:text-[#173B2F] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isResending ? "Sending..." : resendWait > 0 ? `Resend in ${resendWait}s` : "Resend code"}
              </button>
            </div>
            <p className="mt-7 border-t border-[#B6A58A]/40 pt-5 text-center text-xs text-[#687368]">
              Wrong email address?{" "}
              <Link href="/signup" className="font-bold text-[#355E3B] underline decoration-[#A68A45] underline-offset-4">Go back to sign up</Link>
            </p>
          </div>
        </section>
        <p className="mt-6 text-center text-[10px] font-medium tracking-[0.08em] text-[#687368]">SECURE CUSTOMER ACCESS · POCKETMART</p>
      </div>
      <style jsx>{`
        .otp-entry {\n          padding: 5px;\n          border-radius: 18px;\n          background: rgba(53, 94, 59, 0.035);\n          transition: background 220ms ease, box-shadow 220ms ease;\n        }\n        .otp-digit {\n          animation: digit-arrive 260ms ease both;\n        }\n        .otp-digit:nth-child(2) { animation-delay: 25ms; }\n        .otp-digit:nth-child(3) { animation-delay: 50ms; }\n        .otp-digit:nth-child(4) { animation-delay: 75ms; }\n        .otp-digit:nth-child(5) { animation-delay: 100ms; }\n        .otp-digit:nth-child(6) { animation-delay: 125ms; }\n        @keyframes digit-arrive { from { transform: translateY(4px); opacity: .65; } to { transform: translateY(0); opacity: 1; } }\n        .otp-entry-error { animation: otp-shake 420ms ease; background: #FFF1ED; }
        .otp-entry-error .otp-digit {
          border-color: #B94A3B !important;
          color: #8F3027 !important;
          background: #FFF1ED !important;
          box-shadow: 0 0 0 2px rgba(185, 74, 59, .08);
        }
        .otp-entry-error .otp-error-mark {
          animation: otp-error-flash 650ms ease-in-out 2;
        }
        @keyframes otp-error-flash {
          0%, 100% { opacity: .72; box-shadow: 0 0 0 0 rgba(185, 74, 59, .08); }
          50% { opacity: 1; box-shadow: 0 0 0 5px rgba(185, 74, 59, .18); }
        }\n        @keyframes otp-shake { 0%, 100% { transform: translateX(0); } 20%, 60% { transform: translateX(-3px); } 40%, 80% { transform: translateX(3px); } }\n        .success-panel { animation: success-enter 520ms cubic-bezier(.2,.8,.2,1) both; }\n        @keyframes success-enter { from { opacity: 0; transform: translateY(12px) scale(.985); } to { opacity: 1; transform: translateY(0) scale(1); } }\n        .success-glow {
          box-shadow: 0 0 0 0 rgba(53, 94, 59, 0.18), 0 0 42px rgba(53, 94, 59, 0.28);
          animation: success-halo 1.8s ease-in-out infinite;
        }
        .success-check {
          stroke-dasharray: 44;
          stroke-dashoffset: 44;
          animation: draw-check 650ms 180ms ease-out forwards;
        }
        @keyframes draw-check { to { stroke-dashoffset: 0; } }
        @keyframes success-halo {
          0%, 100% { box-shadow: 0 0 0 0 rgba(53, 94, 59, 0.14), 0 0 24px rgba(53, 94, 59, 0.16); }
          50% { box-shadow: 0 0 0 9px rgba(53, 94, 59, 0.08), 0 0 48px rgba(53, 94, 59, 0.3); }
        }
        .otp-active-glow {
          border: 2px solid rgba(166, 138, 69, 0.95);
          background: linear-gradient(110deg, transparent 10%, rgba(215, 194, 139, 0.5) 48%, transparent 88%);
          background-size: 240% 100%;
          animation: otp-sweep 1.35s ease-in-out infinite, otp-pulse 1.35s ease-in-out infinite;
        }
        @keyframes otp-sweep {
          0% { background-position: 100% 0; }
          100% { background-position: -120% 0; }
        }
        @keyframes otp-pulse {
          0%, 100% { box-shadow: 0 0 0 0 rgba(166, 138, 69, 0.08); }
          50% { box-shadow: 0 0 0 4px rgba(166, 138, 69, 0.16); }
        }
        .otp-error-mark {
          border: 2px solid #B94A3B;
          color: #B94A3B;
          background: linear-gradient(110deg, #FFF0ED 20%, #E9A69C 48%, #FFF0ED 76%);
          background-size: 220% 100%;
          animation: otp-sweep 1.8s ease-in-out infinite, otp-error-pulse 1.1s ease-in-out infinite;
        }
        @keyframes otp-error-pulse {
          0%, 100% { box-shadow: 0 0 0 0 rgba(185, 74, 59, 0.08); }
          50% { box-shadow: 0 0 0 4px rgba(185, 74, 59, 0.2); }
        }
        @media (prefers-reduced-motion: reduce) {
          .otp-active-glow, .otp-error-mark, .success-glow, .success-check, .otp-digit-filled, .success-panel, .otp-entry-error { animation: none; }
          .success-check { stroke-dashoffset: 0; }
        }
      `}</style>
    </main>
  );
}
