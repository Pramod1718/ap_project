import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdminAuthorization } from "@/lib/supabase/admin-auth";

function isValidObject(body: unknown): body is Record<string, unknown> {
  return typeof body === "object" && body !== null && !Array.isArray(body);
}

function optionalText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  return value.trim() || null;
}

function optionalNumber(value: unknown): number | null {
  if (value === "" || value === null || value === undefined) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : NaN;
}

function buildBarcodeRange(startValue: unknown, endValue: unknown): string[] {
  const start = optionalText(startValue);
  const end = optionalText(endValue);
  if (!start || !end) throw new Error("Enter the first and last item barcode.");
  const startMatch = /^(.*?)(\d+)$/.exec(start);
  const endMatch = /^(.*?)(\d+)$/.exec(end);
  if (!startMatch || !endMatch || startMatch[1] !== endMatch[1] ||
      startMatch[2].length !== endMatch[2].length) {
    throw new Error("Use matching barcode formats, such as PM0001 to PM0050.");
  }
  const first = Number(startMatch[2]);
  const last = Number(endMatch[2]);
  const count = last - first + 1;
  if (!Number.isSafeInteger(first) || !Number.isSafeInteger(last) ||
      first < 0 || count < 1 || count > 1000) {
    throw new Error("The barcode range must contain between 1 and 1000 items.");
  }
  return Array.from({ length: count }, (_, index) =>
    `${startMatch[1]}${String(first + index).padStart(startMatch[2].length, "0")}`
  );
}

async function authorizeAdmin() {
  const supabase = await createClient();
  return requireAdminAuthorization(supabase);
}

export async function POST(request: Request) {
  try {
    const authorization = await authorizeAdmin();
    if (!authorization.authorized) {
      return NextResponse.json({ error: "Admin authorization required." }, { status: authorization.status });
    }

    const body: unknown = await request.json();
    if (!isValidObject(body)) {
      return NextResponse.json({ error: "Invalid product data." }, { status: 400 });
    }

    const name = optionalText(body.name);
    const price = optionalNumber(body.price);
    const departmentId = optionalText(body.department_id);
    const category = optionalText(body.category);
    const gstRate = optionalNumber(body.gst_rate);

    if (!name || !departmentId || !category) {
      return NextResponse.json({ error: "Product name, section and category are required." }, { status: 400 });
    }
    if (!/^[0-9a-f-]{36}$/i.test(departmentId)) {
      return NextResponse.json({ error: "Select a valid section." }, { status: 400 });
    }
    if (price === null || !Number.isFinite(price) || price < 0) {
      return NextResponse.json({ error: "A valid product price is required." }, { status: 400 });
    }
    if (gstRate !== null && (!Number.isFinite(gstRate) || gstRate < 0 || gstRate > 100)) {
      return NextResponse.json({ error: "Enter a valid GST rate." }, { status: 400 });
    }

    let barcodes: string[];
    try {
      barcodes = buildBarcodeRange(body.barcode_start, body.barcode_end);
    } catch (error) {
      return NextResponse.json({ error: error instanceof Error ? error.message : "Invalid barcode range." }, { status: 400 });
    }

    const adminClient = createAdminClient();
    const { data: result, error } = await adminClient.rpc("admin_create_product_units", {
      p_name: name,
      p_barcodes: barcodes,
      p_price: price,
      p_department_id: departmentId,
      p_category: category,
      p_brand: optionalText(body.brand),
      p_description: optionalText(body.description),
      p_image_url: optionalText(body.image_url),
      p_unit: optionalText(body.unit),
      p_gst_rate: gstRate,
      p_hsn_code: optionalText(body.hsn_code),
      p_gst_category: optionalText(body.gst_category),
      p_manufacturer_barcode: optionalText(body.manufacturer_barcode),
    });

    if (error) {
      console.error("Product unit creation error:", error.message);
      const duplicateBarcode = error.message.toLowerCase().includes("duplicate") ||
        error.message.toLowerCase().includes("already exist");
      return NextResponse.json({
        error: duplicateBarcode ? "One or more item barcodes already exist. Choose a new range." : error.message,
      }, { status: 400 });
    }

    return NextResponse.json({
      message: `${barcodes.length} individually barcoded item(s) added. Stock was calculated automatically.`,
      result,
    }, { status: 201 });
  } catch (error) {
    console.error("Add product API error:", error);
    return NextResponse.json({ error: "An unexpected error occurred." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const authorization = await authorizeAdmin();
    if (!authorization.authorized) {
      return NextResponse.json({ error: "Admin authorization required." }, { status: authorization.status });
    }

    const body: unknown = await request.json();
    if (!isValidObject(body)) {
      return NextResponse.json({ error: "Invalid product data." }, { status: 400 });
    }

    const id = optionalText(body.id);
    const name = optionalText(body.name);
    const barcode = optionalText(body.barcode);
    const price = optionalNumber(body.price);
    const stockQuantity = optionalNumber(body.stock_quantity);
    const gstRate = optionalNumber(body.gst_rate);

    if (!id || !/^[0-9a-f-]{36}$/i.test(id)) {
      return NextResponse.json({ error: "A valid product ID is required." }, { status: 400 });
    }
    if (!name || !barcode) {
      return NextResponse.json({ error: "Product name and barcode are required." }, { status: 400 });
    }
    if (price === null || !Number.isFinite(price) || price < 0) {
      return NextResponse.json({ error: "A valid product price is required." }, { status: 400 });
    }
    if (stockQuantity === null || !Number.isInteger(stockQuantity) || stockQuantity < 0) {
      return NextResponse.json({ error: "Stock must be a whole number of zero or greater." }, { status: 400 });
    }
    if (gstRate !== null && (!Number.isFinite(gstRate) || gstRate < 0 || gstRate > 100)) {
      return NextResponse.json({ error: "Enter a valid GST rate." }, { status: 400 });
    }

    const adminClient = createAdminClient();
    const { data: result, error } = await adminClient.rpc("admin_update_product_with_inventory", {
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
    });

    if (error) {
      console.error("Product update error:", error.message);
      const duplicateBarcode = error.message.toLowerCase().includes("duplicate") ||
        error.message.toLowerCase().includes("products_barcode_key");
      return NextResponse.json({ error: duplicateBarcode ? "This barcode already exists." : error.message }, { status: 400 });
    }

    return NextResponse.json({ message: "Product and inventory updated successfully.", result }, { status: 200 });
  } catch (error) {
    console.error("Update product API error:", error);
    return NextResponse.json({ error: "An unexpected error occurred." }, { status: 500 });
  }
}
