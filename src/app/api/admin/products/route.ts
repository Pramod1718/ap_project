
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdminAuthorization } from "@/lib/supabase/admin-auth";
import { enforceUserRateLimit } from "@/lib/security/rate-limit";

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

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const authorization = await requireAdminAuthorization(supabase);

    if (!authorization.authorized) {
      return NextResponse.json(
        { error: "Admin authorization required." },
        { status: authorization.status }
      );
    }

    const limit = await enforceUserRateLimit(supabase, "admin:products");
    if (!limit.allowed) {
      return NextResponse.json(
        { error: limit.unavailable ? "Security service temporarily unavailable." : "Too many requests. Please wait before trying again." },
        { status: limit.unavailable ? 503 : 429, headers: { "Retry-After": "60" } }
      );
    }

    const body: unknown = await request.json();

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
        error.message.toLowerCase().includes("duplicate key") ||
        error.message.toLowerCase().includes("products_barcode_key");

      return NextResponse.json(
        {
          error: duplicateBarcode
            ? "This barcode already exists."
            : "Could not save the product. Please try again.",
        },
        { status: 400 }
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

    return NextResponse.json(
      { error: "An unexpected error occurred." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const supabase = await createClient();
    const authorization = await requireAdminAuthorization(supabase);

    if (!authorization.authorized) {
      return NextResponse.json(
        { error: "Admin authorization required." },
        { status: authorization.status }
      );
    }

    const limit = await enforceUserRateLimit(supabase, "admin:products");
    if (!limit.allowed) {
      return NextResponse.json(
        { error: limit.unavailable ? "Security service temporarily unavailable." : "Too many requests. Please wait before trying again." },
        { status: limit.unavailable ? 503 : 429, headers: { "Retry-After": "60" } }
      );
    }

    const body: unknown = await request.json();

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
            : "Could not update the product. Please try again.",
        },
        { status: 400 }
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

    return NextResponse.json(
      { error: "An unexpected error occurred." },
      { status: 500 }
    );
  }
}

