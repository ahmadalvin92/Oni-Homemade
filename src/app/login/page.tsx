import React, { Suspense } from "react";
import { LoginForm } from "@/components/auth/LoginForm";
import { isLocalPreviewMode } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  const localPreview = isLocalPreviewMode();

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#FAF8F5] px-4 py-10">
      {/* Warm subtle culinary decorative background */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(123,30,38,0.08),transparent_48%),radial-gradient(circle_at_bottom_left,rgba(47,82,41,0.07),transparent_48%)]" />
      <div className="relative z-10 w-full max-w-md">
        <Suspense
          fallback={
            <div className="h-96 w-full animate-pulse rounded-2xl border border-[#E5DED4] bg-white" />
          }
        >
          <LoginForm isLocalPreview={localPreview} />
        </Suspense>
      </div>
    </div>
  );
}
