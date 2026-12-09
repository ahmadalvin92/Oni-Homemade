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

function resolveSupabaseUrl(): string | undefined {
  const candidates = [
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_URL,
  ];
  for (const val of candidates) {
    const trimmed = val?.trim();
    if (trimmed && !isPlaceholderValue(trimmed) && /^https?:\/\//i.test(trimmed)) {
      return trimmed;
    }
  }
  return undefined;
}

function resolveSupabaseKey(): string | undefined {
  const candidates = [
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    process.env.SUPABASE_SECRET_KEY,
  ];
  for (const val of candidates) {
    const trimmed = val?.trim();
    if (trimmed && !isPlaceholderValue(trimmed)) {
      return trimmed;
    }
  }
  return undefined;
}

export function isSupabaseConfigured(): boolean {
  return Boolean(resolveSupabaseUrl() && resolveSupabaseKey());
}

export function isLocalPreviewMode(): boolean {
  return !isSupabaseConfigured() && process.env.NODE_ENV !== "production";
}

export function isDatabaseReady(): boolean {
  return isSupabaseConfigured() || isLocalPreviewMode();
}

export function getSupabaseAdmin(): SupabaseClient {
  const url = resolveSupabaseUrl();
  const key = resolveSupabaseKey();

  if (url && key) {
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
    "Konfigurasi Supabase belum lengkap. Pastikan NEXT_PUBLIC_SUPABASE_URL / SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY sudah diisi."
  );
}
