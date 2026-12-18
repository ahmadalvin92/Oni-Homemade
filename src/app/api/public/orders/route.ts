import { NextResponse, type NextRequest } from "next/server";
import { generateInvoiceNumber, getJakartaTodayIso } from "@/lib/format";
import { normalizeMenuRow } from "@/lib/menu-availability";
import { parseRecipients, serializeRecipients } from "@/lib/recipients";
import { getSupabaseAdmin, isDatabaseReady } from "@/lib/supabase";
import { extractDeliveryAreaFromAddress } from "@/lib/wa-parser";
import type { MenuItem, OrderRecipient } from "@/types/database";

export async function POST(request: NextRequest) {
  if (!isDatabaseReady()) {
    return NextResponse.json(
      { error: "Layanan pemesanan sedang belum siap. Hubungi WhatsApp kami." },
      { status: 500 }
    );
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json(
      { error: "Data pesanan tidak valid." },
      { status: 400 }
    );
  }

  const customerName =
    typeof body.customer_name === "string" ? body.customer_name.trim() : "";
  const customerPhone =
    typeof body.customer_phone === "string" ? body.customer_phone.trim() : "";
  const deliveryDate =
    typeof body.delivery_date === "string" ? body.delivery_date.trim() : "";
  const deliveryAddress =
    typeof body.delivery_address === "string"
      ? body.delivery_address.trim()
      : "";
  const deliveryAreaInput =
    typeof body.delivery_area === "string" ? body.delivery_area.trim() : "";

  let recipientName: string | null = null;
  let recipientPhone: string | null = null;
  if (Array.isArray(body.recipients)) {
    const serialized = serializeRecipients(body.recipients as OrderRecipient[]);
    recipientName = serialized.recipient_name;
    recipientPhone = serialized.recipient_phone;
  } else {
    recipientName =
      typeof body.recipient_name === "string" && body.recipient_name.trim()
        ? body.recipient_name.trim()
        : null;
    recipientPhone =
      typeof body.recipient_phone === "string" && body.recipient_phone.trim()
        ? body.recipient_phone.trim()
        : null;
  }
  const notes = typeof body.notes === "string" ? body.notes.trim() : "";

  if (!customerName) {
    return NextResponse.json(
      { error: "Nama lengkap pemesan wajib diisi." },
      { status: 400 }
    );
  }
  if (!customerPhone) {
    return NextResponse.json(
      { error: "Nomor WhatsApp pemesan wajib diisi." },
      { status: 400 }
    );
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(deliveryDate)) {
    return NextResponse.json(
      { error: "Tanggal pengiriman wajib dipilih." },
      { status: 400 }
    );
  }
  if (!deliveryAddress) {
    return NextResponse.json(
      { error: "Alamat pengiriman wajib diisi." },
      { status: 400 }
    );
  }

  const rawItems = Array.isArray(body.items) ? body.items : [];
  if (rawItems.length === 0) {
    return NextResponse.json(
      { error: "Pilih minimal 1 menu untuk memesan." },
      { status: 400 }
    );
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data: activeMenusData, error: menuErr } = await supabase
      .from("menus")
      .select("*")
      .eq("is_active", true);

    if (menuErr) {
      return NextResponse.json(
        { error: "Gagal memverifikasi daftar menu." },
        { status: 500 }
      );
    }

    const menuMap = new Map<number, MenuItem>();
    for (const m of (activeMenusData ?? []) as MenuItem[]) {
      menuMap.set(Number(m.id), normalizeMenuRow(m));
    }

    const normalizedItems: Array<{
      menu_id: number;
      description: string;
      quantity: number;
      unit_price: number;
      line_total: number;
      sort_order: number;
    }> = [];

    for (let i = 0; i < rawItems.length; i++) {
      const raw = rawItems[i] as Record<string, unknown>;
      const menuId = Number(raw?.menu_id);
      const qty = Math.round(Number(raw?.quantity ?? 0));

      const menu = menuMap.get(menuId);
      if (!menu) {
        return NextResponse.json(
          { error: "Salah satu menu yang dipilih sudah tidak tersedia." },
          { status: 400 }
        );
      }
      if (menu.is_sold_out) {
        return NextResponse.json(
          { error: `Maaf, menu "${menu.name}" sedang Sold Out.` },
          { status: 400 }
        );
      }
      if (!Number.isFinite(qty) || qty <= 0 || qty > 500) {
        return NextResponse.json(
          { error: `Jumlah untuk "${menu.name}" tidak valid.` },
          { status: 400 }
        );
      }

      const unitPrice = menu.price;
      normalizedItems.push({
        menu_id: menu.id,
        description: menu.invoice_label || menu.name,
        quantity: qty,
        unit_price: unitPrice,
        line_total: qty * unitPrice,
        sort_order: i + 1,
      });
    }

    const subtotal = normalizedItems.reduce(
      (sum, item) => sum + item.line_total,
      0
    );
    const orderDate = getJakartaTodayIso();
    const deliveryArea =
      deliveryAreaInput || extractDeliveryAreaFromAddress(deliveryAddress) || null;

    const prefix = `INV-ONI-${orderDate.replace(/-/g, "")}-`;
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

    let createdOrder: { id: number; invoice_number: string } | null = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      const invoiceNumber = generateInvoiceNumber(
        maxSeq + 1 + attempt,
        orderDate
      );

      const { data: inserted, error: insertError } = await supabase
        .from("orders")
        .insert({
          invoice_number: invoiceNumber,
          order_date: orderDate,
          delivery_date: deliveryDate,
          customer_name: customerName,
          customer_phone: customerPhone,
          recipient_name: recipientName,
          recipient_phone: recipientPhone,
          delivery_address: deliveryAddress,
          delivery_area: deliveryArea,
          subtotal,
          delivery_fee: 0,
          total_amount: subtotal,
          payment_status: "BELUM_BAYAR",
          delivery_status: "BELUM_DIKIRIM",
          notes: notes || "Order dari Halaman Menu Online",
          created_by: null,
        })
        .select("id, invoice_number")
        .single();

      if (!insertError && inserted) {
        createdOrder = inserted as { id: number; invoice_number: string };
        break;
      }

      if (!insertError?.message?.toLowerCase().includes("duplicate")) {
        break;
      }
    }

    if (!createdOrder) {
      return NextResponse.json(
        { error: "Gagal menyimpan pesanan. Silakan coba lagi." },
        { status: 500 }
      );
    }

    const { error: itemsError } = await supabase.from("order_items").insert(
      normalizedItems.map((item) => ({
        ...item,
        order_id: createdOrder.id,
      }))
    );

    if (itemsError) {
      await supabase.from("orders").delete().eq("id", createdOrder.id);
      return NextResponse.json(
        { error: "Gagal menyimpan rincian menu pesanan." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        order: {
          id: createdOrder.id,
          invoice_number: createdOrder.invoice_number,
          order_date: orderDate,
          delivery_date: deliveryDate,
          customer_name: customerName,
          customer_phone: customerPhone,
          recipient_name: recipientName,
          recipient_phone: recipientPhone,
          delivery_address: deliveryAddress,
          delivery_area: deliveryArea,
          subtotal,
          total_amount: subtotal,
          recipients: parseRecipients(recipientName, recipientPhone),
          order_items: normalizedItems,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/public/orders error:", err);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat mengirim pesanan." },
      { status: 500 }
    );
  }
}
