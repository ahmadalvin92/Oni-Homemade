import type { NextRequest } from "next/server";
import { addDaysIso, getJakartaTodayIso } from "@/lib/format";
import { serializeRecipients } from "@/lib/recipients";
import { getSupabaseAdmin } from "@/lib/supabase";
import type {
  DashboardSummary,
  DeliveryStatus,
  OrderRecipient,
  OrderWithItems,
  PaymentStatus,
  StaffOrderWithItems,
  UserRole,
} from "@/types/database";

const VALID_PAYMENT = new Set<PaymentStatus>(["BELUM_BAYAR", "DP_50", "LUNAS"]);
const VALID_DELIVERY = new Set<DeliveryStatus>([
  "BELUM_DIKIRIM",
  "SUDAH_DIKIRIM",
]);

export function parseOrderQueryParams(searchParams: URLSearchParams) {
  const q = searchParams.get("q")?.trim().toLowerCase() ?? "";
  const paymentRaw = searchParams.get("paymentStatus")?.trim() ?? "ALL";
  const deliveryRaw = searchParams.get("deliveryStatus")?.trim() ?? "ALL";
  const dateFrom = searchParams.get("dateFrom")?.trim() ?? "";
  const dateTo = searchParams.get("dateTo")?.trim() ?? "";
  const sort = searchParams.get("sort")?.trim() ?? "delivery_asc";

  const paymentStatus = VALID_PAYMENT.has(paymentRaw as PaymentStatus)
    ? (paymentRaw as PaymentStatus)
    : "ALL";
  const deliveryStatus = VALID_DELIVERY.has(deliveryRaw as DeliveryStatus)
    ? (deliveryRaw as DeliveryStatus)
    : "ALL";

  return { q, paymentStatus, deliveryStatus, dateFrom, dateTo, sort };
}

export async function fetchFilteredOrders(
  searchParams: URLSearchParams,
  userRole: UserRole
): Promise<{
  orders: OrderWithItems[] | StaffOrderWithItems[];
  summary: DashboardSummary;
}> {
  const { q, paymentStatus, deliveryStatus, dateFrom, dateTo, sort } =
    parseOrderQueryParams(searchParams);

  const supabase = getSupabaseAdmin();
  let query = supabase
    .from("orders")
    .select("*, order_items(*)")
    .order("delivery_date", { ascending: sort !== "newest" })
    .order("created_at", { ascending: false });

  if (userRole !== "STAFF" && paymentStatus !== "ALL") {
    query = query.eq("payment_status", paymentStatus);
  }
  if (deliveryStatus !== "ALL") {
    query = query.eq("delivery_status", deliveryStatus);
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateFrom)) {
    query = query.gte("delivery_date", dateFrom);
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateTo)) {
    query = query.lte("delivery_date", dateTo);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(error.message);
  }

  const rawOrders = ((data ?? []) as OrderWithItems[]).map((order) => ({
    ...order,
    subtotal: Number(order.subtotal) || 0,
    delivery_fee: Number(order.delivery_fee) || 0,
    total_amount: Number(order.total_amount) || 0,
    order_items: [...(order.order_items ?? [])]
      .map((item) => ({
        ...item,
        quantity: Number(item.quantity) || 1,
        unit_price: Number(item.unit_price) || 0,
        line_total: Number(item.line_total) || 0,
      }))
      .sort((a, b) => a.sort_order - b.sort_order || a.id - b.id),
  }));

  const filtered = q
    ? rawOrders.filter((order) => {
        const itemsText = order.order_items
          .map((i) => i.description)
          .join(" ")
          .toLowerCase();
        return (
          order.invoice_number.toLowerCase().includes(q) ||
          order.customer_name.toLowerCase().includes(q) ||
          order.customer_phone.toLowerCase().includes(q) ||
          (order.recipient_name ?? "").toLowerCase().includes(q) ||
          (order.recipient_phone ?? "").toLowerCase().includes(q) ||
          order.delivery_address.toLowerCase().includes(q) ||
          (order.delivery_area ?? "").toLowerCase().includes(q) ||
          itemsText.includes(q)
        );
      })
    : rawOrders;

  // Compute summary metrics across all orders in DB (so dashboard cards remain informative even when filtered)
  const { data: allStatsRows } = await supabase
    .from("orders")
    .select("delivery_date, payment_status, delivery_status, total_amount");

  const statsRows = (allStatsRows ?? []) as Array<{
    delivery_date: string;
    payment_status: PaymentStatus;
    delivery_status: DeliveryStatus;
    total_amount: number;
  }>;

  const todayIso = getJakartaTodayIso();
  const tomorrowIso = addDaysIso(todayIso, 1);

  let activeOrders = 0;
  let todayCount = 0;
  let tomorrowCount = 0;
  let unpaidCount = 0;
  let undeliveredCount = 0;
  let totalRevenue = 0;
  let paidRevenue = 0;

  for (const row of statsRows) {
    const dDate = (row.delivery_date ?? "").slice(0, 10);
    const amount = Number(row.total_amount) || 0;

    if (row.delivery_status === "BELUM_DIKIRIM") {
      undeliveredCount += 1;
      if (dDate === todayIso) todayCount += 1;
      if (dDate === tomorrowIso) tomorrowCount += 1;
    }

    if (row.payment_status !== "LUNAS") {
      unpaidCount += 1;
    }

    if (
      row.delivery_status === "BELUM_DIKIRIM" ||
      row.payment_status !== "LUNAS"
    ) {
      activeOrders += 1;
    }

    totalRevenue += amount;
    if (row.payment_status === "LUNAS") {
      paidRevenue += amount;
    } else if (row.payment_status === "DP_50") {
      paidRevenue += Math.round(amount * 0.5);
    }
  }

  const summary: DashboardSummary = {
    activeOrders,
    upcomingDeliveries: todayCount + tomorrowCount,
    todayCount,
    tomorrowCount,
    unpaidCount,
    undeliveredCount,
    totalRevenue: userRole === "STAFF" ? null : totalRevenue,
    paidRevenue: userRole === "STAFF" ? null : paidRevenue,
  };

  if (userRole === "STAFF") {
    const sanitized: StaffOrderWithItems[] = filtered.map((order) => ({
      id: order.id,
      invoice_number: order.invoice_number,
      order_date: order.order_date,
      delivery_date: order.delivery_date,
      customer_name: order.customer_name,
      customer_phone: order.customer_phone,
      recipient_name: order.recipient_name,
      recipient_phone: order.recipient_phone,
      delivery_address: order.delivery_address,
      delivery_area: order.delivery_area,
      delivery_status: order.delivery_status,
      notes: order.notes,
      created_at: order.created_at,
      updated_at: order.updated_at,
      order_items: order.order_items.map((item) => ({
        id: item.id,
        order_id: item.order_id,
        menu_id: item.menu_id,
        description: item.description,
        quantity: item.quantity,
        sort_order: item.sort_order,
      })),
    }));
    return { orders: sanitized, summary };
  }

  return { orders: filtered, summary };
}

export function stripOrderForStaff(order: OrderWithItems): StaffOrderWithItems {
  return {
    id: order.id,
    invoice_number: order.invoice_number,
    order_date: order.order_date,
    delivery_date: order.delivery_date,
    customer_name: order.customer_name,
    customer_phone: order.customer_phone,
    recipient_name: order.recipient_name,
    recipient_phone: order.recipient_phone,
    delivery_address: order.delivery_address,
    delivery_area: order.delivery_area,
    delivery_status: order.delivery_status,
    notes: order.notes,
    created_at: order.created_at,
    updated_at: order.updated_at,
    order_items: (order.order_items ?? [])
      .map((item) => ({
        id: item.id,
        order_id: item.order_id,
        menu_id: item.menu_id,
        description: item.description,
        quantity: item.quantity,
        sort_order: item.sort_order,
      }))
      .sort((a, b) => a.sort_order - b.sort_order || a.id - b.id),
  };
}

export interface ValidatedOrderInput {
  order_date: string;
  delivery_date: string;
  customer_name: string;
  customer_phone: string;
  recipient_name: string | null;
  recipient_phone: string | null;
  delivery_address: string;
  delivery_area: string | null;
  delivery_fee: number;
  payment_status: PaymentStatus;
  delivery_status: DeliveryStatus;
  notes: string;
  items: Array<{
    menu_id: number | null;
    description: string;
    quantity: number;
    unit_price: number;
    line_total: number;
    sort_order: number;
  }>;
  subtotal: number;
  total_amount: number;
}

export function validateOrderPayload(
  body: Record<string, unknown> | null
): { data?: ValidatedOrderInput; error?: string } {
  if (!body || typeof body !== "object") {
    return { error: "Payload pesanan tidak valid." };
  }

  const orderDate =
    typeof body.order_date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.order_date)
      ? body.order_date
      : getJakartaTodayIso();

  const deliveryDate =
    typeof body.delivery_date === "string" ? body.delivery_date.trim() : "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(deliveryDate)) {
    return { error: "Tanggal pengiriman wajib diisi dengan format yang benar." };
  }

  const customerName =
    typeof body.customer_name === "string" ? body.customer_name.trim() : "";
  if (!customerName) {
    return { error: "Nama pemesan wajib diisi." };
  }

  const customerPhone =
    typeof body.customer_phone === "string" ? body.customer_phone.trim() : "";
  if (!customerPhone) {
    return { error: "Nomor telepon pemesan wajib diisi." };
  }

  const deliveryAddress =
    typeof body.delivery_address === "string" ? body.delivery_address.trim() : "";
  if (!deliveryAddress) {
    return { error: "Alamat pengiriman wajib diisi." };
  }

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

  const deliveryArea =
    typeof body.delivery_area === "string" && body.delivery_area.trim()
      ? body.delivery_area.trim()
      : null;

  const deliveryFeeRaw = Number(body.delivery_fee ?? 0);
  if (!Number.isFinite(deliveryFeeRaw) || deliveryFeeRaw < 0) {
    return { error: "Ongkos kirim harus berupa angka >= 0." };
  }
  const deliveryFee = Math.round(deliveryFeeRaw);

  const paymentStatus = VALID_PAYMENT.has(body.payment_status as PaymentStatus)
    ? (body.payment_status as PaymentStatus)
    : "BELUM_BAYAR";

  const deliveryStatus = VALID_DELIVERY.has(body.delivery_status as DeliveryStatus)
    ? (body.delivery_status as DeliveryStatus)
    : "BELUM_DIKIRIM";

  const notes = typeof body.notes === "string" ? body.notes.trim() : "";

  const rawItems = Array.isArray(body.items) ? body.items : [];
  if (rawItems.length === 0) {
    return { error: "Minimal 1 item pesanan harus ditambahkan." };
  }

  const items: ValidatedOrderInput["items"] = [];
  for (let i = 0; i < rawItems.length; i++) {
    const raw = rawItems[i] as Record<string, unknown>;
    const description =
      typeof raw?.description === "string" ? raw.description.trim() : "";
    const quantity = Math.round(Number(raw?.quantity ?? 0));
    const unitPrice = Math.round(Number(raw?.unit_price ?? 0));
    const menuIdNum =
      raw?.menu_id !== null && raw?.menu_id !== undefined && raw?.menu_id !== ""
        ? Number(raw.menu_id)
        : null;

    if (!description) {
      return { error: `Deskripsi item ke-${i + 1} wajib diisi.` };
    }
    if (!Number.isFinite(quantity) || quantity <= 0) {
      return { error: `Quantity item ke-${i + 1} harus lebih dari 0.` };
    }
    if (!Number.isFinite(unitPrice) || unitPrice < 0) {
      return { error: `Harga satuan item ke-${i + 1} tidak boleh negatif.` };
    }

    items.push({
      menu_id:
        menuIdNum && Number.isInteger(menuIdNum) && menuIdNum > 0
          ? menuIdNum
          : null,
      description,
      quantity,
      unit_price: unitPrice,
      line_total: quantity * unitPrice,
      sort_order: i + 1,
    });
  }

  const subtotal = items.reduce((acc, item) => acc + item.line_total, 0);
  const totalAmount = subtotal + deliveryFee;

  return {
    data: {
      order_date: orderDate,
      delivery_date: deliveryDate,
      customer_name: customerName,
      customer_phone: customerPhone,
      recipient_name: recipientName,
      recipient_phone: recipientPhone,
      delivery_address: deliveryAddress,
      delivery_area: deliveryArea,
      delivery_fee: deliveryFee,
      payment_status: paymentStatus,
      delivery_status: deliveryStatus,
      notes,
      items,
      subtotal,
      total_amount: totalAmount,
    },
  };
}

export function getRequestSearchParams(request: NextRequest): URLSearchParams {
  return new URL(request.url).searchParams;
}
