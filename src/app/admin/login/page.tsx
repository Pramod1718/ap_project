
"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import AuthPageShell, {
  AuthPanelBrand,
  AuthSuccessOverlay,
} from "@/components/auth/auth-page-shell";

type MfaResponse = {
  error?: string;
  factors?: { id: string }[];
  challengeId?: string;
  verified?: boolean;
  factorId?: string;
  qrCode?: string;
  secret?: string;
};

function isMfaResponse(value: unknown): value is MfaResponse {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }

  const response = value as Record<string, unknown>;

  if (
    response.error !== undefined &&
    typeof response.error !== "string"
  ) {
    return false;
  }

  if (
    response.challengeId !== undefined &&
    typeof response.challengeId !== "string"
  ) {
    return false;
  }

  if (
    response.verified !== undefined &&
    typeof response.verified !== "boolean"
  ) {
    return false;
  }

  if (
    response.factorId !== undefined &&
    typeof response.factorId !== "string"
  ) {
    return false;
  }

  if (
    response.qrCode !== undefined &&
    typeof response.qrCode !== "string"
  ) {
    return false;
  }

  if (
    response.secret !== undefined &&
    typeof response.secret !== "string"
  ) {
    return false;
  }

  if (response.factors !== undefined) {
    if (
      !Array.isArray(response.factors) ||
      !response.factors.every(
        (factor) =>
          typeof factor === "object" &&
          factor !== null &&
          "id" in factor &&
          typeof factor.id === "string"
      )
    ) {
      return false;
    }
  }

  return true;
}

async function requestMfa(
  body: Record<string, string>
): Promise<MfaResponse> {
  const response = await fetch("/api/admin/auth/mfa", {
    method: "POST",
    credentials: "same-origin",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  let responseBody: unknown;

  try {
    responseBody = await response.json();
  } catch {
    throw new Error("The verification service returned an invalid response.");
  }

  if (!isMfaResponse(responseBody)) {
    throw new Error("The verification service returned an invalid response.");
  }

  if (!response.ok) {
    throw new Error(
      responseBody.error ?? "Administrator verification could not be completed."
    );
  }

  return responseBody;
}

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

export default function AdminLoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [step, setStep] = useState<
    "credentials" | "factor" | "code" | "enroll" | "enroll-code"
  >("credentials");

  const [factors, setFactors] = useState<{ id: string }[]>([]);
  const [selectedFactorId, setSelectedFactorId] = useState("");
  const [challengeId, setChallengeId] = useState("");

  const [enrollmentFactorId, setEnrollmentFactorId] = useState("");
  const [qrCode, setQrCode] = useState("");
  const [secret, setSecret] = useState("");

  const [code, setCode] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [isSuccess, setIsSuccess] = useState(false);

  async function handlePasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isSubmitting) return;

    setErrorMessage("");

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || !password) {
      setErrorMessage("Enter a valid email address and password.");
      return;
    }

    setIsSubmitting(true);

    const supabase = createClient();

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error || !data.user) {
        setErrorMessage("Email or password could not be verified.");
        return;
      }

      setPassword("");

      const result = await requestMfa({ action: "factors" });
      const availableFactors = result.factors ?? [];

      if (availableFactors.length === 0) {
        const enrollment = await requestMfa({ action: "enroll" });

        if (
          !enrollment.factorId ||
          !enrollment.qrCode ||
          !enrollment.secret
        ) {
          throw new Error("Could not create an authenticator setup.");
        }

        setEnrollmentFactorId(enrollment.factorId);
        setQrCode(enrollment.qrCode);
        setSecret(enrollment.secret);
        setCode("");
        setStep("enroll");
        return;
      }

      setFactors(availableFactors);
      setSelectedFactorId(availableFactors[0].id);
      setStep("factor");
    } catch (error) {
      await supabase.auth.signOut();

      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Administrator verification is temporarily unavailable. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleChallengeSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isSubmitting || !selectedFactorId) return;

    setErrorMessage("");
    setIsSubmitting(true);

    try {
      const result = await requestMfa({
        action: "challenge",
        factorId: selectedFactorId,
      });

      if (!result.challengeId) {
        setErrorMessage("Could not start authenticator verification.");
        return;
      }

      setChallengeId(result.challengeId);
      setStep("code");
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Could not start authenticator verification."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleCodeSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isSubmitting || !selectedFactorId || !challengeId) return;

    if (!/^[0-9]{6,8}$/.test(code)) {
      setErrorMessage("Enter the current 6–8 digit authenticator code.");
      return;
    }

    setErrorMessage("");
    setIsSubmitting(true);

    try {
      const result = await requestMfa({
        action: "verify",
        factorId: selectedFactorId,
        challengeId,
        code,
      });

      if (!result.verified) {
        setErrorMessage("Administrator verification could not be completed.");
        return;
      }

      setIsSuccess(true);
      window.setTimeout(() => {
        router.replace("/admin/dashboard");
        router.refresh();
      }, 1050);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "The authenticator code could not be verified."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleEnrollmentSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isSubmitting || !enrollmentFactorId) return;

    if (!/^[0-9]{6,8}$/.test(code)) {
      setErrorMessage("Enter the current 6–8 digit authenticator code.");
      return;
    }

    setErrorMessage("");
    setIsSubmitting(true);

    try {
      const result = await requestMfa({
        action: "enroll-verify",
        factorId: enrollmentFactorId,
        code,
      });

      if (!result.verified) {
        setErrorMessage("Authenticator setup could not be verified.");
        return;
      }

      setQrCode("");
      setSecret("");
      setCode("");

      setIsSuccess(true);
      window.setTimeout(() => {
        router.replace("/admin/dashboard");
        router.refresh();
      }, 1050);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "The authenticator code could not be verified."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function useDifferentAccount() {
    if (isSubmitting) return;

    setIsSubmitting(true);
    setErrorMessage("");

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signOut();

      if (error) {
        setErrorMessage("Could not end the current sign-in session.");
        return;
      }

      setPassword("");
      setCode("");
      setFactors([]);
      setSelectedFactorId("");
      setChallengeId("");
      setEnrollmentFactorId("");
      setQrCode("");
      setSecret("");
      setStep("credentials");
    } catch {
      setErrorMessage("Could not end the current sign-in session.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthPageShell
      adminMode
      audience="POCKETMART · ADMIN ACCESS"
      pageTitle={
        <>
          Your store, <span>thoughtfully managed.</span>
        </>
      }
      welcomeTitle={
        <>
          Welcome to PocketMart <em>Admin</em>
        </>
      }
      welcomeText="Manage your supermarket operations with complete control and visibility."
      footerText="Administrator access requires password verification and a verified authenticator."
    >
      <section
        className="pm-auth-formPanel pm-auth-loginPanel"
          aria-labelledby="admin-login-title"
      >
        <div className="pm-auth-formContents">
          <AuthPanelBrand />
          <p className="pm-auth-formEyebrow">ADMINISTRATOR PORTAL</p>

          <h2
            id="admin-login-title"
            className="pm-auth-formTitle"
          >
            {step === "credentials"
              ? "Secure sign in"
              : step === "factor"
                ? "Choose an authenticator"
                : step === "code"
                  ? "Verify your identity"
                  : step === "enroll"
                    ? "Set up authenticator"
                    : "Confirm authenticator"}
          </h2>

          <p className="pm-auth-formDescription">
            {step === "credentials"
              ? "Use your existing PocketMart administrator account."
              : step === "factor"
                ? "Continue with a verified authenticator already registered to your account."
                : step === "code"
                  ? "Enter the current code from your authenticator app."
                  : step === "enroll"
                    ? "Scan this QR code with your authenticator app to register your administrator account."
                    : "Enter the current code from your newly registered authenticator app."}
          </p>

          {step === "credentials" && (
            <form
              className="pm-auth-form"
              onSubmit={handlePasswordSubmit}
              noValidate
            >
              <div>
                <label
                  htmlFor="admin-email"
                  className="pm-auth-label"
                >
                  Email address
                </label>

                <input
                  id="admin-email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    setErrorMessage("");
                  }}
                  placeholder="admin@example.com"
                  className="pm-auth-input"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-password"
                  className="pm-auth-label"
                >
                  Password
                </label>

                <div className="relative">
                  <input
                    id="admin-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(event) => {
                      setPassword(event.target.value);
                      setErrorMessage("");
                    }}
                    placeholder="Enter your password"
                    className="pm-auth-input pm-auth-passwordInput"
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword((current) => !current)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="pm-auth-passwordToggle"
                  >
                    <EyeIcon hidden={!showPassword} />
                  </button>
                </div>
              </div>

              {errorMessage && (
                <p
                  role="alert"
                  className="pm-auth-errorMessage"
                >
                  {errorMessage}
                </p>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="pm-auth-primaryButton"
              >
                {isSubmitting ? "Verifying account..." : "Continue securely"}
              </button>
            </form>
          )}

          {step === "factor" && (
            <form className="pm-auth-form" onSubmit={handleChallengeSubmit}>
              <div>
                <label
                  htmlFor="admin-factor"
                  className="pm-auth-label"
                >
                  Registered authenticator
                </label>

                <select
                  id="admin-factor"
                  value={selectedFactorId}
                  onChange={(event) => setSelectedFactorId(event.target.value)}
                  required
                  className="pm-auth-input"
                >
                  {factors.map((factor, index) => (
                    <option key={factor.id} value={factor.id}>
                      Authenticator {index + 1}
                    </option>
                  ))}
                </select>
              </div>

              {errorMessage && (
                <p role="alert" className="pm-auth-errorMessage">
                  {errorMessage}
                </p>
              )}

              <button
                type="submit"
                disabled={isSubmitting || !selectedFactorId}
                className="pm-auth-primaryButton"
              >
                {isSubmitting ? "Preparing verification..." : "Continue"}
              </button>

              <button
                type="button"
                onClick={useDifferentAccount}
                disabled={isSubmitting}
                className="pm-auth-secondaryTextButton"
              >
                Use a different account
              </button>
            </form>
          )}

          {step === "code" && (
            <form className="pm-auth-form" onSubmit={handleCodeSubmit}>
              <div>
                <label
                  htmlFor="admin-totp-code"
                  className="pm-auth-label"
                >
                  Authenticator code
                </label>

                <input
                  id="admin-totp-code"
                  name="code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6,8}"
                  maxLength={8}
                  required
                  value={code}
                  onChange={(event) => {
                    setCode(event.target.value.replace(/\D/g, "").slice(0, 8));
                    setErrorMessage("");
                  }}
                  placeholder="Enter your current code"
                  className="pm-auth-input pm-auth-codeInput"
                />
              </div>

              {errorMessage && (
                <p role="alert" className="pm-auth-errorMessage">
                  {errorMessage}
                </p>
              )}

              <button
                type="submit"
                disabled={isSubmitting || code.length < 6}
                className="pm-auth-primaryButton"
              >
                {isSubmitting ? "Verifying code..." : "Verify and sign in"}
              </button>

              <button
                type="button"
                onClick={() => {
                  setChallengeId("");
                  setCode("");
                  setErrorMessage("");
                  setStep("factor");
                }}
                disabled={isSubmitting}
                className="pm-auth-secondaryTextButton"
              >
                Choose another authenticator
              </button>

              <button
                type="button"
                onClick={useDifferentAccount}
                disabled={isSubmitting}
                className="pm-auth-secondaryTextButton"
              >
                Use a different account
              </button>
            </form>
          )}

          {step === "enroll" && (
            <div className="pm-auth-form">
              <div className="pm-auth-setupCard">
                <p className="text-sm font-semibold text-[#24352B]">
                  Scan this QR code
                </p>

                <div className="mt-4 flex justify-center rounded-xl bg-white p-4">
                  <Image
                    src={qrCode}
                    alt="Administrator authenticator setup QR code"
                    width={208}
                    height={208}
                    unoptimized
                    className="h-52 w-52 max-w-full object-contain"
                  />
                </div>

                <p className="pm-auth-setupDescription">
                  If you cannot scan the QR code, enter the setup key manually
                  in your authenticator app.
                </p>

                <div className="mt-3 break-all rounded-lg border border-[#B6A58A]/50 bg-white p-3 font-mono text-sm text-[#173B2F]">
                  {secret}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setCode("");
                  setErrorMessage("");
                  setStep("enroll-code");
                }}
                className="pm-auth-primaryButton"
              >
                I have added the authenticator
              </button>

              <button
                type="button"
                onClick={useDifferentAccount}
                disabled={isSubmitting}
                className="pm-auth-secondaryTextButton"
              >
                Cancel and use a different account
              </button>
            </div>
          )}

          {step === "enroll-code" && (
            <form className="pm-auth-form" onSubmit={handleEnrollmentSubmit}>
              <div>
                <label
                  htmlFor="admin-enrollment-code"
                  className="pm-auth-label"
                >
                  Authenticator code
                </label>

                <input
                  id="admin-enrollment-code"
                  name="code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6,8}"
                  maxLength={8}
                  required
                  value={code}
                  onChange={(event) => {
                    setCode(event.target.value.replace(/\D/g, "").slice(0, 8));
                    setErrorMessage("");
                  }}
                  placeholder="Enter your current code"
                  className="pm-auth-input pm-auth-codeInput"
                />
              </div>

              {errorMessage && (
                <p role="alert" className="pm-auth-errorMessage">
                  {errorMessage}
                </p>
              )}

              <button
                type="submit"
                disabled={isSubmitting || code.length < 6}
                className="pm-auth-primaryButton"
              >
                {isSubmitting ? "Confirming setup..." : "Verify and finish setup"}
              </button>

              <button
                type="button"
                onClick={() => {
                  setCode("");
                  setErrorMessage("");
                  setStep("enroll");
                }}
                disabled={isSubmitting}
                className="pm-auth-secondaryTextButton"
              >
                Back to QR code
              </button>
            </form>
          )}

          {errorMessage && step === "enroll" && (
            <p
              role="alert"
              className="pm-auth-errorMessage"
            >
              {errorMessage}
            </p>
          )}

        </div>
      </section>
      <AuthSuccessOverlay visible={isSuccess} kicker="ACCESS VERIFIED" title="Welcome to PocketMart" description="Preparing your administrator workspace" />
    </AuthPageShell>
  );
}
