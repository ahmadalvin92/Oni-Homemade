import { NextResponse, type NextRequest } from "next/server";
import { requireUser } from "@/lib/auth-server";
import { stripOrderForStaff, validateOrderPayload } from "@/lib/orders-server";
import { getSupabaseAdmin } from "@/lib/supabase";
import type { OrderWithItems } from "@/types/database";

type RouteContext = { params: Promise<{ id: string }> };

function parseOrderId(raw: string): number | null {
  const num = Number(raw);
  return Number.isInteger(num) && num > 0 ? num : null;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  const auth = await requireUser();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const orderId = parseOrderId(id);
  if (!orderId) {
    return NextResponse.json({ error: "ID pesanan tidak valid." }, { status: 400 });
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("orders")
    .select("*, order_items(*)")
    .eq("id", orderId)
    .single();

  if (error || !data) {
    return NextResponse.json(
      { error: "Pesanan tidak ditemukan." },
      { status: 404 }
    );
  }

  const typedOrder = data as OrderWithItems;
  if (auth.user.role === "STAFF") {
    return NextResponse.json({ order: stripOrderForStaff(typedOrder) });
  }

  typedOrder.order_items = [...(typedOrder.order_items ?? [])].sort(
    (a, b) => a.sort_order - b.sort_order || a.id - b.id
  );
  return NextResponse.json({ order: typedOrder });
}

export async function PUT(request: NextRequest, context: RouteContext) {
  const auth = await requireUser(["SUPER_ADMIN", "ADMIN"]);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const orderId = parseOrderId(id);
  if (!orderId) {
    return NextResponse.json({ error: "ID pesanan tidak valid." }, { status: 400 });
  }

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

  const { data: existing, error: fetchError } = await supabase
    .from("orders")
    .select("id")
    .eq("id", orderId)
    .single();

  if (fetchError || !existing) {
    return NextResponse.json(
      { error: "Pesanan tidak ditemukan." },
      { status: 404 }
    );
  }

  const { error: updateError } = await supabase
    .from("orders")
    .update({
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
    })
    .eq("id", orderId);

  if (updateError) {
    return NextResponse.json(
      { error: `Gagal memperbarui pesanan: ${updateError.message}` },
      { status: 500 }
    );
  }

  // Replace order_items cleanly
  const { error: deleteItemsError } = await supabase
    .from("order_items")
    .delete()
    .eq("order_id", orderId);

  if (deleteItemsError) {
    return NextResponse.json(
      { error: `Gagal memperbarui item pesanan: ${deleteItemsError.message}` },
      { status: 500 }
    );
  }

  const { error: insertItemsError } = await supabase.from("order_items").insert(
    input.items.map((item) => ({
      ...item,
      order_id: orderId,
    }))
  );

  if (insertItemsError) {
    return NextResponse.json(
      { error: `Gagal menyimpan item baru: ${insertItemsError.message}` },
      { status: 500 }
    );
  }

  const { data: fullOrder } = await supabase
    .from("orders")
    .select("*, order_items(*)")
    .eq("id", orderId)
    .single();

  return NextResponse.json({ order: fullOrder });
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  const auth = await requireUser(["SUPER_ADMIN"]);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const orderId = parseOrderId(id);
  if (!orderId) {
    return NextResponse.json({ error: "ID pesanan tidak valid." }, { status: 400 });
  }

  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from("orders").delete().eq("id", orderId);

  if (error) {
    return NextResponse.json(
      { error: `Gagal menghapus pesanan: ${error.message}` },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}
