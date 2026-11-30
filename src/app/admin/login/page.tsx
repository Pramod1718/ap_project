
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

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

function BasketIcon() {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      className="h-9 w-9"
      aria-hidden="true"
    >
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

      router.replace("/admin/dashboard");
      router.refresh();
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

      router.replace("/admin/dashboard");
      router.refresh();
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
    <main className="min-h-screen bg-[#F7F5EE] text-[#173B2F]">
      <header className="flex items-center justify-between border-b border-[#B6A58A]/35 px-5 py-4 sm:px-8 lg:px-14">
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

        <span className="hidden text-sm font-medium text-[#59675B] sm:block">
          Secure administrator access
        </span>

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
            PocketMart administration
          </div>

          <h1 className="max-w-lg text-5xl font-semibold leading-tight tracking-tight text-[#173B2F] lg:text-6xl">
            Your store,
            <br />
            <span className="text-[#A68A45]">thoughtfully managed.</span>
          </h1>

          <p className="mt-6 max-w-md text-base leading-8 text-[#687368]">
            Sign in with your administrator account and confirm your identity
            with your registered authenticator.
          </p>

          <div className="mt-10 flex items-center gap-3 text-sm font-medium text-[#59675B]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#A68A45]" />
            Password and authenticator verification required
          </div>
        </section>

        <section
          className="mx-auto w-full max-w-[500px] rounded-[1.75rem] border border-[#B6A58A]/35 bg-white p-6 shadow-[0_24px_70px_rgba(23,59,47,0.09)] sm:p-9 lg:p-10"
          aria-labelledby="admin-login-title"
        >
          <p className="text-sm font-semibold text-[#6F603F]">
            Administrator portal
          </p>

          <h2
            id="admin-login-title"
            className="mt-2 text-3xl font-semibold tracking-tight text-[#173B2F]"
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

          <p className="mt-2 text-sm leading-6 text-[#687368]">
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
              className="mt-8 space-y-5"
              onSubmit={handlePasswordSubmit}
              noValidate
            >
              <div>
                <label
                  htmlFor="admin-email"
                  className="mb-2 block text-sm font-semibold text-[#24352B]"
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
                  className="min-h-12 w-full rounded-xl border border-[#B6A58A]/70 bg-[#FDFCFA] px-4 text-base text-[#24352B] outline-none transition placeholder:text-[#777D75] focus-visible:ring-2 focus-visible:ring-[#355E3B] focus-visible:ring-offset-2"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-password"
                  className="mb-2 block text-sm font-semibold text-[#24352B]"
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
                className="flex min-h-12 w-full items-center justify-center rounded-full bg-[#355E3B] px-6 py-3 text-base font-semibold text-white shadow-md transition hover:bg-[#173B2F] disabled:cursor-wait disabled:opacity-75"
              >
                {isSubmitting ? "Verifying account..." : "Continue securely"}
              </button>
            </form>
          )}

          {step === "factor" && (
            <form className="mt-8 space-y-5" onSubmit={handleChallengeSubmit}>
              <div>
                <label
                  htmlFor="admin-factor"
                  className="mb-2 block text-sm font-semibold text-[#24352B]"
                >
                  Registered authenticator
                </label>

                <select
                  id="admin-factor"
                  value={selectedFactorId}
                  onChange={(event) => setSelectedFactorId(event.target.value)}
                  required
                  className="min-h-12 w-full rounded-xl border border-[#B6A58A]/70 bg-[#FDFCFA] px-4 text-base text-[#24352B] outline-none focus-visible:ring-2 focus-visible:ring-[#355E3B] focus-visible:ring-offset-2"
                >
                  {factors.map((factor, index) => (
                    <option key={factor.id} value={factor.id}>
                      Authenticator {index + 1}
                    </option>
                  ))}
                </select>
              </div>

              {errorMessage && (
                <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm leading-6 text-red-800">
                  {errorMessage}
                </p>
              )}

              <button
                type="submit"
                disabled={isSubmitting || !selectedFactorId}
                className="flex min-h-12 w-full items-center justify-center rounded-full bg-[#355E3B] px-6 py-3 text-base font-semibold text-white shadow-md transition hover:bg-[#173B2F] disabled:cursor-wait disabled:opacity-75"
              >
                {isSubmitting ? "Preparing verification..." : "Continue"}
              </button>

              <button
                type="button"
                onClick={useDifferentAccount}
                disabled={isSubmitting}
                className="min-h-11 w-full rounded-full px-4 py-2 text-sm font-semibold text-[#355E3B] hover:bg-[#F7F5EE] disabled:opacity-60"
              >
                Use a different account
              </button>
            </form>
          )}

          {step === "code" && (
            <form className="mt-8 space-y-5" onSubmit={handleCodeSubmit}>
              <div>
                <label
                  htmlFor="admin-totp-code"
                  className="mb-2 block text-sm font-semibold text-[#24352B]"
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
                  className="min-h-12 w-full rounded-xl border border-[#B6A58A]/70 bg-[#FDFCFA] px-4 text-center text-xl tracking-[0.35em] text-[#24352B] outline-none transition placeholder:text-sm placeholder:tracking-normal focus-visible:ring-2 focus-visible:ring-[#355E3B] focus-visible:ring-offset-2"
                />
              </div>

              {errorMessage && (
                <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm leading-6 text-red-800">
                  {errorMessage}
                </p>
              )}

              <button
                type="submit"
                disabled={isSubmitting || code.length < 6}
                className="flex min-h-12 w-full items-center justify-center rounded-full bg-[#355E3B] px-6 py-3 text-base font-semibold text-white shadow-md transition hover:bg-[#173B2F] disabled:cursor-wait disabled:opacity-75"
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
                className="min-h-11 w-full rounded-full px-4 py-2 text-sm font-semibold text-[#355E3B] hover:bg-[#F7F5EE] disabled:opacity-60"
              >
                Choose another authenticator
              </button>

              <button
                type="button"
                onClick={useDifferentAccount}
                disabled={isSubmitting}
                className="min-h-11 w-full rounded-full px-4 py-2 text-sm font-semibold text-[#59675B] hover:bg-[#F7F5EE] disabled:opacity-60"
              >
                Use a different account
              </button>
            </form>
          )}

          {step === "enroll" && (
            <div className="mt-8 space-y-5">
              <div className="rounded-xl border border-[#B6A58A]/40 bg-[#F7F5EE] p-4">
                <p className="text-sm font-semibold text-[#24352B]">
                  Scan this QR code
                </p>

                <div className="mt-4 flex justify-center rounded-xl bg-white p-4">
                  <img
                    src={qrCode}
                    alt="Administrator authenticator setup QR code"
                    className="h-52 w-52 max-w-full object-contain"
                  />
                </div>

                <p className="mt-4 text-xs leading-5 text-[#687368]">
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
                className="flex min-h-12 w-full items-center justify-center rounded-full bg-[#355E3B] px-6 py-3 text-base font-semibold text-white shadow-md transition hover:bg-[#173B2F]"
              >
                I have added the authenticator
              </button>

              <button
                type="button"
                onClick={useDifferentAccount}
                disabled={isSubmitting}
                className="min-h-11 w-full rounded-full px-4 py-2 text-sm font-semibold text-[#59675B] hover:bg-[#F7F5EE] disabled:opacity-60"
              >
                Cancel and use a different account
              </button>
            </div>
          )}

          {step === "enroll-code" && (
            <form className="mt-8 space-y-5" onSubmit={handleEnrollmentSubmit}>
              <div>
                <label
                  htmlFor="admin-enrollment-code"
                  className="mb-2 block text-sm font-semibold text-[#24352B]"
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
                  className="min-h-12 w-full rounded-xl border border-[#B6A58A]/70 bg-[#FDFCFA] px-4 text-center text-xl tracking-[0.35em] text-[#24352B] outline-none transition placeholder:text-sm placeholder:tracking-normal focus-visible:ring-2 focus-visible:ring-[#355E3B] focus-visible:ring-offset-2"
                />
              </div>

              {errorMessage && (
                <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm leading-6 text-red-800">
                  {errorMessage}
                </p>
              )}

              <button
                type="submit"
                disabled={isSubmitting || code.length < 6}
                className="flex min-h-12 w-full items-center justify-center rounded-full bg-[#355E3B] px-6 py-3 text-base font-semibold text-white shadow-md transition hover:bg-[#173B2F] disabled:cursor-wait disabled:opacity-75"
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
                className="min-h-11 w-full rounded-full px-4 py-2 text-sm font-semibold text-[#355E3B] hover:bg-[#F7F5EE] disabled:opacity-60"
              >
                Back to QR code
              </button>
            </form>
          )}

          {errorMessage && step === "enroll" && (
            <p
              role="alert"
              className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm leading-6 text-red-800"
            >
              {errorMessage}
            </p>
          )}

          <p className="mt-7 border-t border-[#B6A58A]/35 pt-5 text-center text-xs leading-5 text-[#777D75]">
            Administrator access requires password verification and a verified
            authenticator.
          </p>
        </section>
      </div>
    </main>
  );
}
