import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth-server";
import { getSupabaseAdmin } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireUser();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("orders")
      .select(
        "id, invoice_number, customer_name, delivery_date, total_amount, payment_status, delivery_status, created_at"
      )
      .order("id", { ascending: false })
      .limit(15);

    if (error) {
      return NextResponse.json(
        { error: "Gagal memeriksa notifikasi pesanan." },
        { status: 500 }
      );
    }

    const isStaff = auth.user.role === "STAFF";
    const orders = (data ?? []).map((row) => ({
      id: Number(row.id),
      invoice_number: String(row.invoice_number),
      customer_name: String(row.customer_name),
      delivery_date: String(row.delivery_date),
      delivery_status: String(row.delivery_status),
      created_at: String(row.created_at),
      ...(isStaff
        ? {}
        : {
            total_amount: Number(row.total_amount) || 0,
            payment_status: String(row.payment_status),
          }),
    }));

    const latestId = orders.length > 0 ? orders[0].id : 0;

    return NextResponse.json({ latestId, orders });
  } catch (err) {
    console.error("GET /api/orders/notifications error:", err);
    return NextResponse.json(
      { error: "Gagal memeriksa notifikasi pesanan." },
      { status: 500 }
    );
  }
}
