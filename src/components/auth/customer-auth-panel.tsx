"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { trackPocketMartEvent } from "@/lib/analytics";
import AuthPageShell, {
  AuthPanelBrand,
} from "@/components/auth/auth-page-shell";

type AuthMode = "login" | "signup";

const AUTH_PAGE_TURN_MS = 820;

function EyeIcon({ hidden }: { hidden: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path
        d="M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6Z"
        stroke="currentColor"
        strokeWidth="1.7"
      />
      <circle
        cx="12"
        cy="12"
        r="2.5"
        stroke="currentColor"
        strokeWidth="1.7"
      />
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

export default function CustomerAuthPanel() {
  const router = useRouter();
  const pathname = usePathname();
  const [mode, setMode] = useState<AuthMode>(
    pathname === "/signup" ? "signup" : "login",
  );
  const [peelingTo, setPeelingTo] = useState<AuthMode | null>(null);
  const switchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSendingRecovery, setIsSendingRecovery] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [loginSuccess, setLoginSuccess] = useState("");

  const [fullName, setFullName] = useState("");
  const [mobile, setMobile] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showSignupPassword, setShowSignupPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [isCreatingAccount, setIsCreatingAccount] = useState(false);
  const [signupError, setSignupError] = useState("");
  const [signupSuccess, setSignupSuccess] = useState("");

  useEffect(() => {
    function syncModeFromHistory() {
      if (switchTimer.current) {
        clearTimeout(switchTimer.current);
        switchTimer.current = null;
      }

      setMode(window.location.pathname === "/signup" ? "signup" : "login");
      setPeelingTo(null);
    }

    window.addEventListener("popstate", syncModeFromHistory);
    return () => window.removeEventListener("popstate", syncModeFromHistory);
  }, []);

  useEffect(
    () => () => {
      if (switchTimer.current) clearTimeout(switchTimer.current);
    },
    [],
  );

  function switchAuthMode(nextMode: AuthMode) {
    if (
      nextMode === mode ||
      switchTimer.current ||
      isSubmitting ||
      isCreatingAccount ||
      isSendingRecovery
    ) {
      return;
    }

    setMode(nextMode);
    setPeelingTo(nextMode);
    const turnDuration = window.matchMedia("(prefers-reduced-motion: reduce)")
      .matches
      ? 0
      : AUTH_PAGE_TURN_MS;
    switchTimer.current = setTimeout(() => {
      router.push(nextMode === "signup" ? "/signup" : "/login");
      setPeelingTo(null);
      switchTimer.current = null;
    }, turnDuration);
  }

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isSubmitting) return;

    setLoginError("");
    setLoginSuccess("");

    const cleanEmail = email.trim();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setLoginError("Please enter a valid email address.");
      return;
    }

    if (!password) {
      setLoginError("Please enter your password.");
      return;
    }

    setIsSubmitting(true);

    try {
      const supabase = createClient();

      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (error) {
        setLoginError("Email or password is incorrect. Please try again.");
        return;
      }

      if (!data.user) {
        setLoginError("Login could not be completed. Please try again.");
        return;
      }

      trackPocketMartEvent("account_login");
      setLoginSuccess("Login successful! Opening your dashboard...");

      router.push("/customer/dashboard");
    } catch (error) {
      console.error("PocketMart login error:", error);
      setLoginError("Unable to connect to PocketMart. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleForgotPassword() {
    setLoginError("");
    setLoginSuccess("");

    const cleanEmail = email.trim();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setLoginError("Please enter your registered email address first.");
      return;
    }

    setIsSendingRecovery(true);

    try {
      const supabase = createClient();

      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: new URL("/reset-password", window.location.origin).toString(),
      });

      if (error) {
        setLoginError(
          "We couldn't send a reset email. Check the address and try again.",
        );
        return;
      }

      setLoginSuccess(
        "Password recovery email sent. Please check your inbox.",
      );
    } catch (error) {
      console.error("Password recovery error:", error);
      setLoginError("Unable to send recovery email. Please try again.");
    } finally {
      setIsSendingRecovery(false);
    }
  }

  async function handleSignup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setSignupError("");
    setSignupSuccess("");

    if (!fullName.trim()) {
      setSignupError("Please enter your full name.");
      return;
    }

    if (!email.trim()) {
      setSignupError("Please enter your email address.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setSignupError("Please enter a valid email address.");
      return;
    }

    if (mobile.replace(/\D/g, "").length < 10) {
      setSignupError("Please enter a valid mobile number.");
      return;
    }

    if (password.length < 8) {
      setSignupError("Password must contain at least 8 characters.");
      return;
    }

    if (!/[A-Z]/.test(password)) {
      setSignupError("Password must contain at least one uppercase letter.");
      return;
    }

    if (!/[a-z]/.test(password)) {
      setSignupError("Password must contain at least one lowercase letter.");
      return;
    }

    if (!/[0-9]/.test(password)) {
      setSignupError("Password must contain at least one number.");
      return;
    }

    if (password !== confirmPassword) {
      setSignupError("Passwords do not match.");
      return;
    }

    if (!termsAccepted || !privacyAccepted) {
      setSignupError(
        "Please accept the Terms and Conditions and Privacy Policy.",
      );
      return;
    }

    setIsCreatingAccount(true);

    try {
      const supabase = createClient();

      const cleanEmail = email.trim().toLowerCase();
      const { error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: {
            full_name: fullName.trim(),
            phone: mobile.trim(),
          },
        },
      });

      if (error) {
        setSignupError(
          "We couldn't create your account with those details. Please check your information and try again.",
        );
        return;
      }

      trackPocketMartEvent("account_signup");
      router.push(`/verify-email?email=${encodeURIComponent(cleanEmail)}`);
      setPassword("");
      setConfirmPassword("");
      setShowSignupPassword(false);
      setShowConfirmPassword(false);
    } catch {
      setSignupError(
        "Something went wrong. Please check your internet connection and try again.",
      );
    } finally {
      setIsCreatingAccount(false);
    }
  }

  const isSignup = mode === "signup";
  const inputClass = "pm-auth-input";

  return (
    <AuthPageShell
      audience="POCKETMART · CUSTOMER ACCESS"
      pageTitle={
        <>
          Your next shop, <span>made simple.</span>
        </>
      }
      welcomeTitle={
        isSignup ? (
          <>
            Welcome to <em>PocketMart.</em>
          </>
        ) : (
          <>
            Welcome <em>back.</em>
          </>
        )
      }
      welcomeText={
        isSignup
          ? "Create your account and enjoy a smarter in-store shopping experience."
          : "Your shopping journey starts here. Scan, select and collect with PocketMart."
      }
      footerText="Secure customer access · PocketMart · Scan. Select. Collect."
      signupMode={isSignup}
      customerMode
      peelingTo={peelingTo}
      modeSwitch={{
        label: isSignup ? "Log In" : "Sign Up",
        disabled:
          peelingTo !== null ||
          isSubmitting ||
          isCreatingAccount ||
          isSendingRecovery,
        onClick: () => switchAuthMode(isSignup ? "login" : "signup"),
      }}
    >

          <section
            aria-labelledby="login-title"
            aria-hidden={isSignup}
            inert={isSignup}
            className={`${"pm-auth-formPanel"} ${"pm-auth-loginPanel"} ${
              isSignup ? "pm-auth-loginPanelAway" : ""
            }`}
          >
            <div className={"pm-auth-formContents"}>
              <AuthPanelBrand />

              <p className={"pm-auth-formEyebrow"}>YOUR NEXT SHOP STARTS HERE</p>
              <h2 id="login-title" className={"pm-auth-formTitle"}>
                Sign in
              </h2>
              <p className={"pm-auth-formDescription"}>
                Sign in to continue your PocketMart experience.
              </p>

              <form className={"pm-auth-form"} onSubmit={handleLogin} noValidate>
                <div className={"pm-auth-field"}>
                  <label htmlFor="login-email" className={"pm-auth-label"}>
                    Email address
                  </label>
                  <input
                    id="login-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    spellCheck={false}
                    placeholder="you@example.com"
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value);
                      setLoginError("");
                      setLoginSuccess("");
                    }}
                    required
                    className={inputClass}
                  />
                </div>

                <div className={"pm-auth-field"}>
                  <div className={"pm-auth-passwordLabelRow"}>
                    <label htmlFor="login-password" className={"pm-auth-label"}>
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={handleForgotPassword}
                      disabled={isSendingRecovery}
                      className={"pm-auth-forgotLink"}
                    >
                      {isSendingRecovery ? "Sending email..." : "Forgot password?"}
                    </button>
                  </div>

                  <div className={"pm-auth-passwordWrap"}>
                    <input
                      id="login-password"
                      name="password"
                      type={showLoginPassword ? "text" : "password"}
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      value={password}
                      onChange={(event) => {
                        setPassword(event.target.value);
                        setLoginError("");
                        setLoginSuccess("");
                      }}
                      required
                      className={`${inputClass} ${"pm-auth-passwordInput"}`}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setShowLoginPassword((current) => !current)
                      }
                      aria-label={
                        showLoginPassword ? "Hide password" : "Show password"
                      }
                      aria-pressed={showLoginPassword}
                      className={"pm-auth-passwordToggle"}
                    >
                      <EyeIcon hidden={!showLoginPassword} />
                    </button>
                  </div>
                </div>

                <div className={"pm-auth-loginOptions"}>
                  <label className={"pm-auth-rememberLabel"}>
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(event) => setRememberMe(event.target.checked)}
                      className={"pm-auth-checkbox"}
                    />
                    Keep me signed in
                  </label>
                </div>

                {loginError && (
                  <p role="alert" className={"pm-auth-errorMessage"}>
                    {loginError}
                  </p>
                )}

                {loginSuccess && (
                  <p role="status" className={"pm-auth-successMessage"}>
                    {loginSuccess}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={"pm-auth-primaryButton"}
                >
                  {isSubmitting ? "Signing in..." : "Sign in"}
                </button>
              </form>

              <p className={"pm-auth-switchText"}>
                New to PocketMart?{" "}
                <Link
                  href="/signup"
                  onClick={(event) => {
                    event.preventDefault();
                    switchAuthMode("signup");
                  }}
                  className={"pm-auth-switchLink"}
                >
                  Create an account
                </Link>
              </p>

              <p className={"pm-auth-staffLink"}>
                Working with us?{" "}
                <Link href="/staff/login" className={"pm-auth-switchLink"}>
                  Staff sign in
                </Link>
              </p>
            </div>
          </section>

          <section
            aria-labelledby="signup-title"
            aria-hidden={!isSignup}
            inert={!isSignup}
            className={`${"pm-auth-formPanel"} ${"pm-auth-signupPanel"} ${
              isSignup ? "pm-auth-signupPanelActive" : ""
            }`}
          >
            <div className={"pm-auth-formContents"}>
              <AuthPanelBrand />

              <p className={"pm-auth-formEyebrow"}>CUSTOMER REGISTRATION</p>
              <h2 id="signup-title" className={"pm-auth-formTitle"}>
                Create account
              </h2>
              <p className={"pm-auth-formDescription"}>
                Enter your details to get started with PocketMart.
              </p>

              <form className={"pm-auth-form"} onSubmit={handleSignup} noValidate>
                <div className={"pm-auth-field"}>
                  <label htmlFor="signup-full-name" className={"pm-auth-label"}>
                    Full name
                  </label>
                  <input
                    id="signup-full-name"
                    type="text"
                    autoComplete="name"
                    placeholder="Enter your full name"
                    value={fullName}
                    onChange={(event) => setFullName(event.target.value)}
                    className={inputClass}
                    required
                  />
                </div>

                <div className={"pm-auth-field"}>
                  <label htmlFor="signup-email" className={"pm-auth-label"}>
                    Email address
                  </label>
                  <input
                    id="signup-email"
                    type="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    className={inputClass}
                    required
                  />
                </div>

                <div className={"pm-auth-field"}>
                  <label htmlFor="signup-mobile" className={"pm-auth-label"}>
                    Mobile number
                  </label>
                  <input
                    id="signup-mobile"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="+91 98765 43210"
                    aria-describedby="signup-mobile-help"
                    value={mobile}
                    onChange={(event) => setMobile(event.target.value)}
                    className={inputClass}
                    required
                  />
                  <p id="signup-mobile-help" className="pm-auth-passwordHint">
                    Add your country code if it is outside India.
                  </p>
                </div>

                <div className={"pm-auth-field"}>
                  <label htmlFor="signup-password" className={"pm-auth-label"}>
                    Password
                  </label>
                  <div className={"pm-auth-passwordWrap"}>
                    <input
                      id="signup-password"
                      type={showSignupPassword ? "text" : "password"}
                      autoComplete="new-password"
                      placeholder="Create a password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      className={`${inputClass} ${"pm-auth-passwordInput"}`}
                      required
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setShowSignupPassword((current) => !current)
                      }
                      aria-label={
                        showSignupPassword ? "Hide password" : "Show password"
                      }
                      aria-pressed={showSignupPassword}
                      className={"pm-auth-passwordToggle"}
                    >
                      <EyeIcon hidden={!showSignupPassword} />
                    </button>
                  </div>
                  <p className={"pm-auth-passwordHint"}>
                    At least 8 characters, including uppercase, lowercase, and
                    a number.
                  </p>
                </div>

                <div className={"pm-auth-field"}>
                  <label
                    htmlFor="signup-confirm-password"
                    className={"pm-auth-label"}
                  >
                    Confirm password
                  </label>
                  <div className={"pm-auth-passwordWrap"}>
                    <input
                      id="signup-confirm-password"
                      type={showConfirmPassword ? "text" : "password"}
                      autoComplete="new-password"
                      placeholder="Enter your password again"
                      value={confirmPassword}
                      onChange={(event) =>
                        setConfirmPassword(event.target.value)
                      }
                      className={`${inputClass} ${"pm-auth-passwordInput"}`}
                      required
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
                      className={"pm-auth-passwordToggle"}
                    >
                      <EyeIcon hidden={!showConfirmPassword} />
                    </button>
                  </div>
                </div>

                <div className={"pm-auth-terms"}>
                  <label className={"pm-auth-termsLabel"}>
                    <input
                      type="checkbox"
                      checked={termsAccepted}
                      onChange={(event) =>
                        setTermsAccepted(event.target.checked)
                      }
                      className={"pm-auth-checkbox"}
                    />
                    <span>I agree to the <Link href="/terms" className="font-semibold text-white underline decoration-[#D8C99F] underline-offset-2 hover:text-[#E4D3A6]">Terms and Conditions</Link>.</span>
                  </label>
                  <label className={"pm-auth-termsLabel"}>
                    <input
                      type="checkbox"
                      checked={privacyAccepted}
                      onChange={(event) =>
                        setPrivacyAccepted(event.target.checked)
                      }
                      className={"pm-auth-checkbox"}
                    />
                    <span>I agree to the <Link href="/privacy" className="font-semibold text-white underline decoration-[#D8C99F] underline-offset-2 hover:text-[#E4D3A6]">Privacy Policy</Link>.</span>
                  </label>
                </div>

                {signupError && (
                  <p role="alert" className={"pm-auth-errorMessage"}>
                    {signupError}
                  </p>
                )}

                {signupSuccess && (
                  <p role="status" className={"pm-auth-successMessage"}>
                    {signupSuccess}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isCreatingAccount}
                  className={"pm-auth-primaryButton"}
                >
                  {isCreatingAccount ? "Creating account..." : "Create account"}
                </button>
              </form>

              <p className={"pm-auth-switchText"}>
                Already have an account?{" "}
                <Link
                  href="/login"
                  onClick={(event) => {
                    event.preventDefault();
                    switchAuthMode("login");
                  }}
                  className={"pm-auth-switchLink"}
                >
                  Sign in
                </Link>
              </p>
            </div>
          </section>
    </AuthPageShell>
  );
}
