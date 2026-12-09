import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "./auth.ts";
import { getSupabaseAdmin, isDatabaseReady } from "./supabase.ts";
import type { SafeUser, UserRole } from "../types/database.ts";

export async function hashPassword(plain: string): Promise<string> {
  return await bcrypt.hash(plain, 10);
}

export async function verifyPassword(
  plain: string,
  hash: string
): Promise<boolean> {
  if (!plain || !hash) return false;
  return await bcrypt.compare(plain, hash);
}

export async function getCurrentUser(): Promise<SafeUser | null> {
  if (!isDatabaseReady()) return null;

  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);
  if (!session) return null;

  const userId = Number(session.sub);
  if (!Number.isInteger(userId) || userId <= 0) return null;

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("users")
      .select("id, username, full_name, role, is_active, created_at")
      .eq("id", userId)
      .single();

    if (error || !data || !data.is_active) {
      return null;
    }

    return data as SafeUser;
  } catch {
    return null;
  }
}

export async function requireUser(allowedRoles?: UserRole[]): Promise<
  | { user: SafeUser; errorResponse?: never }
  | { user?: never; errorResponse: NextResponse }
> {
  if (!isDatabaseReady()) {
    return {
      errorResponse: NextResponse.json(
        {
          error:
            "Konfigurasi Supabase (.env.local / Vercel env) belum diatur.",
        },
        { status: 500 }
      ),
    };
  }

  const user = await getCurrentUser();
  if (!user) {
    return {
      errorResponse: NextResponse.json(
        { error: "Sesi tidak valid atau sudah berakhir. Silakan login ulang." },
        { status: 401 }
      ),
    };
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return {
      errorResponse: NextResponse.json(
        { error: "Anda tidak memiliki izin untuk mengakses fitur ini." },
        { status: 403 }
      ),
    };
  }

  return { user };
}
