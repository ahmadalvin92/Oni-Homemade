import { NextResponse, type NextRequest } from "next/server";
import { requireUser } from "@/lib/auth-server";
import {
  encodeMenuDescription,
  normalizeMenuRow,
} from "@/lib/menu-availability";
import { getSupabaseAdmin } from "@/lib/supabase";

export async function GET(request: NextRequest) {
  const auth = await requireUser();
  if (auth.errorResponse) return auth.errorResponse;

  const activeOnly =
    new URL(request.url).searchParams.get("activeOnly") === "true";

  const supabase = getSupabaseAdmin();
  let query = supabase
    .from("menus")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });

  if (activeOnly) {
    query = query.eq("is_active", true);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json(
      { error: `Gagal memuat Master Menu: ${error.message}` },
      { status: 500 }
    );
  }

  return NextResponse.json({
    menus: (data ?? []).map((m) => normalizeMenuRow(m)),
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireUser(["SUPER_ADMIN", "ADMIN"]);
  if (auth.errorResponse) return auth.errorResponse;

  const body = await request.json().catch(() => null);
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const invoiceLabel =
    typeof body?.invoice_label === "string" && body.invoice_label.trim()
      ? body.invoice_label.trim()
      : name;
  const category =
    typeof body?.category === "string" && body.category.trim()
      ? body.category.trim()
      : "Menu Utama";
  const variant = typeof body?.variant === "string" ? body.variant.trim() : "";
  const description =
    typeof body?.description === "string" ? body.description.trim() : "";
  const imageUrl =
    typeof body?.image_url === "string" ? body.image_url.trim() : "";
  const price = Math.round(Number(body?.price ?? -1));
  const sortOrder = Math.round(Number(body?.sort_order ?? 100));
  const isActive = body?.is_active !== false;
  const isSoldOut = body?.is_sold_out === true;

  if (!name) {
    return NextResponse.json(
      { error: "Nama menu wajib diisi." },
      { status: 400 }
    );
  }
  if (imageUrl.length > 500_000) {
    return NextResponse.json(
      { error: "Ukuran gambar terlalu besar (maksimal 500KB)." },
      { status: 400 }
    );
  }
  if (!Number.isFinite(price) || price < 0) {
    return NextResponse.json(
      { error: "Harga menu harus berupa angka >= 0." },
      { status: 400 }
    );
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("menus")
    .insert({
      name,
      invoice_label: invoiceLabel,
      category,
      variant,
      price,
      description: encodeMenuDescription(description, isSoldOut),
      image_url: imageUrl,
      is_active: isActive,
      sort_order: Number.isFinite(sortOrder) ? sortOrder : 100,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json(
      { error: `Gagal menambah menu: ${error.message}` },
      { status: 500 }
    );
  }

  return NextResponse.json(
    { menu: normalizeMenuRow(data) },
    { status: 201 }
  );
}
