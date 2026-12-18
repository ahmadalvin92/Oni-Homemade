import React from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth-server";
import { normalizeMenuRow } from "@/lib/menu-availability";
import { getSupabaseAdmin } from "@/lib/supabase";
import { MenusManager } from "@/components/menus/MenusManager";
import type { MenuItem } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AdminMenusPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/admin/menus");
  if (user.role === "STAFF") redirect("/admin");

  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from("menus")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });

  const menus = ((data ?? []) as MenuItem[]).map((m) => normalizeMenuRow(m));

  return <MenusManager initialMenus={menus} userRole={user.role} />;
}
