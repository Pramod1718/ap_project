
"use client";

import { useEffect, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import AuthPageShell, {
  AuthPanelBrand,
} from "@/components/auth/auth-page-shell";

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
    let unsubscribe: (() => void) | undefined;

    async function verifyRecoverySession() {
      try {
        const supabase = createClient();
        const { data: authListener } = supabase.auth.onAuthStateChange(
          (event, session) => {
            if (
              active &&
              session &&
              (event === "PASSWORD_RECOVERY" ||
                event === "INITIAL_SESSION" ||
                event === "SIGNED_IN")
            ) {
              setSessionReady(true);
              setCheckingSession(false);
            }
          },
        );
        unsubscribe = () => authListener.subscription.unsubscribe();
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
          const recoveryHashPresent =
            window.location.hash.includes("access_token=") &&
            window.location.hash.includes("type=recovery");

          if (recoveryHashPresent) {
            await new Promise((resolve) => window.setTimeout(resolve, 1200));
            const { data: retryData, error: retryError } =
              await supabase.auth.getSession();

            if (!retryError && retryData.session) {
              if (active) setSessionReady(true);
              return;
            }
          }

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
      unsubscribe?.();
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
        setError("We couldn't update your password. Please try again.");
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

  return (
    <AuthPageShell
      audience="POCKETMART · ACCOUNT RECOVERY"
      pageTitle={
        <>
          Your account, <span>back in reach.</span>
        </>
      }
      welcomeTitle={
        <>
          A fresh start for your <em>PocketMart</em> account
        </>
      }
      welcomeText="Use your secure recovery link to choose a new password and return to your in-store shopping journey."
      footerText="Password recovery is protected by your verified PocketMart session."
    >
      <section
        className="pm-auth-formPanel pm-auth-loginPanel"
        aria-labelledby="reset-password-title"
      >
        <div className="pm-auth-formContents">
          <AuthPanelBrand />
          <p className="pm-auth-formEyebrow">ACCOUNT RECOVERY</p>
          <h2 id="reset-password-title" className="pm-auth-formTitle">
            Reset password
          </h2>
          <p className="pm-auth-formDescription">
            Create a new password for your PocketMart account.
          </p>

          {checkingSession ? (
            <p className="pm-auth-statusMessage" role="status">
              Verifying your reset link...
            </p>
          ) : !sessionReady ? (
            <div className="pm-auth-form">
              <p role="alert" className="pm-auth-errorMessage">
                {error}
              </p>

              <button
                type="button"
                onClick={() => router.push("/login")}
                className="pm-auth-primaryButton"
              >
                Back to sign in
              </button>
            </div>
          ) : (
            <form onSubmit={handleReset} className="pm-auth-form">
              <div className="pm-auth-field">
                <label htmlFor="new-password" className="pm-auth-label">
                  New password
                </label>

                <div className="pm-auth-passwordWrap">
                  <input
                    id="new-password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    placeholder="Enter new password"
                    className="pm-auth-input pm-auth-passwordInput"
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword((current) => !current)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    aria-pressed={showPassword}
                    className="pm-auth-passwordToggle"
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
              </div>

              <div className="pm-auth-field">
                <label htmlFor="confirm-password" className="pm-auth-label">
                  Confirm new password
                </label>

                <div className="pm-auth-passwordWrap">
                  <input
                    id="confirm-password"
                    type={showConfirmPassword ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(event) =>
                      setConfirmPassword(event.target.value)
                    }
                    required
                    minLength={8}
                    autoComplete="new-password"
                    placeholder="Confirm new password"
                    className="pm-auth-input pm-auth-passwordInput"
                  />

                  <button
                    type="button"
                    onClick={() =>
                      setShowConfirmPassword((current) => !current)
                    }
                    aria-label={
                      showConfirmPassword
                        ? "Hide confirm password"
                        : "Show confirm password"
                    }
                    aria-pressed={showConfirmPassword}
                    className="pm-auth-passwordToggle"
                  >
                    {showConfirmPassword ? "Hide" : "Show"}
                  </button>
                </div>
              </div>

              {error && (
                <p role="alert" className="pm-auth-errorMessage">
                  {error}
                </p>
              )}

              {message && (
                <p role="status" className="pm-auth-successMessage">
                  {message}
                </p>
              )}

              <button
                type="submit"
                disabled={loading || !sessionReady}
                className="pm-auth-primaryButton"
              >
                {loading ? "Updating Password..." : "Update Password"}
              </button>
            </form>
          )}
        </div>
      </section>
    </AuthPageShell>
  );
}
