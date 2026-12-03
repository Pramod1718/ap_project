
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireAdminAuthorization } from "@/lib/supabase/admin-auth";

type MfaRequest =
  | { action: "factors" }
  | { action: "enroll" }
  | { action: "challenge"; factorId: string }
  | {
      action: "enroll-verify";
      factorId: string;
      code: string;
    }
  | {
      action: "verify";
      factorId: string;
      challengeId: string;
      code: string;
    };

type ServerSupabaseClient = Awaited<ReturnType<typeof createClient>>;

function jsonResponse(body: object, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

function hasSameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");

  if (!origin) return false;

  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

function parseMfaRequest(value: unknown): MfaRequest | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null;
  }

  const body = value as Record<string, unknown>;

  if (body.action === "factors" || body.action === "enroll") {
    return { action: body.action };
  }

  if (
    body.action === "challenge" &&
    typeof body.factorId === "string" &&
    body.factorId.length > 0 &&
    body.factorId.length <= 128
  ) {
    return { action: "challenge", factorId: body.factorId };
  }

  if (
    body.action === "enroll-verify" &&
    typeof body.factorId === "string" &&
    body.factorId.length > 0 &&
    body.factorId.length <= 128 &&
    typeof body.code === "string" &&
    /^[0-9]{6,8}$/.test(body.code)
  ) {
    return {
      action: "enroll-verify",
      factorId: body.factorId,
      code: body.code,
    };
  }

  if (
    body.action === "verify" &&
    typeof body.factorId === "string" &&
    body.factorId.length > 0 &&
    body.factorId.length <= 128 &&
    typeof body.challengeId === "string" &&
    body.challengeId.length > 0 &&
    body.challengeId.length <= 128 &&
    typeof body.code === "string" &&
    /^[0-9]{6,8}$/.test(body.code)
  ) {
    return {
      action: "verify",
      factorId: body.factorId,
      challengeId: body.challengeId,
      code: body.code,
    };
  }

  return null;
}

async function isAdminPasswordSession(
  supabase: ServerSupabaseClient
) {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) return false;

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  return !profileError && profile?.role === "admin";
}

export async function POST(request: NextRequest) {
  if (!hasSameOrigin(request)) {
    return jsonResponse(
      { error: "Request could not be verified." },
      403
    );
  }

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > 8 * 1024) {
    return jsonResponse({ error: "Request body is too large." }, 413);
  }

  let requestBody: unknown;

  try {
    const rawBody = await request.text();
    if (new TextEncoder().encode(rawBody).byteLength > 8 * 1024) {
      return jsonResponse({ error: "Request body is too large." }, 413);
    }
    requestBody = JSON.parse(rawBody) as unknown;
  } catch {
    return jsonResponse({ error: "Invalid request." }, 400);
  }

  const payload = parseMfaRequest(requestBody);

  if (!payload) {
    return jsonResponse({ error: "Invalid request." }, 400);
  }

  const supabase = await createClient();

  if (!(await isAdminPasswordSession(supabase))) {
    return jsonResponse(
      { error: "Administrator access could not be verified." },
      403
    );
  }

  const { data: withinRateLimit, error: rateLimitError } = await supabase.rpc(
    "consume_admin_mfa_rate_limit"
  );

  if (rateLimitError) {
    console.error("Admin MFA rate-limit check failed:", rateLimitError.message);
    return jsonResponse(
      { error: "Authenticator verification is temporarily unavailable." },
      503
    );
  }

  if (withinRateLimit !== true) {
    return NextResponse.json(
      { error: "Too many authenticator requests. Try again in five minutes." },
      { status: 429, headers: { "Cache-Control": "no-store", "Retry-After": "300" } }
    );
  }

  const { data: factorData, error: factorError } =
    await supabase.auth.mfa.listFactors();

  if (factorError) {
    return jsonResponse(
      { error: "Authenticator verification is temporarily unavailable." },
      503
    );
  }

  const allTotpFactors = factorData.all.filter(
    (factor) => factor.factor_type === "totp"
  );

  const verifiedTotpFactors = factorData.totp;

  if (payload.action === "factors") {
    return jsonResponse({
      factors: verifiedTotpFactors.map(({ id }) => ({ id })),
    });
  }

  if (payload.action === "enroll") {
    if (allTotpFactors.length > 0) {
      return jsonResponse(
        {
          error:
            "An authenticator is already registered or a previous setup is pending. Contact your system owner for assistance.",
        },
        409
      );
    }

    const { data, error } = await supabase.auth.mfa.enroll({
      factorType: "totp",
      friendlyName: "PocketMart Administrator",
    });

    if (error) {
      return jsonResponse(
        { error: "Could not create an authenticator setup." },
        400
      );
    }

    return jsonResponse({
      factorId: data.id,
      qrCode: data.totp.qr_code,
      secret: data.totp.secret,
    });
  }

  if (payload.action === "enroll-verify") {
    const pendingFactor = allTotpFactors.find(
      (factor) =>
        factor.id === payload.factorId &&
        factor.status === "unverified"
    );

    if (!pendingFactor) {
      return jsonResponse(
        { error: "The pending authenticator could not be confirmed." },
        403
      );
    }

    const { data: challengeData, error: challengeError } =
      await supabase.auth.mfa.challenge({
        factorId: pendingFactor.id,
      });

    if (challengeError) {
      return jsonResponse(
        { error: "Could not start authenticator verification." },
        400
      );
    }

    const { error: verifyError } = await supabase.auth.mfa.verify({
      factorId: pendingFactor.id,
      challengeId: challengeData.id,
      code: payload.code,
    });

    if (verifyError) {
      return jsonResponse(
        { error: "The authenticator code could not be verified." },
        400
      );
    }

    const authorization = await requireAdminAuthorization(supabase);

    if (!authorization.authorized) {
      return jsonResponse(
        { error: "Administrator verification could not be completed." },
        authorization.status
      );
    }

    return jsonResponse({ verified: true });
  }

  const selectedFactor = verifiedTotpFactors.find(
    (factor) => factor.id === payload.factorId
  );

  if (!selectedFactor) {
    return jsonResponse(
      { error: "A verified authenticator could not be confirmed." },
      403
    );
  }

  if (payload.action === "challenge") {
    const { data, error } = await supabase.auth.mfa.challenge({
      factorId: selectedFactor.id,
    });

    if (error) {
      return jsonResponse(
        { error: "Could not start authenticator verification." },
        403
      );
    }

    return jsonResponse({ challengeId: data.id });
  }

  const { error: verifyError } = await supabase.auth.mfa.verify({
    factorId: selectedFactor.id,
    challengeId: payload.challengeId,
    code: payload.code,
  });

  if (verifyError) {
    return jsonResponse(
      { error: "The authenticator code could not be verified." },
      400
    );
  }

  const authorization = await requireAdminAuthorization(supabase);

  if (!authorization.authorized) {
    return jsonResponse(
      { error: "Administrator verification could not be completed." },
      authorization.status
    );
  }

  return jsonResponse({ verified: true });
}
