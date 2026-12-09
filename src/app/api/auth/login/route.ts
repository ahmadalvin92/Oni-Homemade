import { NextResponse, type NextRequest } from "next/server";
import {
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  signSessionToken,
} from "@/lib/auth";
import { verifyPassword } from "@/lib/auth-server";
import { getSupabaseAdmin, isDatabaseReady } from "@/lib/supabase";
import type { UserRole } from "@/types/database";

export async function POST(request: NextRequest) {
  try {
    if (!isDatabaseReady()) {
      return NextResponse.json(
        {
          error:
            "Konfigurasi Supabase belum diisi. Periksa file .env.local atau Vercel Environment Variables.",
        },
        { status: 500 }
      );
    }

    const body = await request.json().catch(() => null);
    const username =
      typeof body?.username === "string" ? body.username.trim().toLowerCase() : "";
    const password = typeof body?.password === "string" ? body.password : "";

    if (!username || !password) {
      return NextResponse.json(
        { error: "Username dan password wajib diisi." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const { data: user, error } = await supabase
      .from("users")
      .select("id, username, full_name, password_hash, role, is_active, created_at")
      .eq("username", username)
      .single();

    if (error) {
      if (error.code === "PGRST116") {
        return NextResponse.json(
          { error: "Username atau password salah." },
          { status: 401 }
        );
      }
      console.error("Supabase login query error:", error);
      return NextResponse.json(
        {
          error: `Gagal terhubung ke database Supabase (${error.message}). Pastikan URL, Service Role Key di .env.local, dan supabase/schema.sql sudah dijalankan.`,
        },
        { status: 500 }
      );
    }

    if (!user) {
      return NextResponse.json(
        { error: "Username atau password salah." },
        { status: 401 }
      );
    }

    if (!user.is_active) {
      return NextResponse.json(
        { error: "Akun Anda sedang dinonaktifkan. Hubungi Owner." },
        { status: 403 }
      );
    }

    const validPassword = await verifyPassword(password, user.password_hash);
    if (!validPassword) {
      return NextResponse.json(
        { error: "Username atau password salah." },
        { status: 401 }
      );
    }

    const token = await signSessionToken({
      sub: String(user.id),
      username: user.username,
      role: user.role as UserRole,
      fullName: user.full_name,
    });

    const response = NextResponse.json({
      user: {
        id: user.id,
        username: user.username,
        full_name: user.full_name,
        role: user.role,
        is_active: user.is_active,
        created_at: user.created_at,
      },
    });

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: SESSION_MAX_AGE_SECONDS,
    });

    return response;
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Terjadi kesalahan saat proses login.",
      },
      { status: 500 }
    );
  }
}
