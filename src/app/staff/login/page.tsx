
"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

function BasketIcon() {
  return (
    <svg viewBox="0 0 48 48" fill="none" className="h-9 w-9" aria-hidden="true">
      <path
        d="M9 19h30l-3 22H12L9 19Z"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path
        d="m17 19 7-12m7 12L24 7M17 26v9m7-9v9m7-9v9"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function EyeIcon({ hidden }: { hidden: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden="true">
      <path
        d="M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6Z"
        stroke="currentColor"
        strokeWidth="1.7"
      />
      <circle cx="12" cy="12" r="2.5" stroke="currentColor" strokeWidth="1.7" />
      {hidden && (
        <path
          d="m4 4 16 16"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

export default function StaffLoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isSubmitting) return;

    setErrorMessage("");

    const cleanEmail = email.trim();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMessage("Please enter a valid email address.");
      return;
    }

    if (!password) {
      setErrorMessage("Please enter your password.");
      return;
    }

    setIsSubmitting(true);

    const supabase = createClient();

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (error) {
        setErrorMessage("Invalid email or password. Please try again.");
        return;
      }

      if (!data.user) {
        setErrorMessage("Login could not be completed. Please try again.");
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", data.user.id)
        .single();

      if (profileError || !profile) {
        await supabase.auth.signOut();
        setErrorMessage(
          "Your staff profile could not be verified. Please contact the administrator."
        );
        return;
      }

      if (profile.role === "admin") {
        router.replace("/admin/login");
        router.refresh();
        return;
      }

      if (profile.role !== "staff") {
        await supabase.auth.signOut();
        setErrorMessage(
          "This account is not authorised for staff access. Please use the customer login."
        );
        return;
      }

      router.replace("/staff/dashboard");
      router.refresh();
    } catch (error) {
      console.error("PocketMart staff login error:", error);
      setErrorMessage("Unable to connect to PocketMart. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#F7F5EE] font-sans text-[#24352B]">
      <header className="flex items-center justify-between border-b border-[#B6A58A]/30 px-5 py-4 sm:px-8 lg:px-14">
        <Link
          href="/"
          aria-label="PocketMart home"
          className="flex min-h-11 items-center gap-2 text-[#173B2F]"
        >
          <BasketIcon />
          <span className="text-2xl font-bold tracking-tight">
            PocketMart<span className="text-[#A68A45]">.</span>
          </span>
        </Link>

        <p className="hidden text-sm font-medium text-[#59675B] sm:block">
          Staff workspace
        </p>

        <Link
          href="/"
          className="rounded-full px-4 py-3 text-sm font-semibold text-[#355E3B] hover:bg-white"
        >
          Back to home
        </Link>
      </header>

      <div className="mx-auto grid min-h-[calc(100vh-73px)] max-w-7xl items-center gap-10 px-5 py-10 sm:px-8 md:grid-cols-[0.9fr_1.1fr] md:gap-16 md:px-12 lg:px-16">
        <section className="hidden md:block">
          <div className="mb-6 inline-flex rounded-full border border-[#B6A58A]/50 bg-[#B6A58A]/15 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[#6F603F]">
            PocketMart team
          </div>

          <h1 className="max-w-lg text-5xl font-semibold leading-tight tracking-tight text-[#173B2F] lg:text-6xl">
            Your workday starts{" "}
            <span className="text-[#A68A45]">here.</span>
          </h1>

          <p className="mt-6 max-w-md text-base leading-8 text-[#687368]">
            Sign in to manage customer requests, prepare products, and keep
            in-store collections moving smoothly.
          </p>

          <div className="mt-10 flex items-center gap-3 text-sm font-medium text-[#59675B]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#A68A45]" />
            Secure access for authorised staff
          </div>
        </section>

        <section
          className="mx-auto w-full max-w-[500px] rounded-[1.75rem] border border-[#B6A58A]/35 bg-white p-6 shadow-[0_24px_70px_rgba(23,59,47,0.09)] sm:p-9 lg:p-10"
          aria-labelledby="staff-login-title"
        >
          <p className="text-sm font-semibold text-[#6F603F]">
            PocketMart team portal
          </p>

          <h2
            id="staff-login-title"
            className="mt-2 text-3xl font-semibold tracking-tight text-[#173B2F]"
          >
            Staff sign in
          </h2>

          <p className="mt-2 text-sm leading-6 text-[#687368]">
            Sign in with your authorised staff account.
          </p>

          <form className="mt-8 space-y-5" onSubmit={handleSubmit} noValidate>
            <div>
              <label
                htmlFor="staff-email"
                className="mb-2 block text-sm font-semibold text-[#24352B]"
              >
                Staff email address
              </label>

              <input
                id="staff-email"
                name="email"
                type="email"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="staff@example.com"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setErrorMessage("");
                }}
                required
                className="min-h-12 w-full rounded-xl border border-[#B6A58A]/70 bg-[#FDFCFA] px-4 text-base text-[#24352B] outline-none transition placeholder:text-[#777D75] focus-visible:ring-2 focus-visible:ring-[#355E3B] focus-visible:ring-offset-2"
              />
            </div>

            <div>
              <label
                htmlFor="staff-password"
                className="mb-2 block text-sm font-semibold text-[#24352B]"
              >
                Password
              </label>

              <div className="relative">
                <input
                  id="staff-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    setErrorMessage("");
                  }}
                  required
                  className="min-h-12 w-full rounded-xl border border-[#B6A58A]/70 bg-[#FDFCFA] py-3 pl-4 pr-14 text-base text-[#24352B] outline-none transition placeholder:text-[#777D75] focus-visible:ring-2 focus-visible:ring-[#355E3B] focus-visible:ring-offset-2"
                />

                <button
                  type="button"
                  onClick={() => setShowPassword((current) => !current)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute inset-y-0 right-1 flex min-h-11 min-w-11 items-center justify-center rounded-lg text-[#355E3B] hover:bg-[#F7F5EE]"
                >
                  <EyeIcon hidden={!showPassword} />
                </button>
              </div>
            </div>

            {errorMessage && (
              <p
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm leading-6 text-red-800"
              >
                {errorMessage}
              </p>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#355E3B] px-6 py-3 text-base font-semibold text-white shadow-md transition hover:bg-[#173B2F] disabled:cursor-wait disabled:opacity-75"
            >
              {isSubmitting ? "Verifying account..." : "Staff sign in"}
            </button>
          </form>


          <div className="my-6 border-t border-[#B6A58A]/35" />

          <Link
            href="/admin/login"
            className="flex min-h-12 w-full items-center justify-center rounded-full border border-[#A68A45] bg-[#F7F5EE] px-6 py-3 text-base font-semibold text-[#173B2F] transition hover:bg-[#EEE9DB]"
          >
            Admin Login
          </Link>

          <p className="mt-5 text-center text-sm text-[#687368]">
            Not a staff member?{" "}
            <Link
              href="/login"
              className="font-semibold text-[#355E3B] hover:underline"
            >
              Customer login
            </Link>
          </p>

          <p className="mt-5 text-center text-xs leading-5 text-[#777D75]">
            Staff accounts are provided by the PocketMart administrator.
          </p>
        </section>
      </div>
    </main>
  );
}
