"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Eye, EyeOff, Lock, LogIn, User } from "lucide-react";
import { BRAND } from "@/lib/constants";
import { BrandLogo } from "@/components/ui/BrandLogo";

export function LoginForm({
  isLocalPreview = false,
}: {
  isLocalPreview?: boolean;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/admin";

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || "Gagal masuk. Periksa kembali akun Anda.");
        return;
      }

      const safeNext =
        nextPath.startsWith("/") && !nextPath.startsWith("//")
          ? nextPath
          : "/admin";
      router.push(safeNext);
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-[#E5DED4] bg-white p-7 shadow-xl shadow-[#7B1E26]/5 sm:p-9">
      <div className="flex flex-col items-center text-center">
        <BrandLogo variant="medallion" size="lg" />
        <h1 className="mt-4 font-brand text-3xl font-semibold tracking-tight text-[#7B1E26]">
          {BRAND.name}
        </h1>
        <p className="mt-1 text-xs font-medium text-[#6B5F58]">
          Sistem Manajemen Pesanan, Invoice & Database Order
        </p>
        <div className="mt-2.5 inline-flex items-center gap-2 rounded-full border border-[#E5DED4] bg-[#FAF8F5] px-3 py-1 text-[11px] font-medium text-[#5C4E46]">
          <span>IG: {BRAND.instagram}</span>
          <span>•</span>
          <span>WA: {BRAND.whatsapp}</span>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        {isLocalPreview && (
          <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-900">
            <p className="font-bold">Mode Preview Lokal Aktif</p>
            <p className="mt-0.5 leading-relaxed">
              Supabase belum dihubungkan — data tersimpan lokal sementara. Login cepat:{" "}
              <span className="font-mono font-semibold">michael</span> /{" "}
              <span className="font-mono font-semibold">michael.piot3</span>
            </p>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        <div>
          <label
            htmlFor="username"
            className="mb-1.5 block text-xs font-semibold text-[#3D332D]"
          >
            Username
          </label>
          <div className="relative">
            <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#8C7E75]" />
            <input
              id="username"
              name="username"
              type="text"
              autoComplete="username"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Masukkan username"
              className="w-full rounded-xl border border-[#E5DED4] bg-[#FAF8F5] py-2.5 pr-3.5 pl-10 text-sm text-[#1F1A17] placeholder-[#9B8E85] transition focus:border-[#7B1E26] focus:bg-white focus:ring-2 focus:ring-[#7B1E26]/15 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="password"
            className="mb-1.5 block text-xs font-semibold text-[#3D332D]"
          >
            Password
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#8C7E75]" />
            <input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Masukkan password"
              className="w-full rounded-xl border border-[#E5DED4] bg-[#FAF8F5] py-2.5 pr-10 pl-10 text-sm text-[#1F1A17] placeholder-[#9B8E85] transition focus:border-[#7B1E26] focus:bg-white focus:ring-2 focus:ring-[#7B1E26]/15 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute top-1/2 right-3 -translate-y-1/2 rounded p-1 text-[#8C7E75] hover:text-[#1F1A17]"
              aria-label={showPassword ? "Sembunyikan password" : "Lihat password"}
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-[#7B1E26] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#5C151B] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <LogIn className="h-4 w-4" />
          {loading ? "Memproses..." : "Masuk ke Dashboard Admin"}
        </button>

        <div className="pt-2 text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6B5F58] hover:text-[#7B1E26]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Kembali ke Halaman Menu Pemesanan
          </Link>
        </div>
      </form>
    </div>
  );
}
