
"use client";

import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useState, type FormEvent } from "react";

function EyeIcon({ visible }: { visible: boolean }) {
  return visible ? (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path d="M3 3l18 18" />
      <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
      <path d="M9.9 5.2A10.8 10.8 0 0 1 12 5c5.5 0 9 7 9 7a15.8 15.8 0 0 1-4 4.8" />
      <path d="M6.2 6.2C3.7 7.8 2 12 2 12s3.5 7 10 7a10 10 0 0 0 4-.8" />
    </svg>
  ) : (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

export default function SignupPage() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [termsAccepted, setTermsAccepted] = useState(false);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setErrorMessage("");
    setSuccessMessage("");

    if (!fullName.trim()) {
      setErrorMessage("Please enter your full name.");
      return;
    }

    if (!email.trim()) {
      setErrorMessage("Please enter your email address.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMessage("Please enter a valid email address.");
      return;
    }

    if (mobile.replace(/\D/g, "").length < 10) {
      setErrorMessage("Please enter a valid mobile number.");
      return;
    }

    if (password.length < 8) {
      setErrorMessage("Password must contain at least 8 characters.");
      return;
    }

    if (!/[A-Z]/.test(password)) {
      setErrorMessage("Password must contain at least one uppercase letter.");
      return;
    }

    if (!/[a-z]/.test(password)) {
      setErrorMessage("Password must contain at least one lowercase letter.");
      return;
    }

    if (!/[0-9]/.test(password)) {
      setErrorMessage("Password must contain at least one number.");
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage("Passwords do not match.");
      return;
    }

    if (!termsAccepted || !privacyAccepted) {
      setErrorMessage(
        "Please accept the Terms and Conditions and Privacy Policy."
      );
      return;
    }

    setLoading(true);

    try {
      const supabase = createClient();

      const { error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
          data: {
            full_name: fullName.trim(),
            phone: mobile.trim(),
          },
        },
      });

      if (error) {
        setErrorMessage(error.message);
        return;
      }

      setSuccessMessage(
        "Your account has been created! Please check your email and click the confirmation link to activate your account."
      );

      setPassword("");
      setConfirmPassword("");
      setShowPassword(false);
      setShowConfirmPassword(false);
    } catch {
      setErrorMessage(
        "Something went wrong. Please check your internet connection and try again."
      );
    } finally {
      setLoading(false);
    }
  }

  const inputClass =
    "w-full rounded-xl border border-[#B6A58A] bg-white px-4 py-3 pr-12 text-sm text-[#173B2F] outline-none transition placeholder:text-[#9B907E] focus:border-[#355E3B] focus:ring-2 focus:ring-[#355E3B]/20";

  return (
    <main className="min-h-screen bg-[#F7F5EE] px-5 py-10 text-[#173B2F]">
      <div className="mx-auto max-w-6xl">
        <header className="mb-10 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#173B2F] text-xl text-white">
              🛒
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">PocketMart</h1>
              <p className="text-xs text-[#8A806F]">
                Scan. Select. Collect.
              </p>
            </div>
          </Link>

          <Link
            href="/"
            className="text-sm font-medium text-[#355E3B] hover:underline"
          >
            Back to home
          </Link>
        </header>

        <div className="grid items-center gap-12 lg:grid-cols-2">
          <section className="hidden lg:block">
            <span className="mb-5 inline-block rounded-full bg-[#A68A45]/15 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[#8A7138]">
              A smarter way to shop
            </span>

            <h2 className="max-w-lg text-5xl font-bold leading-tight">
              Your shopping.
              <br />
              Your way.
              <br />
              <span className="text-[#355E3B]">Made simpler.</span>
            </h2>

            <p className="mt-6 max-w-md text-base leading-7 text-[#817968]">
              Create your PocketMart account and enjoy a simpler in-store
              shopping experience. Scan products, select what you need, and
              collect your items at the counter.
            </p>

            <div className="mt-10 flex flex-wrap gap-3">
              {["Scan products", "Manage your cart", "Collect at counter"].map(
                (item) => (
                  <span
                    key={item}
                    className="rounded-full border border-[#B6A58A]/60 bg-white px-4 py-2 text-sm text-[#355E3B]"
                  >
                    ✓ {item}
                  </span>
                )
              )}
            </div>
          </section>

          <section className="mx-auto w-full max-w-lg">
            <div className="rounded-3xl border border-[#B6A58A]/50 bg-white p-7 shadow-xl shadow-[#173B2F]/5 sm:p-9">
              <div className="mb-8">
                <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-[#A68A45]">
                  Customer registration
                </p>

                <h2 className="text-3xl font-bold">Create your account</h2>

                <p className="mt-2 text-sm text-[#8A806F]">
                  Enter your details to get started with PocketMart.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <label
                    htmlFor="fullName"
                    className="mb-2 block text-sm font-semibold"
                  >
                    Full name
                  </label>
                  <input
                    id="fullName"
                    type="text"
                    autoComplete="name"
                    placeholder="Enter your full name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className={inputClass}
                    required
                  />
                </div>

                <div>
                  <label
                    htmlFor="email"
                    className="mb-2 block text-sm font-semibold"
                  >
                    Email address
                  </label>
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={inputClass}
                    required
                  />
                </div>

                <div>
                  <label
                    htmlFor="mobile"
                    className="mb-2 block text-sm font-semibold"
                  >
                    Mobile number
                  </label>
                  <input
                    id="mobile"
                    type="tel"
                    autoComplete="tel"
                    placeholder="Enter your mobile number"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    className={inputClass}
                    required
                  />
                </div>

                <div>
                  <label
                    htmlFor="password"
                    className="mb-2 block text-sm font-semibold"
                  >
                    Password
                  </label>

                  <div className="relative">
                    <input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      placeholder="Create a password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className={inputClass}
                      required
                    />

                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      aria-pressed={showPassword}
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-2 text-[#8A806F] transition hover:bg-[#F7F5EE] hover:text-[#355E3B] focus:outline-none focus:ring-2 focus:ring-[#355E3B]/30"
                    >
                      <EyeIcon visible={showPassword} />
                    </button>
                  </div>

                  <p className="mt-2 text-xs text-[#8A806F]">
                    At least 8 characters, including uppercase, lowercase,
                    and a number.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="confirmPassword"
                    className="mb-2 block text-sm font-semibold"
                  >
                    Confirm password
                  </label>

                  <div className="relative">
                    <input
                      id="confirmPassword"
                      type={showConfirmPassword ? "text" : "password"}
                      autoComplete="new-password"
                      placeholder="Enter your password again"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className={inputClass}
                      required
                    />

                    <button
                      type="button"
                      onClick={() =>
                        setShowConfirmPassword(!showConfirmPassword)
                      }
                      aria-label={
                        showConfirmPassword
                          ? "Hide confirm password"
                          : "Show confirm password"
                      }
                      aria-pressed={showConfirmPassword}
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-2 text-[#8A806F] transition hover:bg-[#F7F5EE] hover:text-[#355E3B] focus:outline-none focus:ring-2 focus:ring-[#355E3B]/30"
                    >
                      <EyeIcon visible={showConfirmPassword} />
                    </button>
                  </div>
                </div>

                <div className="space-y-3 pt-1">
                  <label className="flex cursor-pointer items-start gap-3 text-sm text-[#6F695D]">
                    <input
                      type="checkbox"
                      checked={termsAccepted}
                      onChange={(e) => setTermsAccepted(e.target.checked)}
                      className="mt-1 h-4 w-4 accent-[#355E3B]"
                    />
                    <span>I agree to the Terms and Conditions.</span>
                  </label>

                  <label className="flex cursor-pointer items-start gap-3 text-sm text-[#6F695D]">
                    <input
                      type="checkbox"
                      checked={privacyAccepted}
                      onChange={(e) => setPrivacyAccepted(e.target.checked)}
                      className="mt-1 h-4 w-4 accent-[#355E3B]"
                    />
                    <span>I agree to the Privacy Policy.</span>
                  </label>
                </div>

                {errorMessage && (
                  <div
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
                  >
                    {errorMessage}
                  </div>
                )}

                {successMessage && (
                  <div
                    role="status"
                    className="rounded-xl border border-green-200 bg-green-50 p-3 text-sm leading-6 text-green-800"
                  >
                    {successMessage}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-xl bg-[#355E3B] px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-[#173B2F] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading ? "Creating account..." : "Create account"}
                </button>
              </form>

              <p className="mt-7 text-center text-sm text-[#817968]">
                Already have an account?{" "}
                <Link
                  href="/login"
                  className="font-semibold text-[#355E3B] hover:underline"
                >
                  Log in
                </Link>
              </p>
            </div>
          </section>
        </div>

        <footer className="mt-12 text-center text-xs text-[#9B907E]">
         © 2026 PocketMart. All rights reserved.
        </footer>
      </div>
    </main>
  );
}
