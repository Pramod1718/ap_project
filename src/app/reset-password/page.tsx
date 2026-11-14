
"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

export default function ResetPasswordPage() {
  const supabase = createClient();
  const router = useRouter();
  const sessionCheck = useRef<Promise<void> | null>(null);

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [sessionReady, setSessionReady] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!sessionCheck.current) {
      sessionCheck.current = (async () => {
        const url = new URL(window.location.href);

        const urlError = url.searchParams.get("error_code");
        const code = url.searchParams.get("code");

        if (urlError) {
          setError(
            "Your reset link is invalid or expired. Please request a fresh reset email."
          );
          return;
        }

        if (code) {
          const { error: exchangeError } =
            await supabase.auth.exchangeCodeForSession(code);

          if (exchangeError) {
            setError(
              "Unable to verify your reset link. Please request a fresh reset email."
            );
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
          setError(
            "Your reset session is missing or expired. Please request a new reset email."
          );
          return;
        }

        setSessionReady(true);
      })();
    }

    sessionCheck.current
      .catch(() => {
        setError("Unable to verify your reset link. Please try again.");
      })
      .finally(() => {
        setCheckingSession(false);
      });
  }, [supabase]);

  async function handleReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setMessage("");

    if (password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);

    const { error: updateError } = await supabase.auth.updateUser({
      password,
    });

    setLoading(false);

    if (updateError) {
      setError(updateError.message);
      return;
    }

    setMessage("Your password has been changed successfully!");

    setTimeout(() => {
      router.push("/login");
    }, 2000);
  }

  const inputClass =
    "w-full rounded-xl border border-[#B6A58A] bg-white px-4 py-3 text-base text-[#173B2F] placeholder:text-[#8A8173] outline-none focus:border-[#355E3B] focus:ring-2 focus:ring-[#355E3B]";

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F7F5EE] px-5 py-10">
      <div className="w-full max-w-md rounded-3xl border border-[#B6A58A] bg-white p-8 shadow-lg">
        <h1 className="mb-2 text-3xl font-bold text-[#173B2F]">
          Reset Password
        </h1>

        <p className="mb-7 text-sm text-gray-600">
          Create a new password for your PocketMart account.
        </p>

        {checkingSession ? (
          <p className="text-sm text-[#173B2F]">
            Verifying your reset link...
          </p>
        ) : !sessionReady ? (
          <div>
            <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {error}
            </p>

            <button
              type="button"
              onClick={() => router.push("/login")}
              className="mt-5 w-full rounded-xl bg-[#355E3B] px-5 py-3 font-semibold text-white hover:bg-[#173B2F]"
            >
              Back to Login
            </button>
          </div>
        ) : (
          <form onSubmit={handleReset} className="space-y-5">
            <div>
              <label className="mb-2 block text-sm font-medium text-[#173B2F]">
                New Password
              </label>

              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={8}
                autoComplete="new-password"
                placeholder="Enter new password"
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-[#173B2F]">
                Confirm New Password
              </label>

              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                minLength={8}
                autoComplete="new-password"
                placeholder="Confirm new password"
                className={inputClass}
              />
            </div>

            {error && (
              <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                {error}
              </p>
            )}

            {message && (
              <p className="rounded-lg bg-green-50 p-3 text-sm text-green-700">
                {message}
              </p>
            )}

            <button
              type="submit"
              disabled={loading || !sessionReady}
              className="w-full rounded-xl bg-[#355E3B] px-5 py-3 font-semibold text-white transition hover:bg-[#173B2F] disabled:opacity-60"
            >
              {loading ? "Updating Password..." : "Update Password"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
