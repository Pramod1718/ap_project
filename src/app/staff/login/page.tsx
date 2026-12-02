
"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import AuthPageShell, {
  AuthPanelBrand,
} from "@/components/auth/auth-page-shell";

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
  const [isSuccess, setIsSuccess] = useState(false);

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

      setIsSuccess(true);
      window.setTimeout(() => {
        router.replace("/staff/dashboard");
        router.refresh();
      }, 1050);
    } catch (error) {
      console.error("PocketMart staff login error:", error);
      setErrorMessage("Unable to connect to PocketMart. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthPageShell
      staffMode
      audience="POCKETMART · STAFF ACCESS"
      pageTitle={
        <>
          Your team, <span>ready to help.</span>
        </>
      }
      welcomeTitle={
        <>
          Welcome to PocketMart <em>Staff</em>
        </>
      }
      welcomeText="Manage shopping requests, collect products and help customers enjoy a smarter shopping experience."
      footerText="Secure access for authorised PocketMart staff."
    >
      <section
        className="pm-auth-formPanel pm-auth-loginPanel pm-staff-login-panel"
        aria-labelledby="staff-login-title"
      >
        <div className="pm-auth-formContents">
          <AuthPanelBrand />
          <p className="pm-auth-formEyebrow">STAFF WORKSPACE</p>
          <h2 id="staff-login-title" className="pm-auth-formTitle">
            Staff sign in
          </h2>
          <p className="pm-auth-formDescription">
            Sign in with your authorised staff account.
          </p>

          <form className="pm-auth-form" onSubmit={handleSubmit} noValidate>
            <div className="pm-auth-field">
              <label
                htmlFor="staff-email"
                className="pm-auth-label"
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
                className="pm-auth-input"
              />
            </div>

            <div className="pm-auth-field">
              <label
                htmlFor="staff-password"
                className="pm-auth-label"
              >
                Password
              </label>

              <div className="pm-auth-passwordWrap">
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
                  className="pm-auth-input pm-auth-passwordInput"
                />

                <button
                  type="button"
                  onClick={() => setShowPassword((current) => !current)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  className="pm-auth-passwordToggle"
                >
                  <EyeIcon hidden={!showPassword} />
                </button>
              </div>
            </div>

            {errorMessage && (
              <p role="alert" className="pm-auth-errorMessage">
                {errorMessage}
              </p>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="pm-auth-primaryButton"
            >
              {isSubmitting ? "Verifying account..." : "Staff sign in"}
            </button>
          </form>

          <div className="pm-auth-panelDivider" />

          <Link
            href="/admin/login"
            className="pm-auth-secondaryButton"
          >
            Admin Login
          </Link>

          <p className="pm-auth-switchText pm-auth-centeredText">
            Not a staff member?{" "}
            <Link href="/login" className="pm-auth-switchLink">
              Customer login
            </Link>
          </p>

          <p className="pm-auth-panelNote">
            Staff accounts are provided by the PocketMart administrator.
          </p>
        </div>
        <div
          className={`pm-staff-login-success ${isSuccess ? "is-visible" : ""}`}
          role="status"
          aria-live="polite"
          aria-hidden={!isSuccess}
        >
          <span className="pm-staff-success-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none">
              <path d="m5 12.5 4.2 4.2L19 7" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <p className="pm-staff-success-kicker">ACCESS VERIFIED</p>
          <h3>Welcome to PocketMart</h3>
          <p>Preparing your staff workspace</p>
          <span className="pm-staff-success-progress" aria-hidden="true"><span /></span>
        </div>
      </section>
    </AuthPageShell>
  );
}
