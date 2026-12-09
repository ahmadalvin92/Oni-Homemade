import React from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth-server";
import { OrdersDashboard } from "@/components/orders/OrdersDashboard";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/admin");
  }

  return <OrdersDashboard user={user} />;
}
