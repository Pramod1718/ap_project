
"use client";

import { useEffect, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

export default function ResetPasswordPage() {
  const supabase = createClient();
  const router = useRouter();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [sessionReady, setSessionReady] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    async function prepareResetSession() {
      const url = new URL(window.location.href);
      const code = url.searchParams.get("code");

      if (code) {
        const { error } =
          await supabase.auth.exchangeCodeForSession(code);

        if (error) {
          setError(
            "This reset link is invalid or expired. Please request a new password reset email."
          );
          setCheckingSession(false);
          return;
        }

        // Remove the one-time code from the browser URL.
        window.history.replaceState(
          {},
          document.title,
          "/reset-password"
        );
      }

      const { data, error } = await supabase.auth.getSession();

      if (error || !data.session) {
        setError(
          "Your reset session is missing or expired. Please request a new reset email."
        );
      } else {
        setSessionReady(true);
      }

      setCheckingSession(false);
    }

    prepareResetSession();
  }, [supabase]);

  async function handleReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setMessage("");
    setError("");

    if (password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);

    const { error } = await supabase.auth.updateUser({
      password,
    });

    setLoading(false);

    if (error) {
      setError(error.message);
      return;
    }

    setMessage("Your password has been changed successfully!");

    await supabase.auth.signOut();

    setTimeout(() => {
      router.push("/login");
    }, 2000);
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-[#F7F5EE] px-5 py-10">
      <div className="w-full max-w-md rounded-3xl border border-[#B6A58A] bg-white p-8 shadow-lg">
        <h1 className="mb-2 text-3xl font-bold text-[#173B2F]">
          Reset Password
        </h1>

        <p className="mb-7 text-sm text-gray-600">
          Create a new password for your PocketMart account.
        </p>

        {checkingSession ? (
          <p className="text-sm text-gray-600">
            Verifying your reset link...
          </p>
        ) : error && !sessionReady ? (
          <div>
            <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {error}
            </p>
            <button
              type="button"
              onClick={() => router.push("/login")}
              className="mt-5 w-full rounded-xl bg-[#355E3B] px-5 py-3 font-semibold text-white"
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
                className="w-full rounded-xl border border-[#B6A58A] px-4 py-3 outline-none focus:ring-2 focus:ring-[#355E3B]"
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
                className="w-full rounded-xl border border-[#B6A58A] px-4 py-3 outline-none focus:ring-2 focus:ring-[#355E3B]"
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
