import { NextResponse, type NextRequest } from "next/server";
import { requireUser } from "@/lib/auth-server";
import { getSupabaseAdmin } from "@/lib/supabase";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, context: RouteContext) {
  const auth = await requireUser(["SUPER_ADMIN", "ADMIN"]);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const menuId = Number(id);
  if (!Number.isInteger(menuId) || menuId <= 0) {
    return NextResponse.json({ error: "ID menu tidak valid." }, { status: 400 });
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Payload tidak valid." }, { status: 400 });
  }

  const updates: Record<string, unknown> = {};
  if (typeof body.name === "string") {
    const trimmed = body.name.trim();
    if (!trimmed) {
      return NextResponse.json(
        { error: "Nama menu tidak boleh kosong." },
        { status: 400 }
      );
    }
    updates.name = trimmed;
  }
  if (typeof body.invoice_label === "string") {
    const trimmed = body.invoice_label.trim();
    if (!trimmed) {
      return NextResponse.json(
        { error: "Label di Invoice tidak boleh kosong." },
        { status: 400 }
      );
    }
    updates.invoice_label = trimmed;
  }
  if (typeof body.category === "string") {
    updates.category = body.category.trim() || "Menu Utama";
  }
  if (typeof body.variant === "string") {
    updates.variant = body.variant.trim();
  }
  if (typeof body.description === "string") {
    updates.description = body.description.trim();
  }
  if (typeof body.image_url === "string") {
    const img = body.image_url.trim();
    if (img.length > 500_000) {
      return NextResponse.json(
        { error: "Ukuran gambar terlalu besar (maksimal 500KB)." },
        { status: 400 }
      );
    }
    updates.image_url = img;
  }
  if (body.price !== undefined) {
    const price = Math.round(Number(body.price));
    if (!Number.isFinite(price) || price < 0) {
      return NextResponse.json(
        { error: "Harga menu tidak valid." },
        { status: 400 }
      );
    }
    updates.price = price;
  }
  if (body.sort_order !== undefined) {
    const sortOrder = Math.round(Number(body.sort_order));
    if (Number.isFinite(sortOrder)) updates.sort_order = sortOrder;
  }
  if (typeof body.is_active === "boolean") {
    updates.is_active = body.is_active;
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json(
      { error: "Tidak ada data yang diubah." },
      { status: 400 }
    );
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("menus")
    .update(updates)
    .eq("id", menuId)
    .select("*")
    .single();

  if (error || !data) {
    return NextResponse.json(
      { error: "Gagal memperbarui menu." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    menu: { ...data, price: Number(data.price) || 0 },
  });
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  const auth = await requireUser(["SUPER_ADMIN"]);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const menuId = Number(id);
  if (!Number.isInteger(menuId) || menuId <= 0) {
    return NextResponse.json({ error: "ID menu tidak valid." }, { status: 400 });
  }

  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from("menus").delete().eq("id", menuId);
  if (error) {
    return NextResponse.json(
      { error: `Gagal menghapus menu: ${error.message}` },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}
