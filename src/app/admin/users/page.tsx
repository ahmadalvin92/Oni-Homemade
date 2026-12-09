import React from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth-server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { UsersManager } from "@/components/users/UsersManager";
import type { SafeUser } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/admin/users");
  if (user.role !== "SUPER_ADMIN") redirect("/admin");

  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from("users")
    .select("id, username, full_name, role, is_active, created_at")
    .order("created_at", { ascending: true });

  return (
    <UsersManager
      initialUsers={(data ?? []) as SafeUser[]}
      currentUserId={user.id}
    />
  );
}
