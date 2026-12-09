import React from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth-server";
import { isLocalPreviewMode } from "@/lib/supabase";
import { AppShell } from "@/components/layout/AppShell";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/admin");
  }

  return (
    <AppShell user={user} isLocalPreview={isLocalPreviewMode()}>
      {children}
    </AppShell>
  );
}
