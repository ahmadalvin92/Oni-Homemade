import React from "react";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth-server";
import { normalizeMenuRow } from "@/lib/menu-availability";
import { getSupabaseAdmin } from "@/lib/supabase";
import { OrderForm } from "@/components/orders/OrderForm";
import type { MenuItem, OrderWithItems } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AdminEditOrderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/admin");
  if (user.role === "STAFF") redirect("/admin");

  const { id } = await params;
  const orderId = Number(id);
  if (!Number.isInteger(orderId) || orderId <= 0) notFound();

  const supabase = getSupabaseAdmin();
  const [{ data: orderData }, { data: menusData }] = await Promise.all([
    supabase
      .from("orders")
      .select("*, order_items(*)")
      .eq("id", orderId)
      .single(),
    supabase
      .from("menus")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true }),
  ]);

  if (!orderData) notFound();

  const order = orderData as OrderWithItems;
  order.subtotal = Number(order.subtotal) || 0;
  order.delivery_fee = Number(order.delivery_fee) || 0;
  order.total_amount = Number(order.total_amount) || 0;
  order.order_items = [...(order.order_items ?? [])]
    .map((item) => ({
      ...item,
      quantity: Number(item.quantity) || 1,
      unit_price: Number(item.unit_price) || 0,
      line_total: Number(item.line_total) || 0,
    }))
    .sort((a, b) => a.sort_order - b.sort_order || a.id - b.id);

  const menus = ((menusData ?? []) as MenuItem[]).map((m) =>
    normalizeMenuRow(m)
  );

  return <OrderForm menus={menus} initialOrder={order} />;
}
