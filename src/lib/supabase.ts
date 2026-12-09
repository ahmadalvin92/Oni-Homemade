import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createLocalPreviewClient } from "./local-preview-db";

function isPlaceholderValue(value: string | undefined): boolean {
  if (!value) return true;
  const trimmed = value.trim();
  if (!trimmed) return true;
  return /your-project-ref|your-supabase-service-role|ganti-dengan|placeholder/i.test(
    trimmed
  );
}

export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (isPlaceholderValue(url) || isPlaceholderValue(key)) {
    return false;
  }

  return Boolean(url && /^https?:\/\//i.test(url) && key);
}

export function isLocalPreviewMode(): boolean {
  return !isSupabaseConfigured() && process.env.NODE_ENV !== "production";
}

export function isDatabaseReady(): boolean {
  return isSupabaseConfigured() || isLocalPreviewMode();
}

export function getSupabaseAdmin(): SupabaseClient {
  if (isSupabaseConfigured()) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL!.trim();
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY!.trim();
    return createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
  }

  if (isLocalPreviewMode()) {
    return createLocalPreviewClient() as unknown as SupabaseClient;
  }

  throw new Error(
    "Konfigurasi Supabase belum lengkap. Pastikan NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY sudah diisi."
  );
}
