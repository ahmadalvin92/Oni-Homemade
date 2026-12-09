import { NextResponse, type NextRequest } from "next/server";
import { requireUser } from "@/lib/auth-server";
import { getSupabaseAdmin } from "@/lib/supabase";
import type { DeliveryStatus, PaymentStatus } from "@/types/database";

type RouteContext = { params: Promise<{ id: string }> };

const VALID_PAYMENT = new Set<PaymentStatus>(["BELUM_BAYAR", "DP_50", "LUNAS"]);
const VALID_DELIVERY = new Set<DeliveryStatus>([
  "BELUM_DIKIRIM",
  "SUDAH_DIKIRIM",
]);

export async function PATCH(request: NextRequest, context: RouteContext) {
  const auth = await requireUser();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const orderId = Number(id);
  if (!Number.isInteger(orderId) || orderId <= 0) {
    return NextResponse.json({ error: "ID pesanan tidak valid." }, { status: 400 });
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Payload tidak valid." }, { status: 400 });
  }

  const updates: {
    payment_status?: PaymentStatus;
    delivery_status?: DeliveryStatus;
  } = {};

  if (body.payment_status !== undefined) {
    if (auth.user.role === "STAFF") {
      return NextResponse.json(
        { error: "Role Dapur / Kurir tidak dapat mengubah status pembayaran." },
        { status: 403 }
      );
    }
    if (!VALID_PAYMENT.has(body.payment_status)) {
      return NextResponse.json(
        { error: "Status pembayaran tidak valid." },
        { status: 400 }
      );
    }
    updates.payment_status = body.payment_status;
  }

  if (body.delivery_status !== undefined) {
    if (!VALID_DELIVERY.has(body.delivery_status)) {
      return NextResponse.json(
        { error: "Status pengiriman tidak valid." },
        { status: 400 }
      );
    }
    updates.delivery_status = body.delivery_status;
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json(
      { error: "Tidak ada perubahan status yang dikirim." },
      { status: 400 }
    );
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("orders")
    .update(updates)
    .eq("id", orderId)
    .select("id, payment_status, delivery_status, updated_at")
    .single();

  if (error || !data) {
    return NextResponse.json(
      { error: "Gagal memperbarui status pesanan." },
      { status: 500 }
    );
  }

  return NextResponse.json({ order: data });
}
