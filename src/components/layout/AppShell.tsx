"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ClipboardList,
  ExternalLink,
  LogOut,
  Menu,
  PlusCircle,
  Users,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { BRAND, ROLE_META } from "@/lib/constants";
import type { SafeUser } from "@/types/database";
import { BrandLogo } from "@/components/ui/BrandLogo";
import {
  NewOrderFloatingBanner,
  NotificationBell,
  useOrderNotifications,
} from "@/components/layout/AdminNotificationCenter";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  match: (pathname: string) => boolean;
  visible: boolean;
}

export function AppShell({
  user,
  children,
}: {
  user: SafeUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const notifState = useOrderNotifications(user.role);

  const isStaff = user.role === "STAFF";
  const isSuperAdmin = user.role === "SUPER_ADMIN";

  const navItems: NavItem[] = (
    [
      {
        href: "/admin",
        label: isStaff ? "Jadwal Pengiriman" : "Database Pesanan",
        icon: ClipboardList,
        match: (p: string) =>
          p === "/admin" ||
          (/^\/admin\/orders\/\d+/.test(p) &&
            !p.startsWith("/admin/orders/new")),
        visible: true,
      },
      {
        href: "/admin/orders/new",
        label: "Input Pesanan Baru",
        icon: PlusCircle,
        match: (p: string) => p === "/admin/orders/new",
        visible: !isStaff,
      },
      {
        href: "/admin/menus",
        label: "Menu, Harga & Stok",
        icon: UtensilsCrossed,
        match: (p: string) => p.startsWith("/admin/menus"),
        visible: !isStaff,
      },
      {
        href: "/admin/users",
        label: "Manajemen User",
        icon: Users,
        match: (p: string) => p.startsWith("/admin/users"),
        visible: isSuperAdmin,
      },
    ] satisfies NavItem[]
  ).filter((item) => item.visible);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  const roleInfo = ROLE_META[user.role];

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#F5EFE4] border-r border-[#E5DED4]">
      <div>
        {/* Brand Header */}
        <div className="flex items-center justify-between gap-2 border-b border-[#E5DED4] px-5 py-5">
          <Link
            href="/admin"
            onClick={() => setMobileMenuOpen(false)}
            className="flex min-w-0 items-center gap-3.5"
          >
            <BrandLogo variant="medallion" size="sm" />
            <div className="min-w-0">
              <p className="truncate font-brand text-xl font-semibold tracking-tight text-[#7B1E26]">
                {BRAND.name}
              </p>
              <p className="truncate text-[11px] font-medium text-[#6B5F58]">
                Panel Admin · {BRAND.instagram}
              </p>
            </div>
          </Link>
          <NotificationBell state={notifState} align="left" />
        </div>

        {/* Navigation Links */}
        <nav className="space-y-1.5 px-3 py-5">
          <p className="px-3 pb-1 text-[10px] font-bold tracking-wider text-[#8C7E75] uppercase">
            Menu Admin
          </p>
          {navItems.map((item) => {
            const active = item.match(pathname);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  active
                    ? "bg-[#7B1E26] text-white shadow-sm"
                    : "text-[#3D332D] hover:bg-[#EAE1D3] hover:text-[#1F1A17]"
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? "text-white" : "text-[#7B1E26]"
                  }`}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}

          <div className="pt-3">
            <Link
              href="/"
              target="_blank"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center justify-between rounded-xl border border-[#2F5229]/25 bg-white/70 px-3.5 py-2.5 text-xs font-semibold text-[#2F5229] transition hover:bg-[#2F5229] hover:text-white"
            >
              <span>Lihat Halaman Menu Customer</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </div>
        </nav>
      </div>

      {/* User Card & Logout */}
      <div className="border-t border-[#E5DED4] p-4">
        <div className="rounded-xl border border-[#E5DED4] bg-white/85 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-[#1F1A17]">
                {user.full_name}
              </p>
              <p className="truncate text-xs text-[#6B5F58]">@{user.username}</p>
            </div>
          </div>
          <div className="mt-2.5 flex items-center justify-between gap-2">
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${roleInfo.badgeClass}`}
            >
              {roleInfo.label}
            </span>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-[#E5DED4] bg-[#FAF8F5] px-3 py-2 text-xs font-semibold text-[#5C151B] transition hover:bg-[#7B1E26] hover:text-white disabled:opacity-50"
          >
            <LogOut className="h-3.5 w-3.5" />
            {loggingOut ? "Keluar..." : "Keluar"}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="print-reset-layout flex min-h-screen overflow-x-clip bg-[#FAF8F5]">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden w-68 shrink-0 lg:block">
        <div className="sticky top-0 h-screen">{SidebarContent}</div>
      </aside>

      {/* Mobile Topbar & Drawer */}
      <div className="flex min-w-0 flex-1 flex-col overflow-x-hidden">
        <NewOrderFloatingBanner state={notifState} />
        <header className="no-print sticky top-0 z-30 flex items-center justify-between border-b border-[#E5DED4] bg-[#F5EFE4]/95 px-4 py-3 backdrop-blur lg:hidden">
          <Link href="/admin" className="flex items-center gap-2.5">
            <BrandLogo variant="medallion" size="sm" />
            <div>
              <p className="font-brand text-lg font-semibold leading-tight text-[#7B1E26]">
                {BRAND.name}
              </p>
              <p className="text-[10px] font-medium text-[#6B5F58]">
                {roleInfo.label}
              </p>
            </div>
          </Link>
          <div className="flex items-center gap-2">
            <NotificationBell state={notifState} align="right" />
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="inline-flex items-center justify-center rounded-xl border border-[#E5DED4] bg-white p-2 text-[#1F1A17] shadow-xs"
              aria-label="Buka menu navigasi"
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>
          </div>
        </header>

        {mobileMenuOpen && (
          <div className="no-print fixed inset-0 z-40 flex lg:hidden">
            <div
              className="fixed inset-0 bg-black/35"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div className="relative z-50 w-72 max-w-[82vw]">{SidebarContent}</div>
          </div>
        )}

        <main className="print-reset-layout flex-1 px-4 py-5 sm:px-6 lg:px-8 lg:py-7">
          {children}
        </main>
      </div>
    </div>
  );
}
