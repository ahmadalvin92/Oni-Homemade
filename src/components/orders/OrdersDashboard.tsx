"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CalendarClock,
  Check,
  ClipboardCopy,
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  FileText,
  Gift,
  MessageCircle,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Truck,
  UtensilsCrossed,
  Wallet,
} from "lucide-react";
import {
  DELIVERY_STATUS_OPTIONS,
  PAYMENT_STATUS_OPTIONS,
  WA_ORDER_TEMPLATE,
} from "@/lib/constants";
import {
  addDaysIso,
  formatDateId,
  formatRupiah,
  getDeliveryUrgency,
  getJakartaTodayIso,
  toWhatsAppUrl,
} from "@/lib/format";
import { parseRecipients } from "@/lib/recipients";
import type {
  DashboardSummary,
  DeliveryStatus,
  OrderWithItems,
  PaymentStatus,
  SafeUser,
  StaffOrderWithItems,
} from "@/types/database";
import { DeliverySlipModal } from "@/components/orders/DeliverySlipModal";
import { ToastContainer, useToast } from "@/components/ui/Toast";

type AnyOrder = OrderWithItems | StaffOrderWithItems;

function isFullOrder(order: AnyOrder): order is OrderWithItems {
  return "total_amount" in order;
}

export function OrdersDashboard({ user }: { user: SafeUser }) {
  const isStaff = user.role === "STAFF";
  const isSuperAdmin = user.role === "SUPER_ADMIN";

  const { toasts, showToast, dismiss } = useToast();

  const [orders, setOrders] = useState<AnyOrder[]>([]);
  const [summary, setSummary] = useState<DashboardSummary>({
    activeOrders: 0,
    upcomingDeliveries: 0,
    todayCount: 0,
    tomorrowCount: 0,
    unpaidCount: 0,
    undeliveredCount: 0,
    totalRevenue: isStaff ? null : 0,
    paidRevenue: isStaff ? null : 0,
  });
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [paymentFilter, setPaymentFilter] = useState<PaymentStatus | "ALL">("ALL");
  const [deliveryFilter, setDeliveryFilter] = useState<DeliveryStatus | "ALL">("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const [copiedWa, setCopiedWa] = useState(false);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AnyOrder | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [slipOrder, setSlipOrder] = useState<StaffOrderWithItems | null>(null);

  const buildFilterQueryString = useCallback(() => {
    const params = new URLSearchParams();
    if (searchQuery.trim()) params.set("q", searchQuery.trim());
    if (!isStaff && paymentFilter !== "ALL") {
      params.set("paymentStatus", paymentFilter);
    }
    if (deliveryFilter !== "ALL") {
      params.set("deliveryStatus", deliveryFilter);
    }
    if (dateFrom) params.set("dateFrom", dateFrom);
    if (dateTo) params.set("dateTo", dateTo);
    return params.toString();
  }, [searchQuery, isStaff, paymentFilter, deliveryFilter, dateFrom, dateTo]);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const qs = buildFilterQueryString();
      const res = await fetch(`/api/orders${qs ? `?${qs}` : ""}`, {
        cache: "no-store",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data?.error || "Gagal memuat database pesanan.");
        return;
      }
      setOrders(data.orders ?? []);
      if (data.summary) setSummary(data.summary);
    } catch {
      setErrorMsg("Gagal terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }, [buildFilterQueryString]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadOrders();
    }, 180);
    return () => clearTimeout(timer);
  }, [loadOrders]);

  useEffect(() => {
    const handleNewOrder = () => {
      loadOrders();
    };
    window.addEventListener("oni:new-order", handleNewOrder);
    return () => window.removeEventListener("oni:new-order", handleNewOrder);
  }, [loadOrders]);

  async function handleCopyWaTemplate() {
    try {
      await navigator.clipboard.writeText(WA_ORDER_TEMPLATE);
      setCopiedWa(true);
      showToast("Format order WA berhasil disalin ke clipboard!");
      setTimeout(() => setCopiedWa(false), 2200);
    } catch {
      showToast("Gagal menyalin otomatis. Silakan salin manual.", "error");
    }
  }

  function handleExportExcel() {
    const qs = buildFilterQueryString();
    window.location.href = `/api/orders/export${qs ? `?${qs}` : ""}`;
    showToast("Mengunduh file Excel (.xlsx)...", "info");
  }

  async function handleInlineStatusUpdate(
    orderId: number,
    patch: { payment_status?: PaymentStatus; delivery_status?: DeliveryStatus }
  ) {
    const previous = orders;
    setUpdatingId(orderId);
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, ...patch } : o))
    );

    try {
      const res = await fetch(`/api/orders/${orderId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setOrders(previous);
        showToast(data?.error || "Gagal memperbarui status.", "error");
        return;
      }
      showToast("Status pesanan diperbarui.");
      loadOrders();
    } catch {
      setOrders(previous);
      showToast("Koneksi terputus saat memperbarui status.", "error");
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/orders/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data?.error || "Gagal menghapus pesanan.", "error");
        return;
      }
      showToast(`Pesanan ${deleteTarget.invoice_number} dihapus.`);
      setDeleteTarget(null);
      loadOrders();
    } catch {
      showToast("Terjadi kesalahan saat menghapus pesanan.", "error");
    } finally {
      setDeleting(false);
    }
  }

  function applyQuickPreset(preset: "ALL" | "TODAY" | "TOMORROW" | "UNDELIVERED") {
    const today = getJakartaTodayIso();
    const tomorrow = addDaysIso(today, 1);

    if (preset === "ALL") {
      setSearchQuery("");
      setPaymentFilter("ALL");
      setDeliveryFilter("ALL");
      setDateFrom("");
      setDateTo("");
    } else if (preset === "TODAY") {
      setDateFrom(today);
      setDateTo(today);
    } else if (preset === "TOMORROW") {
      setDateFrom(tomorrow);
      setDateTo(tomorrow);
    } else if (preset === "UNDELIVERED") {
      setDeliveryFilter("BELUM_DIKIRIM");
      setDateFrom("");
      setDateTo("");
    }
  }

  const hasActiveFilters = useMemo(() => {
    return Boolean(
      searchQuery.trim() ||
        paymentFilter !== "ALL" ||
        deliveryFilter !== "ALL" ||
        dateFrom ||
        dateTo
    );
  }, [searchQuery, paymentFilter, deliveryFilter, dateFrom, dateTo]);

  return (
    <div className="space-y-6">
      <ToastContainer toasts={toasts} onDismiss={dismiss} />

      {/* Page Header & Quick Actions */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="font-brand text-3xl font-semibold tracking-tight text-[#1F1A17]">
            {isStaff ? "Jadwal Pengiriman & Dapur" : "Dashboard & Database Pesanan"}
          </h1>
          <p className="mt-1 text-sm text-[#6B5F58]">
            {isStaff
              ? "Pantau daftar hidangan yang perlu disiapkan dan perbarui status pengiriman."
              : "Kelola pesanan masuk, status pembayaran, jadwal pengiriman, dan invoice Oni Homemade."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!isStaff && (
            <>
              <button
                type="button"
                onClick={handleCopyWaTemplate}
                className="inline-flex items-center gap-2 rounded-xl border border-[#E5DED4] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#1F1A17] shadow-xs transition hover:border-[#2F5229]/40 hover:bg-[#F5EFE4]"
              >
                {copiedWa ? (
                  <Check className="h-4 w-4 text-emerald-600" />
                ) : (
                  <ClipboardCopy className="h-4 w-4 text-[#2F5229]" />
                )}
                {copiedWa ? "Format WA Disalin!" : "Salin Format Order WA"}
              </button>

              <button
                type="button"
                onClick={handleExportExcel}
                className="inline-flex items-center gap-2 rounded-xl border border-[#E5DED4] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#1F1A17] shadow-xs transition hover:border-[#7B1E26]/35 hover:bg-[#F5EFE4]"
              >
                <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
                Export Excel (.xlsx)
              </button>

              <Link
                href="/admin/menus"
                className="inline-flex items-center gap-2 rounded-xl border border-[#E5DED4] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#1F1A17] shadow-xs transition hover:border-[#7B1E26]/35 hover:bg-[#F5EFE4]"
              >
                <UtensilsCrossed className="h-4 w-4 text-[#7B1E26]" />
                Atur Menu & Stok
              </Link>

              <Link
                href="/admin/orders/new"
                className="inline-flex items-center gap-2 rounded-xl bg-[#7B1E26] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#5C151B]"
              >
                <Plus className="h-4 w-4" />
                Input Pesanan Baru
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Summary Cards */}
      <div
        className={`grid gap-4 sm:grid-cols-2 ${
          isStaff ? "lg:grid-cols-3" : "lg:grid-cols-4"
        }`}
      >
        <div className="rounded-2xl border border-[#E5DED4] bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#6B5F58]">
              {isStaff ? "Belum Dikirim" : "Pesanan Aktif"}
            </span>
            <span className="rounded-lg bg-[#F5EFE4] p-2 text-[#7B1E26]">
              <FileText className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl font-bold text-[#1F1A17]">
            {isStaff ? summary.undeliveredCount : summary.activeOrders}
          </p>
          <p className="mt-1 text-xs text-[#6B5F58]">
            {isStaff
              ? "Pesanan menunggu pengiriman"
              : `${summary.undeliveredCount} belum dikirim`}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E5DED4] bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#6B5F58]">
              Jadwal Kirim Terdekat
            </span>
            <span className="rounded-lg bg-amber-50 p-2 text-amber-700">
              <CalendarClock className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl font-bold text-[#1F1A17]">
            {summary.upcomingDeliveries}
          </p>
          <p className="mt-1 text-xs text-[#6B5F58]">
            {summary.todayCount} hari ini · {summary.tomorrowCount} besok (H-1)
          </p>
        </div>

        {isStaff ? (
          <div className="rounded-2xl border border-[#E5DED4] bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#6B5F58]">
                Tampil Sesuai Filter
              </span>
              <span className="rounded-lg bg-sky-50 p-2 text-sky-700">
                <Truck className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-2.5 text-2xl font-bold text-[#1F1A17]">
              {orders.length}
            </p>
            <p className="mt-1 text-xs text-[#6B5F58]">
              Jadwal pengiriman tercatat
            </p>
          </div>
        ) : (
          <>
            <div className="rounded-2xl border border-[#E5DED4] bg-white p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#6B5F58]">
                  Belum Lunas
                </span>
                <span className="rounded-lg bg-red-50 p-2 text-red-700">
                  <Truck className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-2.5 text-2xl font-bold text-[#1F1A17]">
                {summary.unpaidCount}
              </p>
              <p className="mt-1 text-xs text-[#6B5F58]">
                Status Belum Bayar / DP 50%
              </p>
            </div>

            <div className="rounded-2xl border border-[#E5DED4] bg-white p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#6B5F58]">
                  Total Omzet
                </span>
                <span className="rounded-lg bg-emerald-50 p-2 text-emerald-700">
                  <Wallet className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-2.5 text-2xl font-bold text-[#1F1A17]">
                {formatRupiah(summary.totalRevenue ?? 0)}
              </p>
              <p className="mt-1 text-xs text-[#6B5F58]">
                Terbayar estimasi: {formatRupiah(summary.paidRevenue ?? 0)}
              </p>
            </div>
          </>
        )}
      </div>

      {/* Filter & Search Bar */}
      <div className="rounded-2xl border border-[#E5DED4] bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => applyQuickPreset("ALL")}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                !hasActiveFilters
                  ? "bg-[#7B1E26] text-white"
                  : "bg-[#FAF8F5] text-[#5C4E46] hover:bg-[#F0E8DC]"
              }`}
            >
              Semua
            </button>
            <button
              type="button"
              onClick={() => applyQuickPreset("TODAY")}
              className="rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-700 transition hover:bg-red-100"
            >
              Kirim Hari Ini ({summary.todayCount})
            </button>
            <button
              type="button"
              onClick={() => applyQuickPreset("TOMORROW")}
              className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800 transition hover:bg-amber-100"
            >
              Besok H-1 ({summary.tomorrowCount})
            </button>
            <button
              type="button"
              onClick={() => applyQuickPreset("UNDELIVERED")}
              className="rounded-full bg-orange-50 px-3 py-1 text-xs font-semibold text-orange-700 transition hover:bg-orange-100"
            >
              Belum Dikirim ({summary.undeliveredCount})
            </button>
          </div>

          <button
            type="button"
            onClick={loadOrders}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold text-[#6B5F58] hover:bg-[#FAF8F5] hover:text-[#1F1A17]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Muat Ulang
          </button>
        </div>

        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-12">
          <div className={isStaff ? "lg:col-span-5" : "lg:col-span-4"}>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#8C7E75]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari no. invoice, nama, HP, menu, area..."
                className="w-full rounded-xl border border-[#E5DED4] bg-[#FAF8F5] py-2 pr-3 pl-9 text-sm text-[#1F1A17] placeholder-[#9B8E85] focus:border-[#7B1E26] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {!isStaff && (
            <div className="lg:col-span-2">
              <select
                value={paymentFilter}
                onChange={(e) =>
                  setPaymentFilter(e.target.value as PaymentStatus | "ALL")
                }
                aria-label="Filter Status Bayar"
                className="w-full rounded-xl border border-[#E5DED4] bg-[#FAF8F5] px-3 py-2 text-sm text-[#1F1A17] focus:border-[#7B1E26] focus:bg-white focus:outline-none"
              >
                <option value="ALL">Semua Status Bayar</option>
                {PAYMENT_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className={isStaff ? "lg:col-span-3" : "lg:col-span-2"}>
            <select
              value={deliveryFilter}
              onChange={(e) =>
                setDeliveryFilter(e.target.value as DeliveryStatus | "ALL")
              }
              aria-label="Filter Status Kirim"
              className="w-full rounded-xl border border-[#E5DED4] bg-[#FAF8F5] px-3 py-2 text-sm text-[#1F1A17] focus:border-[#7B1E26] focus:bg-white focus:outline-none"
            >
              <option value="ALL">Semua Status Kirim</option>
              {DELIVERY_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto_1fr] sm:items-center lg:col-span-4">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              aria-label="Tanggal kirim dari"
              className="w-full min-w-0 max-w-full appearance-none rounded-xl border border-[#E5DED4] bg-[#FAF8F5] px-2.5 py-2 text-xs text-[#1F1A17] focus:border-[#7B1E26] focus:bg-white focus:outline-none"
            />
            <span className="text-center text-xs text-[#8C7E75]">s/d</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              aria-label="Tanggal kirim sampai"
              className="w-full min-w-0 max-w-full appearance-none rounded-xl border border-[#E5DED4] bg-[#FAF8F5] px-2.5 py-2 text-xs text-[#1F1A17] focus:border-[#7B1E26] focus:bg-white focus:outline-none"
            />
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {errorMsg}
        </div>
      )}

      {/* Orders Table (Desktop) + Cards (Mobile) */}
      <div className="overflow-hidden rounded-2xl border border-[#E5DED4] bg-white shadow-xs">
        {loading && orders.length === 0 ? (
          <div className="space-y-3 p-6">
            <div className="h-10 animate-pulse rounded-xl bg-[#F5EFE4]" />
            <div className="h-14 animate-pulse rounded-xl bg-[#FAF8F5]" />
            <div className="h-14 animate-pulse rounded-xl bg-[#FAF8F5]" />
          </div>
        ) : orders.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-base font-semibold text-[#1F1A17]">
              Belum ada pesanan ditemukan
            </p>
            <p className="mt-1 text-sm text-[#6B5F58]">
              {hasActiveFilters
                ? "Coba ubah atau reset filter pencarian di atas."
                : "Klik tombol Input Pesanan Baru untuk mencatat pesanan pertama."}
            </p>
            {!isStaff && !hasActiveFilters && (
              <Link
                href="/admin/orders/new"
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#7B1E26] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5C151B]"
              >
                <Plus className="h-4 w-4" />
                Input Pesanan Baru
              </Link>
            )}
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E5DED4] bg-[#FAF8F5] text-[11px] font-bold tracking-wider text-[#6B5F58] uppercase">
                    <th className="px-4 py-3.5">Invoice & Tgl Order</th>
                    <th className="px-4 py-3.5">Tgl Pengiriman</th>
                    <th className="px-4 py-3.5">Pemesan & Penerima</th>
                    <th className="px-4 py-3.5">Detail Pesanan</th>
                    <th className="px-4 py-3.5">Alamat & Area</th>
                    {!isStaff && <th className="px-4 py-3.5">Total Tagihan</th>}
                    {!isStaff && <th className="px-4 py-3.5">Status Bayar</th>}
                    <th className="px-4 py-3.5">Status Kirim</th>
                    <th className="px-4 py-3.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0EAE0]">
                  {orders.map((order) => {
                    const urgency = getDeliveryUrgency(
                      order.delivery_date,
                      order.delivery_status
                    );
                    const paymentOpt = isFullOrder(order)
                      ? PAYMENT_STATUS_OPTIONS.find(
                          (o) => o.value === order.payment_status
                        )
                      : null;
                    const deliveryOpt = DELIVERY_STATUS_OPTIONS.find(
                      (o) => o.value === order.delivery_status
                    );

                    return (
                      <tr
                        key={order.id}
                        className="align-top transition hover:bg-[#FAF8F5]/70"
                      >
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <p className="font-mono text-xs font-bold text-[#7B1E26]">
                            {order.invoice_number}
                          </p>
                          <p className="mt-0.5 text-xs text-[#6B5F58]">
                            Order: {formatDateId(order.order_date)}
                          </p>
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <p className="font-semibold text-[#1F1A17]">
                            {formatDateId(order.delivery_date, true)}
                          </p>
                          {urgency === "TODAY" && (
                            <span className="mt-1 inline-block rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700">
                              HARI INI
                            </span>
                          )}
                          {urgency === "TOMORROW" && (
                            <span className="mt-1 inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                              BESOK (H-1)
                            </span>
                          )}
                          {urgency === "OVERDUE" && (
                            <span className="mt-1 inline-block rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800">
                              TERLEWAT
                            </span>
                          )}
                        </td>

                        <td className="min-w-[180px] px-4 py-3.5">
                          <p className="font-semibold text-[#1F1A17]">
                            {order.customer_name}
                          </p>
                          <a
                            href={toWhatsAppUrl(order.customer_phone)}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs font-medium text-[#2F5229] hover:underline"
                          >
                            {order.customer_phone}
                          </a>
                          {(() => {
                            const recList = parseRecipients(
                              order.recipient_name,
                              order.recipient_phone
                            );
                            if (recList.length === 0) return null;
                            return (
                              <div className="mt-1.5 space-y-1 rounded-lg bg-[#F5EFE4]/80 px-2 py-1.5 text-[11px] text-[#5C4E46]">
                                <span className="inline-flex items-center gap-1 font-semibold text-[#7B1E26]">
                                  <Gift className="h-3 w-3" />
                                  Penerima ({recList.length}):
                                </span>
                                {recList.map((r, i) => (
                                  <div key={i} className="leading-snug">
                                    <span className="font-semibold text-[#1F1A17]">
                                      {recList.length > 1 ? `${i + 1}. ` : ""}
                                      {r.name || "Penerima"}
                                    </span>
                                    {r.phone ? ` (${r.phone})` : ""}
                                    {r.address ? (
                                      <span className="block text-[10px] text-[#6B5F58]">
                                        Alamat: {r.address}
                                      </span>
                                    ) : null}
                                    {r.note ? (
                                      <span className="block text-[10px] italic text-[#7B1E26]">
                                        Ucapan: {r.note}
                                      </span>
                                    ) : null}
                                  </div>
                                ))}
                              </div>
                            );
                          })()}
                        </td>

                        <td className="min-w-[210px] px-4 py-3.5">
                          <ul className="space-y-1 text-xs text-[#3D332D]">
                            {order.order_items.map((item) => (
                              <li key={item.id} className="leading-snug">
                                <span className="font-bold text-[#7B1E26]">
                                  {item.quantity}x
                                </span>{" "}
                                {item.description}
                              </li>
                            ))}
                          </ul>
                          {order.notes && (
                            <p className="mt-1.5 text-[11px] italic text-[#8C7E75]">
                              Catatan: {order.notes}
                            </p>
                          )}
                        </td>

                        <td className="max-w-[210px] px-4 py-3.5">
                          {order.delivery_area && (
                            <span className="mb-1 inline-block rounded-md bg-[#F5EFE4] px-2 py-0.5 text-[11px] font-semibold text-[#5C151B]">
                              {order.delivery_area}
                            </span>
                          )}
                          <p className="line-clamp-3 text-xs leading-relaxed text-[#5C4E46]">
                            {order.delivery_address}
                          </p>
                        </td>

                        {!isStaff && isFullOrder(order) && (
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <p className="font-bold text-[#1F1A17]">
                              {formatRupiah(order.total_amount)}
                            </p>
                            {order.delivery_fee > 0 && (
                              <p className="mt-0.5 text-[11px] text-[#6B5F58]">
                                Ongkir: {formatRupiah(order.delivery_fee)}
                              </p>
                            )}
                          </td>
                        )}

                        {!isStaff && isFullOrder(order) && (
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <select
                              value={order.payment_status}
                              disabled={updatingId === order.id}
                              onChange={(e) =>
                                handleInlineStatusUpdate(order.id, {
                                  payment_status: e.target
                                    .value as PaymentStatus,
                                })
                              }
                              aria-label={`Status bayar ${order.invoice_number}`}
                              className={`cursor-pointer rounded-full border px-2.5 py-1 text-xs font-semibold transition focus:outline-none ${
                                paymentOpt?.badgeClass ?? ""
                              }`}
                            >
                              {PAYMENT_STATUS_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </td>
                        )}

                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <select
                            value={order.delivery_status}
                            disabled={updatingId === order.id}
                            onChange={(e) =>
                              handleInlineStatusUpdate(order.id, {
                                delivery_status: e.target
                                  .value as DeliveryStatus,
                              })
                            }
                            aria-label={`Status kirim ${order.invoice_number}`}
                            className={`cursor-pointer rounded-full border px-2.5 py-1 text-xs font-semibold transition focus:outline-none ${
                              deliveryOpt?.badgeClass ?? ""
                            }`}
                          >
                            {DELIVERY_STATUS_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </td>

                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <a
                              href={toWhatsAppUrl(
                                order.customer_phone,
                                `Halo Kak ${order.customer_name} 🌸\nPesanan Oni Homemade (${order.invoice_number}) jadwal kirim ${formatDateId(order.delivery_date)}:\nBerikut update & foto bukti pengirimannya ya Kak! 🚚✨`
                              )}
                              target="_blank"
                              rel="noreferrer"
                              title="Buka WhatsApp untuk Bukti Pengiriman"
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-600 hover:text-white"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                              Bukti WA
                            </a>
                            {isStaff ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setSlipOrder(order as StaffOrderWithItems)
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-[#E5DED4] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1F1A17] hover:bg-[#F5EFE4]"
                              >
                                <Eye className="h-3.5 w-3.5 text-[#7B1E26]" />
                                Detail
                              </button>
                            ) : (
                              <>
                                <Link
                                  href={`/admin/orders/${order.id}/invoice`}
                                  title="Lihat / Print Invoice"
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#7B1E26]/25 bg-[#7B1E26]/5 px-2.5 py-1.5 text-xs font-semibold text-[#7B1E26] hover:bg-[#7B1E26] hover:text-white"
                                >
                                  <Download className="h-3.5 w-3.5" />
                                  Invoice
                                </Link>
                                <Link
                                  href={`/admin/orders/${order.id}/edit`}
                                  title="Edit Pesanan"
                                  className="inline-flex items-center rounded-lg border border-[#E5DED4] bg-white p-1.5 text-[#5C4E46] hover:bg-[#F5EFE4] hover:text-[#1F1A17]"
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                </Link>
                                {isSuperAdmin && (
                                  <button
                                    type="button"
                                    onClick={() => setDeleteTarget(order)}
                                    title="Hapus Pesanan"
                                    className="inline-flex items-center rounded-lg border border-red-200 bg-red-50/70 p-1.5 text-red-700 hover:bg-red-600 hover:text-white"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List */}
            <div className="divide-y divide-[#E5DED4] lg:hidden">
              {orders.map((order) => {
                const urgency = getDeliveryUrgency(
                  order.delivery_date,
                  order.delivery_status
                );
                const paymentOpt = isFullOrder(order)
                  ? PAYMENT_STATUS_OPTIONS.find(
                      (o) => o.value === order.payment_status
                    )
                  : null;
                const deliveryOpt = DELIVERY_STATUS_OPTIONS.find(
                  (o) => o.value === order.delivery_status
                );

                return (
                  <div key={order.id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-mono text-xs font-bold text-[#7B1E26]">
                          {order.invoice_number}
                        </p>
                        <p className="mt-0.5 text-base font-bold text-[#1F1A17]">
                          {order.customer_name}
                        </p>
                        <a
                          href={toWhatsAppUrl(order.customer_phone)}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs font-medium text-[#2F5229] hover:underline"
                        >
                          {order.customer_phone}
                        </a>
                      </div>
                      <div className="text-right">
                        <p className="text-xs font-bold text-[#1F1A17]">
                          {formatDateId(order.delivery_date, true)}
                        </p>
                        {urgency === "TODAY" && (
                          <span className="mt-1 inline-block rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700">
                            HARI INI
                          </span>
                        )}
                        {urgency === "TOMORROW" && (
                          <span className="mt-1 inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                            BESOK H-1
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="rounded-xl bg-[#FAF8F5] p-3 text-xs text-[#3D332D]">
                      {order.order_items.map((item) => (
                        <div key={item.id}>
                          <span className="font-bold text-[#7B1E26]">
                            {item.quantity}x
                          </span>{" "}
                          {item.description}
                        </div>
                      ))}
                      <p className="mt-2 text-[#6B5F58]">
                        <span className="font-semibold text-[#1F1A17]">
                          Alamat:
                        </span>{" "}
                        {order.delivery_area ? `[${order.delivery_area}] ` : ""}
                        {order.delivery_address}
                      </p>
                      {(() => {
                        const recList = parseRecipients(
                          order.recipient_name,
                          order.recipient_phone
                        );
                        if (recList.length === 0) return null;
                        return (
                          <div className="mt-1.5 space-y-0.5 text-[#7B1E26]">
                            <p className="font-semibold">
                              🎁 Penerima ({recList.length}):
                            </p>
                            {recList.map((r, i) => (
                              <p key={i} className="text-[11px] text-[#5C4E46]">
                                {recList.length > 1 ? `${i + 1}. ` : ""}
                                <span className="font-semibold text-[#1F1A17]">
                                  {r.name}
                                </span>
                                {r.phone ? ` (${r.phone})` : ""}
                                {r.address ? ` · ${r.address}` : ""}
                                {r.note ? ` · "${r.note}"` : ""}
                              </p>
                            ))}
                          </div>
                        );
                      })()}
                    </div>

                    {!isStaff && isFullOrder(order) && (
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-xs text-[#6B5F58]">
                          Total Tagihan (incl. ongkir)
                        </span>
                        <span className="font-bold text-[#1F1A17]">
                          {formatRupiah(order.total_amount)}
                        </span>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2">
                      {!isStaff && isFullOrder(order) && (
                        <select
                          value={order.payment_status}
                          disabled={updatingId === order.id}
                          onChange={(e) =>
                            handleInlineStatusUpdate(order.id, {
                              payment_status: e.target.value as PaymentStatus,
                            })
                          }
                          className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${
                            paymentOpt?.badgeClass ?? ""
                          }`}
                        >
                          {PAYMENT_STATUS_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      )}

                      <select
                        value={order.delivery_status}
                        disabled={updatingId === order.id}
                        onChange={(e) =>
                          handleInlineStatusUpdate(order.id, {
                            delivery_status: e.target.value as DeliveryStatus,
                          })
                        }
                        className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${
                          deliveryOpt?.badgeClass ?? ""
                        }`}
                      >
                        {DELIVERY_STATUS_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                      <a
                        href={toWhatsAppUrl(
                          order.customer_phone,
                          `Halo Kak ${order.customer_name} 🌸\nPesanan Oni Homemade (${order.invoice_number}) jadwal kirim ${formatDateId(order.delivery_date)}:\nBerikut update & foto bukti pengirimannya ya Kak! 🚚✨`
                        )}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        Bukti WA
                      </a>
                      {isStaff ? (
                        <button
                          type="button"
                          onClick={() =>
                            setSlipOrder(order as StaffOrderWithItems)
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-[#E5DED4] px-3 py-1.5 text-xs font-semibold text-[#1F1A17]"
                        >
                          <Eye className="h-3.5 w-3.5 text-[#7B1E26]" />
                          Detail Pengiriman
                        </button>
                      ) : (
                        <>
                          <Link
                            href={`/admin/orders/${order.id}/invoice`}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#7B1E26] px-3 py-1.5 text-xs font-semibold text-white"
                          >
                            <Download className="h-3.5 w-3.5" />
                            Invoice
                          </Link>
                          <Link
                            href={`/admin/orders/${order.id}/edit`}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#E5DED4] px-3 py-1.5 text-xs font-semibold text-[#1F1A17]"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            Edit
                          </Link>
                          {isSuperAdmin && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(order)}
                              className="inline-flex items-center rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E5DED4] bg-white p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-[#1F1A17]">
              Hapus Pesanan Permanen?
            </h3>
            <p className="mt-2 text-sm text-[#5C4E46]">
              Pesanan{" "}
              <span className="font-mono font-bold text-[#7B1E26]">
                {deleteTarget.invoice_number}
              </span>{" "}
              atas nama{" "}
              <span className="font-semibold">{deleteTarget.customer_name}</span>{" "}
              akan dihapus permanen beserta seluruh detail itemnya.
            </p>
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-[#E5DED4] px-4 py-2 text-xs font-semibold text-[#5C4E46] hover:bg-[#FAF8F5]"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {deleting ? "Menghapus..." : "Ya, Hapus Pesanan"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Staff Delivery Slip Modal */}
      {slipOrder && (
        <DeliverySlipModal
          order={slipOrder}
          onClose={() => setSlipOrder(null)}
        />
      )}
    </div>
  );
}
