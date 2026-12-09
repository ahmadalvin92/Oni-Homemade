import { NextResponse, type NextRequest } from "next/server";
import { requireUser } from "@/lib/auth-server";
import { generateInvoiceNumber } from "@/lib/format";
import {
  fetchFilteredOrders,
  getRequestSearchParams,
  validateOrderPayload,
} from "@/lib/orders-server";
import { getSupabaseAdmin } from "@/lib/supabase";

export async function GET(request: NextRequest) {
  const auth = await requireUser();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const result = await fetchFilteredOrders(
      getRequestSearchParams(request),
      auth.user.role
    );
    return NextResponse.json(result);
  } catch (err) {
    console.error("GET /api/orders error:", err);
    return NextResponse.json(
      { error: "Gagal memuat database pesanan." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireUser(["SUPER_ADMIN", "ADMIN"]);
  if (auth.errorResponse) return auth.errorResponse;

  const body = await request.json().catch(() => null);
  const validation = validateOrderPayload(body);
  if (!validation.data) {
    return NextResponse.json(
      { error: validation.error ?? "Data pesanan tidak valid." },
      { status: 400 }
    );
  }

  const input = validation.data;
  const supabase = getSupabaseAdmin();

  try {
    const prefix = `INV-ONI-${input.order_date.replace(/-/g, "")}-`;
    const { data: existingInvoices } = await supabase
      .from("orders")
      .select("invoice_number")
      .like("invoice_number", `${prefix}%`);

    let maxSeq = 0;
    for (const row of existingInvoices ?? []) {
      const inv = String(row.invoice_number ?? "");
      const tail = Number(inv.split("-").pop() ?? 0);
      if (Number.isFinite(tail) && tail > maxSeq) maxSeq = tail;
    }

    let createdOrder: { id: number } | null = null;
    let lastError: string | null = null;

    for (let attempt = 0; attempt < 5; attempt++) {
      const invoiceNumber = generateInvoiceNumber(
        maxSeq + 1 + attempt,
        input.order_date
      );

      const { data: inserted, error: insertError } = await supabase
        .from("orders")
        .insert({
          invoice_number: invoiceNumber,
          order_date: input.order_date,
          delivery_date: input.delivery_date,
          customer_name: input.customer_name,
          customer_phone: input.customer_phone,
          recipient_name: input.recipient_name,
          recipient_phone: input.recipient_phone,
          delivery_address: input.delivery_address,
          delivery_area: input.delivery_area,
          subtotal: input.subtotal,
          delivery_fee: input.delivery_fee,
          total_amount: input.total_amount,
          payment_status: input.payment_status,
          delivery_status: input.delivery_status,
          notes: input.notes,
          created_by: auth.user.id,
        })
        .select("id")
        .single();

      if (!insertError && inserted) {
        createdOrder = inserted;
        break;
      }

      lastError = insertError?.message ?? "Gagal menyimpan pesanan.";
      if (!lastError.toLowerCase().includes("duplicate")) {
        break;
      }
    }

    if (!createdOrder) {
      return NextResponse.json(
        { error: lastError ?? "Gagal membuat nomor invoice unik." },
        { status: 500 }
      );
    }

    const itemsPayload = input.items.map((item) => ({
      ...item,
      order_id: createdOrder.id,
    }));

    const { error: itemsError } = await supabase
      .from("order_items")
      .insert(itemsPayload);

    if (itemsError) {
      await supabase.from("orders").delete().eq("id", createdOrder.id);
      return NextResponse.json(
        { error: `Gagal menyimpan item pesanan: ${itemsError.message}` },
        { status: 500 }
      );
    }

    const { data: fullOrder } = await supabase
      .from("orders")
      .select("*, order_items(*)")
      .eq("id", createdOrder.id)
      .single();

    return NextResponse.json({ order: fullOrder }, { status: 201 });
  } catch (err) {
    console.error("POST /api/orders error:", err);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat menyimpan pesanan." },
      { status: 500 }
    );
  }
}
