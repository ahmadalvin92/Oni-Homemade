import { NextResponse, type NextRequest } from "next/server";
import { hashPassword, requireUser } from "@/lib/auth-server";
import { getSupabaseAdmin } from "@/lib/supabase";
import type { UserRole } from "@/types/database";

type RouteContext = { params: Promise<{ id: string }> };

const VALID_ROLES = new Set<UserRole>(["SUPER_ADMIN", "ADMIN", "STAFF"]);

export async function PATCH(request: NextRequest, context: RouteContext) {
  const auth = await requireUser(["SUPER_ADMIN"]);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const targetUserId = Number(id);
  if (!Number.isInteger(targetUserId) || targetUserId <= 0) {
    return NextResponse.json({ error: "ID user tidak valid." }, { status: 400 });
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Payload tidak valid." }, { status: 400 });
  }

  const isSelf = targetUserId === auth.user.id;
  const updates: Record<string, unknown> = {};

  if (typeof body.full_name === "string") {
    const trimmed = body.full_name.trim();
    if (!trimmed) {
      return NextResponse.json(
        { error: "Nama lengkap tidak boleh kosong." },
        { status: 400 }
      );
    }
    updates.full_name = trimmed;
  }

  if (body.role !== undefined) {
    if (!VALID_ROLES.has(body.role as UserRole)) {
      return NextResponse.json({ error: "Role tidak valid." }, { status: 400 });
    }
    if (isSelf && body.role !== "SUPER_ADMIN") {
      return NextResponse.json(
        { error: "Anda tidak dapat menurunkan role akun Anda sendiri." },
        { status: 400 }
      );
    }
    updates.role = body.role;
  }

  if (typeof body.is_active === "boolean") {
    if (isSelf && !body.is_active) {
      return NextResponse.json(
        { error: "Anda tidak dapat menonaktifkan akun Anda sendiri yang sedang login." },
        { status: 400 }
      );
    }
    updates.is_active = body.is_active;
  }

  if (typeof body.new_password === "string" && body.new_password.length > 0) {
    if (body.new_password.length < 6) {
      return NextResponse.json(
        { error: "Password baru minimal 6 karakter." },
        { status: 400 }
      );
    }
    updates.password_hash = await hashPassword(body.new_password);
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json(
      { error: "Tidak ada perubahan data user." },
      { status: 400 }
    );
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("users")
    .update(updates)
    .eq("id", targetUserId)
    .select("id, username, full_name, role, is_active, created_at")
    .single();

  if (error || !data) {
    return NextResponse.json(
      { error: "Gagal memperbarui data user." },
      { status: 500 }
    );
  }

  return NextResponse.json({ user: data });
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  const auth = await requireUser(["SUPER_ADMIN"]);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const targetUserId = Number(id);
  if (!Number.isInteger(targetUserId) || targetUserId <= 0) {
    return NextResponse.json({ error: "ID user tidak valid." }, { status: 400 });
  }

  if (targetUserId === auth.user.id) {
    return NextResponse.json(
      { error: "Anda tidak dapat menghapus akun Anda sendiri yang sedang login." },
      { status: 400 }
    );
  }

  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from("users")
    .delete()
    .eq("id", targetUserId);

  if (error) {
    return NextResponse.json(
      { error: `Gagal menghapus user: ${error.message}` },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}
