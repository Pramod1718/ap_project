
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdminAuthorization } from "@/lib/supabase/admin-auth";

function isValidObject(body: unknown): body is Record<string, unknown> {
  return (
    typeof body === "object" &&
    body !== null &&
    !Array.isArray(body)
  );
}

function optionalText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  return value.trim() || null;
}

function optionalNumber(value: unknown): number | null {
  if (value === "" || value === null || value === undefined) {
    return null;
  }

  const number = Number(value);
  return Number.isFinite(number) ? number : NaN;
}

async function authorizeAdmin() {
  const supabase = await createClient();
  return requireAdminAuthorization(supabase);
}

function hasSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;

  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

async function readJsonBody(
  request: Request
): Promise<
  | { ok: true; value: unknown }
  | { ok: false; status: 400 | 413 }
> {
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > 16 * 1024) {
    return { ok: false, status: 413 };
  }

  try {
    const rawBody = await request.text();
    if (new TextEncoder().encode(rawBody).byteLength > 16 * 1024) {
      return { ok: false, status: 413 };
    }
    return { ok: true, value: JSON.parse(rawBody) as unknown };
  } catch {
    return { ok: false, status: 400 };
  }
}

export async function POST(request: Request) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json(
      { error: "Request could not be verified." },
      { status: 403 }
    );
  }

  try {
    const authorization = await authorizeAdmin();

    if (!authorization.authorized) {
      return NextResponse.json(
        { error: "Admin authorization required." },
        { status: authorization.status }
      );
    }

    const parsedBody = await readJsonBody(request);
    if (!parsedBody.ok) {
      return NextResponse.json(
        {
          error:
            parsedBody.status === 413
              ? "Request body is too large."
              : "Invalid request body.",
        },
        { status: parsedBody.status }
      );
    }

    const body = parsedBody.value;

    if (!isValidObject(body)) {
      return NextResponse.json(
        { error: "Invalid product data." },
        { status: 400 }
      );
    }

    const name = optionalText(body.name);
    const barcode = optionalText(body.barcode);
    const price = optionalNumber(body.price);
    const gstRate = optionalNumber(body.gst_rate);
    const stockQuantity = optionalNumber(body.stock_quantity);

    if (!name || !barcode) {
      return NextResponse.json(
        { error: "Product name and barcode are required." },
        { status: 400 }
      );
    }

    if (price === null || !Number.isFinite(price) || price < 0) {
      return NextResponse.json(
        { error: "A valid product price is required." },
        { status: 400 }
      );
    }

    if (
      stockQuantity === null ||
      !Number.isInteger(stockQuantity) ||
      stockQuantity < 0
    ) {
      return NextResponse.json(
        { error: "Opening stock must be a whole number of zero or greater." },
        { status: 400 }
      );
    }

    if (
      gstRate !== null &&
      (!Number.isFinite(gstRate) || gstRate < 0 || gstRate > 100)
    ) {
      return NextResponse.json(
        { error: "Enter a valid GST rate." },
        { status: 400 }
      );
    }

    const adminClient = createAdminClient();

    const { data: result, error } = await adminClient.rpc(
      "admin_create_product_with_inventory",
      {
        p_name: name,
        p_barcode: barcode,
        p_price: price,
        p_stock_quantity: stockQuantity,
        p_brand: optionalText(body.brand),
        p_description: optionalText(body.description),
        p_image_url: optionalText(body.image_url),
        p_unit: optionalText(body.unit),
        p_gst_rate: gstRate,
        p_hsn_code: optionalText(body.hsn_code),
        p_gst_category: optionalText(body.gst_category),
      }
    );

    if (error) {
      console.error("Product creation error:", error.message);

      const duplicateBarcode =
        error.code === "23505" ||
        error.message.toLowerCase().includes("products_barcode_key");

      return NextResponse.json(
        {
          error: duplicateBarcode
            ? "This barcode already exists."
            : "The product could not be saved. Check the server logs for details.",
        },
        { status: duplicateBarcode ? 409 : 500 }
      );
    }

    return NextResponse.json(
      {
        message: "Product and inventory added successfully.",
        result,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Add product API error:", error);

    const message = error instanceof Error ? error.message : "";
    const missingCredentials =
      message.includes("Supabase server credentials are not configured.");

    return NextResponse.json(
      {
        error: missingCredentials
          ? "Product service is not configured. Check the Supabase server credentials in the Netlify environment settings."
          : "The product could not be saved because the server encountered an error. Check the Netlify function logs for the detailed cause.",
      },
      { status: missingCredentials ? 503 : 500 }
    );
  }
}

export async function PATCH(request: Request) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json(
      { error: "Request could not be verified." },
      { status: 403 }
    );
  }

  try {
    const authorization = await authorizeAdmin();

    if (!authorization.authorized) {
      return NextResponse.json(
        { error: "Admin authorization required." },
        { status: authorization.status }
      );
    }

    const parsedBody = await readJsonBody(request);
    if (!parsedBody.ok) {
      return NextResponse.json(
        {
          error:
            parsedBody.status === 413
              ? "Request body is too large."
              : "Invalid request body.",
        },
        { status: parsedBody.status }
      );
    }

    const body = parsedBody.value;

    if (!isValidObject(body)) {
      return NextResponse.json(
        { error: "Invalid product data." },
        { status: 400 }
      );
    }

    const id = optionalText(body.id);
    const name = optionalText(body.name);
    const barcode = optionalText(body.barcode);
    const price = optionalNumber(body.price);
    const stockQuantity = optionalNumber(body.stock_quantity);
    const gstRate = optionalNumber(body.gst_rate);

    if (!id || !/^[0-9a-f-]{36}$/i.test(id)) {
      return NextResponse.json(
        { error: "A valid product ID is required." },
        { status: 400 }
      );
    }

    if (!name || !barcode) {
      return NextResponse.json(
        { error: "Product name and barcode are required." },
        { status: 400 }
      );
    }

    if (price === null || !Number.isFinite(price) || price < 0) {
      return NextResponse.json(
        { error: "A valid product price is required." },
        { status: 400 }
      );
    }

    if (
      stockQuantity === null ||
      !Number.isInteger(stockQuantity) ||
      stockQuantity < 0
    ) {
      return NextResponse.json(
        { error: "Stock must be a whole number of zero or greater." },
        { status: 400 }
      );
    }

    if (
      gstRate !== null &&
      (!Number.isFinite(gstRate) || gstRate < 0 || gstRate > 100)
    ) {
      return NextResponse.json(
        { error: "Enter a valid GST rate." },
        { status: 400 }
      );
    }

    const adminClient = createAdminClient();

    const { data: result, error } = await adminClient.rpc(
      "admin_update_product_with_inventory",
      {
        p_product_id: id,
        p_name: name,
        p_barcode: barcode,
        p_price: price,
        p_stock_quantity: stockQuantity,
        p_brand: optionalText(body.brand),
        p_description: optionalText(body.description),
        p_image_url: optionalText(body.image_url),
        p_unit: optionalText(body.unit),
        p_gst_rate: gstRate,
        p_hsn_code: optionalText(body.hsn_code),
        p_gst_category: optionalText(body.gst_category),
      }
    );

    if (error) {
      console.error("Product update error:", error.message);

      const duplicateBarcode =
        error.message.toLowerCase().includes("duplicate key") ||
        error.message.toLowerCase().includes("products_barcode_key");

      return NextResponse.json(
        {
          error: duplicateBarcode
            ? "This barcode already exists."
            : "The product could not be updated. Check the server logs for details.",
        },
        { status: duplicateBarcode ? 409 : 500 }
      );
    }

    return NextResponse.json(
      {
        message: "Product and inventory updated successfully.",
        result,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Update product API error:", error);

    const message = error instanceof Error ? error.message : "";
    const missingCredentials =
      message.includes("Supabase server credentials are not configured.");

    return NextResponse.json(
      {
        error: missingCredentials
          ? "Product service is not configured. Check the Supabase server credentials in the Netlify environment settings."
          : "The product could not be updated because the server encountered an error. Check the Netlify function logs for the detailed cause.",
      },
      { status: missingCredentials ? 503 : 500 }
    );
  }
}

