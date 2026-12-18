import React from "react";
import { normalizeMenuRow } from "@/lib/menu-availability";
import { getSupabaseAdmin, isDatabaseReady } from "@/lib/supabase";
import { CustomerStorefront } from "@/components/storefront/CustomerStorefront";
import type { MenuItem } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let menus: MenuItem[] = [];

  if (isDatabaseReady()) {
    try {
      const supabase = getSupabaseAdmin();
      const { data } = await supabase
        .from("menus")
        .select("*")
        .eq("is_active", true)
        .order("sort_order", { ascending: true })
        .order("name", { ascending: true });

      menus = ((data ?? []) as MenuItem[]).map((m) => normalizeMenuRow(m));
    } catch {
      menus = [];
    }
  }

  return <CustomerStorefront menus={menus} />;
}
