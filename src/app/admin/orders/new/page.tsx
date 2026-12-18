import React from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth-server";
import { normalizeMenuRow } from "@/lib/menu-availability";
import { getSupabaseAdmin } from "@/lib/supabase";
import { OrderForm } from "@/components/orders/OrderForm";
import type { MenuItem } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AdminNewOrderPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/admin/orders/new");
  if (user.role === "STAFF") redirect("/admin");

  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from("menus")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });

  const menus = ((data ?? []) as MenuItem[]).map((m) => normalizeMenuRow(m));

  return <OrderForm menus={menus} />;
}
