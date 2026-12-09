"use client";

import React, { useState } from "react";
import {
  Edit3,
  KeyRound,
  Plus,
  ShieldCheck,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { ROLE_META } from "@/lib/constants";
import { formatDateTimeId } from "@/lib/format";
import type { SafeUser, UserRole } from "@/types/database";
import { ToastContainer, useToast } from "@/components/ui/Toast";

export function UsersManager({
  initialUsers,
  currentUserId,
}: {
  initialUsers: SafeUser[];
  currentUserId: number;
}) {
  const { toasts, showToast, dismiss } = useToast();
  const [users, setUsers] = useState<SafeUser[]>(initialUsers);

  // Create Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newUsername, setNewUsername] = useState("");
  const [newFullName, setNewFullName] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<UserRole>("ADMIN");
  const [savingCreate, setSavingCreate] = useState(false);

  // Edit Modal
  const [editTarget, setEditTarget] = useState<SafeUser | null>(null);
  const [editFullName, setEditFullName] = useState("");
  const [editRole, setEditRole] = useState<UserRole>("ADMIN");
  const [savingEdit, setSavingEdit] = useState(false);

  // Reset Password Modal
  const [resetTarget, setResetTarget] = useState<SafeUser | null>(null);
  const [resetPassword, setResetPassword] = useState("");
  const [savingReset, setSavingReset] = useState(false);

  // Delete Modal
  const [deleteTarget, setDeleteTarget] = useState<SafeUser | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setSavingCreate(true);
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: newUsername,
          full_name: newFullName,
          password: newPassword,
          role: newRole,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data?.error || "Gagal menambah user.", "error");
        return;
      }

      setUsers((prev) => [...prev, data.user]);
      showToast(`User @${data.user.username} berhasil ditambahkan!`);
      setCreateOpen(false);
      setNewUsername("");
      setNewFullName("");
      setNewPassword("");
      setNewRole("ADMIN");
    } catch {
      showToast("Gagal terhubung ke server.", "error");
    } finally {
      setSavingCreate(false);
    }
  }

  function openEditModal(user: SafeUser) {
    setEditTarget(user);
    setEditFullName(user.full_name);
    setEditRole(user.role);
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editTarget) return;
    setSavingEdit(true);
    try {
      const res = await fetch(`/api/users/${editTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: editFullName,
          role: editRole,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data?.error || "Gagal mengubah user.", "error");
        return;
      }
      setUsers((prev) =>
        prev.map((u) => (u.id === editTarget.id ? data.user : u))
      );
      showToast("Data user diperbarui.");
      setEditTarget(null);
    } catch {
      showToast("Gagal terhubung ke server.", "error");
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!resetTarget) return;
    setSavingReset(true);
    try {
      const res = await fetch(`/api/users/${resetTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          new_password: resetPassword,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data?.error || "Gagal mereset password.", "error");
        return;
      }
      showToast(`Password untuk @${resetTarget.username} berhasil direset!`);
      setResetTarget(null);
      setResetPassword("");
    } catch {
      showToast("Gagal terhubung ke server.", "error");
    } finally {
      setSavingReset(false);
    }
  }

  async function handleToggleActive(user: SafeUser) {
    if (user.id === currentUserId) {
      showToast(
        "Akun Anda sendiri yang sedang login tidak bisa dinonaktifkan.",
        "info"
      );
      return;
    }

    const nextActive = !user.is_active;
    setUsers((prev) =>
      prev.map((u) => (u.id === user.id ? { ...u, is_active: nextActive } : u))
    );

    try {
      const res = await fetch(`/api/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: nextActive }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setUsers((prev) =>
          prev.map((u) =>
            u.id === user.id ? { ...u, is_active: user.is_active } : u
          )
        );
        showToast(data?.error || "Gagal mengubah status aktif.", "error");
        return;
      }
      showToast(
        nextActive
          ? `@${user.username} diaktifkan kembali.`
          : `@${user.username} dinonaktifkan.`
      );
    } catch {
      setUsers((prev) =>
        prev.map((u) =>
          u.id === user.id ? { ...u, is_active: user.is_active } : u
        )
      );
      showToast("Koneksi terputus.", "error");
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/users/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data?.error || "Gagal menghapus user.", "error");
        return;
      }
      setUsers((prev) => prev.filter((u) => u.id !== deleteTarget.id));
      showToast(`User @${deleteTarget.username} dihapus.`);
      setDeleteTarget(null);
    } catch {
      showToast("Gagal terhubung ke server.", "error");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <ToastContainer toasts={toasts} onDismiss={dismiss} />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-brand text-3xl font-semibold text-[#1F1A17]">
            CMS Manajemen User & Role (RBAC)
          </h1>
          <p className="mt-1 text-sm text-[#6B5F58]">
            Kelola akun akses tim Oni Homemade: Owner (Super Admin), Admin Order, dan Dapur / Kurir.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-[#7B1E26] px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#5C151B]"
        >
          <UserPlus className="h-4 w-4" />
          Tambah User Baru
        </button>
      </div>

      {/* Role Legend */}
      <div className="grid gap-3 sm:grid-cols-3">
        {(Object.keys(ROLE_META) as UserRole[]).map((roleKey) => (
          <div
            key={roleKey}
            className="rounded-2xl border border-[#E5DED4] bg-white p-4 shadow-xs"
          >
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${ROLE_META[roleKey].badgeClass}`}
            >
              <ShieldCheck className="h-3 w-3" />
              {ROLE_META[roleKey].label}
            </span>
            <p className="mt-2 text-xs text-[#5C4E46]">
              {ROLE_META[roleKey].shortDesc}
            </p>
          </div>
        ))}
      </div>

      {/* Users Table (Desktop) + Cards (Mobile) */}
      <div className="overflow-hidden rounded-2xl border border-[#E5DED4] bg-white shadow-xs">
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#E5DED4] bg-[#FAF8F5] text-[11px] font-bold tracking-wider text-[#6B5F58] uppercase">
                <th className="px-5 py-3.5">Nama Lengkap</th>
                <th className="px-5 py-3.5">Username</th>
                <th className="px-5 py-3.5">Role</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Tanggal Dibuat</th>
                <th className="px-5 py-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EAE0]">
              {users.map((u) => {
                const isSelf = u.id === currentUserId;
                const meta = ROLE_META[u.role];
                return (
                  <tr key={u.id} className="hover:bg-[#FAF8F5]/70">
                    <td className="px-5 py-3.5 font-semibold text-[#1F1A17]">
                      {u.full_name}
                      {isSelf && (
                        <span className="ml-2 rounded-full bg-[#F5EFE4] px-2 py-0.5 text-[10px] font-bold text-[#7B1E26]">
                          Akun Anda
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-[#5C4E46]">
                      @{u.username}
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <button
                        type="button"
                        disabled={isSelf}
                        onClick={() => handleToggleActive(u)}
                        title={
                          isSelf
                            ? "Tidak dapat menonaktifkan akun sendiri"
                            : "Klik untuk mengubah status aktif"
                        }
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-65 ${
                          u.is_active
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                            : "border-stone-200 bg-stone-100 text-stone-600 hover:bg-stone-200"
                        }`}
                      >
                        {u.is_active ? "Aktif" : "Nonaktif"}
                      </button>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-[#6B5F58]">
                      {formatDateTimeId(u.created_at)}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(u)}
                          title="Edit Nama & Role"
                          className="inline-flex items-center gap-1 rounded-lg border border-[#E5DED4] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1F1A17] hover:bg-[#F5EFE4]"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setResetTarget(u);
                            setResetPassword("");
                          }}
                          title="Reset Password"
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                          Reset PW
                        </button>
                        <button
                          type="button"
                          disabled={isSelf}
                          onClick={() => setDeleteTarget(u)}
                          title={
                            isSelf
                              ? "Tidak bisa menghapus akun sendiri"
                              : "Hapus User"
                          }
                          className="inline-flex items-center rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-700 hover:bg-red-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Mobile Cards */}
        <div className="divide-y divide-[#E5DED4] md:hidden">
          {users.map((u) => {
            const isSelf = u.id === currentUserId;
            const meta = ROLE_META[u.role];
            return (
              <div key={u.id} className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#1F1A17]">
                      {u.full_name}
                      {isSelf && (
                        <span className="ml-2 rounded-full bg-[#F5EFE4] px-2 py-0.5 text-[10px] font-bold text-[#7B1E26]">
                          Akun Anda
                        </span>
                      )}
                    </p>
                    <p className="mt-0.5 font-mono text-xs text-[#5C4E46]">
                      @{u.username}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isSelf}
                    onClick={() => handleToggleActive(u)}
                    className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-65 ${
                      u.is_active
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : "border-stone-200 bg-stone-100 text-stone-600"
                    }`}
                  >
                    {u.is_active ? "Aktif" : "Nonaktif"}
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span
                    className={`inline-flex rounded-full border px-2.5 py-0.5 font-semibold ${meta.badgeClass}`}
                  >
                    {meta.label}
                  </span>
                  <span className="text-[#6B5F58]">
                    {formatDateTimeId(u.created_at)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => openEditModal(u)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E5DED4] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1F1A17]"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setResetTarget(u);
                      setResetPassword("");
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    Reset PW
                  </button>
                  <button
                    type="button"
                    disabled={isSelf}
                    onClick={() => setDeleteTarget(u)}
                    className="inline-flex items-center rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-700 disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Create User Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E5DED4] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E5DED4] px-6 py-4">
              <h3 className="text-base font-bold text-[#1F1A17]">
                Tambah User Baru
              </h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-lg p-1 text-[#6B5F58] hover:bg-[#FAF8F5]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateUser} className="space-y-4 p-6">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#3D332D]">
                  Nama Lengkap <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newFullName}
                  onChange={(e) => setNewFullName(e.target.value)}
                  placeholder="cth: Rani Admin Order"
                  className="w-full rounded-xl border border-[#E5DED4] bg-[#FAF8F5] px-3.5 py-2 text-sm focus:border-[#7B1E26] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#3D332D]">
                  Username <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newUsername}
                  onChange={(e) =>
                    setNewUsername(e.target.value.toLowerCase().replace(/\s+/g, ""))
                  }
                  placeholder="cth: rani_admin"
                  className="w-full rounded-xl border border-[#E5DED4] bg-[#FAF8F5] px-3.5 py-2 text-sm focus:border-[#7B1E26] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#3D332D]">
                  Password Awal <span className="text-red-600">*</span>
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full rounded-xl border border-[#E5DED4] bg-[#FAF8F5] px-3.5 py-2 text-sm focus:border-[#7B1E26] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#3D332D]">
                  Role Akses
                </label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as UserRole)}
                  className="w-full rounded-xl border border-[#E5DED4] bg-[#FAF8F5] px-3.5 py-2 text-sm focus:border-[#7B1E26] focus:bg-white focus:outline-none"
                >
                  <option value="ADMIN">Admin Order (ADMIN)</option>
                  <option value="STAFF">Dapur / Kurir (STAFF)</option>
                  <option value="SUPER_ADMIN">Owner (SUPER_ADMIN)</option>
                </select>
              </div>

              <div className="flex justify-end gap-2.5 border-t border-[#E5DED4] pt-4">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-xl border border-[#E5DED4] px-4 py-2 text-xs font-semibold text-[#5C4E46]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingCreate}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#7B1E26] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5C151B] disabled:opacity-60"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {savingCreate ? "Menyimpan..." : "Buat User"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit User Modal */}
      {editTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E5DED4] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E5DED4] px-6 py-4">
              <h3 className="text-base font-bold text-[#1F1A17]">
                Edit User @{editTarget.username}
              </h3>
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="rounded-lg p-1 text-[#6B5F58] hover:bg-[#FAF8F5]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="space-y-4 p-6">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#3D332D]">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  required
                  value={editFullName}
                  onChange={(e) => setEditFullName(e.target.value)}
                  className="w-full rounded-xl border border-[#E5DED4] bg-[#FAF8F5] px-3.5 py-2 text-sm focus:border-[#7B1E26] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#3D332D]">
                  Role Akses
                </label>
                <select
                  value={editRole}
                  disabled={editTarget.id === currentUserId}
                  onChange={(e) => setEditRole(e.target.value as UserRole)}
                  className="w-full rounded-xl border border-[#E5DED4] bg-[#FAF8F5] px-3.5 py-2 text-sm focus:border-[#7B1E26] focus:bg-white focus:outline-none disabled:opacity-60"
                >
                  <option value="ADMIN">Admin Order (ADMIN)</option>
                  <option value="STAFF">Dapur / Kurir (STAFF)</option>
                  <option value="SUPER_ADMIN">Owner (SUPER_ADMIN)</option>
                </select>
                {editTarget.id === currentUserId && (
                  <p className="mt-1 text-[11px] text-[#8C7E75]">
                    Role akun yang sedang login tidak dapat diturunkan sendiri.
                  </p>
                )}
              </div>

              <div className="flex justify-end gap-2.5 border-t border-[#E5DED4] pt-4">
                <button
                  type="button"
                  onClick={() => setEditTarget(null)}
                  className="rounded-xl border border-[#E5DED4] px-4 py-2 text-xs font-semibold text-[#5C4E46]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="rounded-xl bg-[#7B1E26] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5C151B]"
                >
                  {savingEdit ? "Menyimpan..." : "Simpan Perubahan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E5DED4] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E5DED4] px-6 py-4">
              <h3 className="text-base font-bold text-[#1F1A17]">
                Reset Password @{resetTarget.username}
              </h3>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="rounded-lg p-1 text-[#6B5F58] hover:bg-[#FAF8F5]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleResetPassword} className="space-y-4 p-6">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#3D332D]">
                  Password Baru <span className="text-red-600">*</span>
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={resetPassword}
                  onChange={(e) => setResetPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full rounded-xl border border-[#E5DED4] bg-[#FAF8F5] px-3.5 py-2 text-sm focus:border-[#7B1E26] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2.5 border-t border-[#E5DED4] pt-4">
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="rounded-xl border border-[#E5DED4] px-4 py-2 text-xs font-semibold text-[#5C4E46]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingReset}
                  className="rounded-xl bg-[#7B1E26] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5C151B]"
                >
                  {savingReset ? "Menyimpan..." : "Simpan Password Baru"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete User Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E5DED4] bg-white p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-[#1F1A17]">
              Hapus Akun User?
            </h3>
            <p className="mt-2 text-sm text-[#5C4E46]">
              Akun <span className="font-semibold">@{deleteTarget.username}</span>{" "}
              ({deleteTarget.full_name}) akan dihapus permanen.
            </p>
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-[#E5DED4] px-4 py-2 text-xs font-semibold text-[#5C4E46]"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
              >
                {deleting ? "Menghapus..." : "Ya, Hapus User"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
