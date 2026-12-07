import { NextResponse } from "next/server";

const MAX_REPORT_BYTES = 16 * 1024;

function safeOrigin(value: unknown): string | null {
  if (typeof value !== "string" || !value) return null;
  try {
    return new URL(value).origin;
  } catch {
    return value.slice(0, 40);
  }
}

export async function POST(request: Request) {
  const contentLength = Number(request.headers.get("content-length") || "0");
  if (Number.isFinite(contentLength) && contentLength > MAX_REPORT_BYTES) {
    return new NextResponse(null, { status: 413 });
  }

  const contentType = (request.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  if (!["application/csp-report", "application/reports+json", "application/json"].includes(contentType)) {
    return new NextResponse(null, { status: 415 });
  }

  try {
    const raw = await request.text();
    if (Buffer.byteLength(raw, "utf8") > MAX_REPORT_BYTES) {
      return new NextResponse(null, { status: 413 });
    }

    const payload: unknown = JSON.parse(raw);
    if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
      return new NextResponse(null, { status: 400 });
    }

    const root = payload as Record<string, unknown>;
    const reportValue = root["csp-report"] ?? root;
    if (typeof reportValue !== "object" || reportValue === null || Array.isArray(reportValue)) {
      return new NextResponse(null, { status: 400 });
    }

    const report = reportValue as Record<string, unknown>;
    const directive = report["effective-directive"] ?? report["violated-directive"] ?? report["type"];
    const blockedUri = report["blocked-uri"] ?? report["blockedURL"];
    const documentUri = report["document-uri"] ?? report["documentURL"];
    const disposition = report["disposition"];

    // Keep logs useful while avoiding full page URLs, query strings and user data.
    console.warn("POCKETMART_CSP_REPORT", {
      directive: typeof directive === "string" ? directive.slice(0, 120) : "unknown",
      blockedOrigin: safeOrigin(blockedUri),
      documentOrigin: safeOrigin(documentUri),
      disposition: typeof disposition === "string" ? disposition.slice(0, 32) : "report",
    });

    return new NextResponse(null, { status: 204 });
  } catch {
    return new NextResponse(null, { status: 400 });
  }
}
