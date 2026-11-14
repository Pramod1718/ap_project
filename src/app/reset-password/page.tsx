
"use client";

import { useEffect, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

export default function ResetPasswordPage() {
  const router = useRouter();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [sessionReady, setSessionReady] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function verifyRecoverySession() {
      try {
        const supabase = createClient();
        const url = new URL(window.location.href);

        const urlError = url.searchParams.get("error");
        const errorCode = url.searchParams.get("error_code");
        const errorDescription = url.searchParams.get("error_description");

        if (urlError || errorCode) {
          if (active) {
            setError(
              errorCode === "otp_expired"
                ? "This password reset link has expired or has already been used. Please request a new one."
                : errorDescription ||
                  "Unable to verify your reset link. Please request a new one."
            );
          }
          return;
        }

        const code = url.searchParams.get("code");

        if (code) {
          const { error: exchangeError } =
            await supabase.auth.exchangeCodeForSession(code);

          if (exchangeError) {
            if (active) {
              setError(
                "Unable to verify your reset link. Please request a new password reset email."
              );
            }
            return;
          }

          window.history.replaceState(
            {},
            document.title,
            "/reset-password"
          );
        }

        const { data, error: sessionError } =
          await supabase.auth.getSession();

        if (sessionError || !data.session) {
          if (active) {
            setError(
              "Your reset session is missing or expired. Please request a new reset email."
            );
          }
          return;
        }

        if (active) {
          setSessionReady(true);
        }
      } catch (verificationError) {
        console.error("Password recovery verification error:", verificationError);

        if (active) {
          setError("Unable to verify your reset link. Please try again.");
        }
      } finally {
        if (active) {
          setCheckingSession(false);
        }
      }
    }

    verifyRecoverySession();

    return () => {
      active = false;
    };
  }, []);

  async function handleReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setMessage("");

    if (!sessionReady) {
      setError("Your reset session is not ready. Please request a new reset email.");
      return;
    }

    if (password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const supabase = createClient();

      const { data: sessionData, error: sessionError } =
        await supabase.auth.getSession();

      if (sessionError || !sessionData.session) {
        setError(
          "Your reset session has expired. Please request a new reset email."
        );
        setSessionReady(false);
        return;
      }

      const { error: updateError } = await supabase.auth.updateUser({
        password,
      });

      if (updateError) {
        setError(updateError.message);
        return;
      }

      setMessage("Your password has been changed successfully!");

      setPassword("");
      setConfirmPassword("");

      setTimeout(() => {
        router.replace("/login");
      }, 2000);
    } catch (resetError) {
      console.error("Password update error:", resetError);
      setError("Unable to update your password. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  const inputClass =
    "w-full rounded-xl border border-[#B6A58A] bg-white px-4 py-3 pr-16 text-base text-black placeholder:text-gray-500 outline-none focus:border-[#355E3B] focus:ring-2 focus:ring-[#355E3B]";

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F7F5EE] px-5 py-10">
      <div className="w-full max-w-md rounded-3xl border border-[#B6A58A] bg-white p-8 shadow-lg">
        <div className="mb-6">
          <p className="mb-2 text-sm font-semibold tracking-wide text-[#A68A45]">
            POCKETMART
          </p>

          <h1 className="text-3xl font-bold text-[#173B2F]">
            Reset Password
          </h1>

          <p className="mt-2 text-sm leading-6 text-gray-600">
            Create a new password for your PocketMart account.
          </p>
        </div>

        {checkingSession ? (
          <p className="rounded-lg bg-[#F7F5EE] p-4 text-sm text-[#173B2F]">
            Verifying your reset link...
          </p>
        ) : !sessionReady ? (
          <div>
            <p className="rounded-lg bg-red-50 p-3 text-sm leading-6 text-red-700">
              {error}
            </p>

            <button
              type="button"
              onClick={() => router.push("/login")}
              className="mt-5 w-full rounded-xl bg-[#355E3B] px-5 py-3 font-semibold text-white transition hover:bg-[#173B2F]"
            >
              Back to Login
            </button>
          </div>
        ) : (
          <form onSubmit={handleReset} className="space-y-5">
            <div>
              <label
                htmlFor="new-password"
                className="mb-2 block text-sm font-medium text-[#173B2F]"
              >
                New Password
              </label>

              <div className="relative">
                <input
                  id="new-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  placeholder="Enter new password"
                  className={inputClass}
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-[#355E3B]"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="confirm-password"
                className="mb-2 block text-sm font-medium text-[#173B2F]"
              >
                Confirm New Password
              </label>

              <div className="relative">
                <input
                  id="confirm-password"
                  type={showConfirmPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  placeholder="Confirm new password"
                  className={inputClass}
                />

                <button
                  type="button"
                  onClick={() =>
                    setShowConfirmPassword(!showConfirmPassword)
                  }
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-[#355E3B]"
                >
                  {showConfirmPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
              >
                {error}
              </p>
            )}

            {message && (
              <p
                role="status"
                className="rounded-lg bg-green-50 p-3 text-sm text-green-700"
              >
                {message}
              </p>
            )}

            <button
              type="submit"
              disabled={loading || !sessionReady}
              className="w-full rounded-xl bg-[#355E3B] px-5 py-3 font-semibold text-white transition hover:bg-[#173B2F] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Updating Password..." : "Update Password"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
