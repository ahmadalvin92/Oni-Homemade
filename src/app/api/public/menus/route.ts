import { NextResponse } from "next/server";
import { normalizeMenuRow } from "@/lib/menu-availability";
import { getSupabaseAdmin, isDatabaseReady } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isDatabaseReady()) {
    return NextResponse.json({ menus: [] });
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("menus")
      .select(
        "id, name, invoice_label, category, variant, price, description, image_url, sort_order"
      )
      .eq("is_active", true)
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true });

    if (error) {
      return NextResponse.json(
        { error: "Gagal memuat daftar menu." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      menus: (data ?? []).map((m) => normalizeMenuRow(m)),
    });
  } catch {
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memuat menu." },
      { status: 500 }
    );
  }
}
