export type UserRole = "SUPER_ADMIN" | "ADMIN" | "STAFF";

export type PaymentStatus = "BELUM_BAYAR" | "DP_50" | "LUNAS";

export type DeliveryStatus = "BELUM_DIKIRIM" | "SUDAH_DIKIRIM";

export type { OrderRecipient } from "../lib/recipients.ts";

export interface SafeUser {
  id: number;
  username: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
  created_at: string;
}

export interface MenuItem {
  id: number;
  name: string;
  invoice_label: string;
  category: string;
  variant: string;
  price: number;
  description: string;
  image_url?: string;
  is_active: boolean;
  is_sold_out?: boolean;
  sort_order: number;
  created_at: string;
  updated_at?: string;
}

export interface OrderItem {
  id: number;
  order_id: number;
  menu_id: number | null;
  description: string;
  quantity: number;
  unit_price: number;
  line_total: number;
  sort_order: number;
}

export interface OrderWithItems {
  id: number;
  invoice_number: string;
  order_date: string;
  delivery_date: string;
  customer_name: string;
  customer_phone: string;
  recipient_name: string | null;
  recipient_phone: string | null;
  delivery_address: string;
  delivery_area: string | null;
  subtotal: number;
  delivery_fee: number;
  total_amount: number;
  payment_status: PaymentStatus;
  delivery_status: DeliveryStatus;
  notes: string;
  created_by: number | null;
  created_at: string;
  updated_at: string;
  order_items: OrderItem[];
}

export interface StaffOrderItem {
  id: number;
  order_id: number;
  menu_id: number | null;
  description: string;
  quantity: number;
  sort_order: number;
}

export interface StaffOrderWithItems {
  id: number;
  invoice_number: string;
  order_date: string;
  delivery_date: string;
  customer_name: string;
  customer_phone: string;
  recipient_name: string | null;
  recipient_phone: string | null;
  delivery_address: string;
  delivery_area: string | null;
  delivery_status: DeliveryStatus;
  notes: string;
  created_at: string;
  updated_at: string;
  order_items: StaffOrderItem[];
}

export interface OrderFilters {
  q?: string;
  paymentStatus?: PaymentStatus | "ALL";
  deliveryStatus?: DeliveryStatus | "ALL";
  dateFrom?: string;
  dateTo?: string;
}

export interface DashboardSummary {
  activeOrders: number;
  upcomingDeliveries: number;
  todayCount: number;
  tomorrowCount: number;
  unpaidCount: number;
  undeliveredCount: number;
  totalRevenue: number | null;
  paidRevenue: number | null;
}

export interface SessionPayload {
  sub: string;
  username: string;
  role: UserRole;
  fullName: string;
}
