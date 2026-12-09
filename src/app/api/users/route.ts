import { NextResponse, type NextRequest } from "next/server";
import { hashPassword, requireUser } from "@/lib/auth-server";
import { getSupabaseAdmin } from "@/lib/supabase";
import type { UserRole } from "@/types/database";

const VALID_ROLES = new Set<UserRole>(["SUPER_ADMIN", "ADMIN", "STAFF"]);

export async function GET() {
  const auth = await requireUser(["SUPER_ADMIN"]);
  if (auth.errorResponse) return auth.errorResponse;

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("users")
    .select("id, username, full_name, role, is_active, created_at")
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json(
      { error: `Gagal memuat daftar user: ${error.message}` },
      { status: 500 }
    );
  }

  return NextResponse.json({ users: data ?? [] });
}

export async function POST(request: NextRequest) {
  const auth = await requireUser(["SUPER_ADMIN"]);
  if (auth.errorResponse) return auth.errorResponse;

  const body = await request.json().catch(() => null);
  const username =
    typeof body?.username === "string" ? body.username.trim().toLowerCase() : "";
  const fullName =
    typeof body?.full_name === "string" ? body.full_name.trim() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  const role = body?.role as UserRole;
  const isActive = body?.is_active !== false;

  if (!username || username.length < 3 || !/^[a-z0-9._-]+$/.test(username)) {
    return NextResponse.json(
      {
        error:
          "Username minimal 3 karakter dan hanya boleh huruf kecil, angka, titik, underscore, atau strip.",
      },
      { status: 400 }
    );
  }
  if (!fullName) {
    return NextResponse.json(
      { error: "Nama lengkap wajib diisi." },
      { status: 400 }
    );
  }
  if (!password || password.length < 6) {
    return NextResponse.json(
      { error: "Password minimal 6 karakter." },
      { status: 400 }
    );
  }
  if (!VALID_ROLES.has(role)) {
    return NextResponse.json({ error: "Role tidak valid." }, { status: 400 });
  }

  const supabase = getSupabaseAdmin();
  const { data: existing } = await supabase
    .from("users")
    .select("id")
    .eq("username", username)
    .maybeSingle();

  if (existing) {
    return NextResponse.json(
      { error: `Username "${username}" sudah terdaftar.` },
      { status: 409 }
    );
  }

  const passwordHash = await hashPassword(password);

  const { data, error } = await supabase
    .from("users")
    .insert({
      username,
      full_name: fullName,
      password_hash: passwordHash,
      role,
      is_active: isActive,
    })
    .select("id, username, full_name, role, is_active, created_at")
    .single();

  if (error || !data) {
    return NextResponse.json(
      { error: `Gagal membuat user baru: ${error?.message ?? "Unknown"}` },
      { status: 500 }
    );
  }

  return NextResponse.json({ user: data }, { status: 201 });
}
