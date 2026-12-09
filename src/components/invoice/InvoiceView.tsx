"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { toPng } from "html-to-image";
import {
  ArrowLeft,
  Download,
  Edit3,
  MessageCircle,
  Printer,
  Settings2,
} from "lucide-react";
import {
  BRAND,
  DELIVERY_STATUS_OPTIONS,
  PAYMENT_STATUS_OPTIONS,
} from "@/lib/constants";
import {
  formatDateId,
  formatInvoiceRupiah,
  toWhatsAppUrl,
} from "@/lib/format";
import type {
  DeliveryStatus,
  OrderWithItems,
  PaymentStatus,
} from "@/types/database";
import { InvoiceSheet } from "@/components/invoice/InvoiceSheet";
import { ToastContainer, useToast } from "@/components/ui/Toast";

export function InvoiceView({
  initialOrder,
}: {
  initialOrder: OrderWithItems;
}) {
  const { toasts, showToast, dismiss } = useToast();
  const [order, setOrder] = useState<OrderWithItems>(initialOrder);
  const [showCustomize, setShowCustomize] = useState(false);
  const [showOrderMeta, setShowOrderMeta] = useState(false);
  const [showPaymentBadge, setShowPaymentBadge] = useState(true);
  const [paymentTerms, setPaymentTerms] = useState<string>(
    BRAND.defaultPaymentTerms
  );
  const [bankInfo, setBankInfo] = useState<string>(BRAND.defaultBankInfo);
  const [downloadingPng, setDownloadingPng] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Hidden unscaled 900px capture node so PNG downloads are always crisp 2250px wide even on mobile screens
  const exportRef = useRef<HTMLDivElement>(null);

  // Auto-scale visible preview on narrow mobile/tablet screens so the whole invoice fits without clipping
  const previewWrapperRef = useRef<HTMLDivElement>(null);
  const visibleSheetRef = useRef<HTMLDivElement>(null);
  const [previewScale, setPreviewScale] = useState(1);
  const [sheetHeight, setSheetHeight] = useState(620);

  useEffect(() => {
    const wrapperEl = previewWrapperRef.current;
    const sheetEl = visibleSheetRef.current;
    if (!wrapperEl) return;

    function measure() {
      if (!wrapperEl) return;
      const styles = window.getComputedStyle(wrapperEl);
      const padX =
        (parseFloat(styles.paddingLeft) || 0) +
        (parseFloat(styles.paddingRight) || 0);
      const availableWidth = Math.max(260, wrapperEl.clientWidth - padX);
      const nextScale = Math.min(1, availableWidth / 900);
      setPreviewScale(nextScale);
      if (sheetEl) {
        const h = sheetEl.offsetHeight;
        if (h > 0) setSheetHeight(h);
      }
    }

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(wrapperEl);
    if (sheetEl) ro.observe(sheetEl);
    window.addEventListener("resize", measure);

    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [order, showOrderMeta, showPaymentBadge, paymentTerms, bankInfo]);

  async function handleDownloadPng() {
    if (!exportRef.current) return;
    setDownloadingPng(true);
    try {
      if (document.fonts?.ready) {
        await document.fonts.ready;
      }
      const dataUrl = await toPng(exportRef.current, {
        cacheBust: true,
        pixelRatio: 2.5,
        backgroundColor: "#FFFFFF",
        width: 900,
      });

      const link = document.createElement("a");
      const safeName = order.customer_name
        .replace(/[^a-zA-Z0-9-_ ]/g, "")
        .trim()
        .replace(/\s+/g, "-");
      const statusSuffix =
        order.payment_status === "LUNAS"
          ? "-LUNAS"
          : order.payment_status === "DP_50"
            ? "-DP50"
            : "";
      link.download = `${order.invoice_number}-${safeName || "OniHomemade"}${statusSuffix}.png`;
      link.href = dataUrl;
      link.click();
      showToast("Invoice PNG berhasil diunduh!");
    } catch (err) {
      console.error("PNG export error:", err);
      showToast("Gagal mengekspor PNG. Coba gunakan Print / Save PDF.", "error");
    } finally {
      setDownloadingPng(false);
    }
  }

  function handlePrint() {
    window.print();
  }

  async function handleStatusChange(patch: {
    payment_status?: PaymentStatus;
    delivery_status?: DeliveryStatus;
  }) {
    setUpdatingStatus(true);
    try {
      const res = await fetch(`/api/orders/${order.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data?.error || "Gagal memperbarui status.", "error");
        return;
      }
      setOrder((prev) => ({ ...prev, ...patch }));
      showToast("Status pesanan diperbarui.");
    } catch {
      showToast("Gagal terhubung ke server.", "error");
    } finally {
      setUpdatingStatus(false);
    }
  }

  const dp50 = Math.round(order.total_amount * 0.5);
  const remainingAmount = Math.max(0, order.total_amount - dp50);
  const paymentNoteForWa =
    order.payment_status === "LUNAS"
      ? `✅ *STATUS PEMBAYARAN: LUNAS*\nTerima kasih sudah melunasi pesanan ini ya Kak!`
      : order.payment_status === "DP_50"
        ? `✅ *DP 50% DITERIMA:* ${formatInvoiceRupiah(dp50)}\n*SISA PELUNASAN (H-2):* ${formatInvoiceRupiah(remainingAmount)}\n${bankInfo}`
        : `(DP 50%: ${formatInvoiceRupiah(dp50)})\n\n${paymentTerms}\n${bankInfo}`;

  const waInvoiceMessage = `Halo Kak ${order.customer_name} 🌸
Berikut rincian Invoice pesanan *Oni Homemade* (${order.invoice_number}):

• Jadwal Kirim: ${formatDateId(order.delivery_date, true)}
${order.order_items.map((item) => `• ${item.quantity}x ${item.description} = ${formatInvoiceRupiah(item.line_total)}`).join("\n")}
${order.delivery_fee > 0 ? `• Ongkos Kirim${order.delivery_area ? ` (${order.delivery_area})` : ""}: ${formatInvoiceRupiah(order.delivery_fee)}\n` : ""}
*TOTAL TAGIHAN: ${formatInvoiceRupiah(order.total_amount)}*
${paymentNoteForWa}

Terima kasih ya Kak! 🥰🍽️`;

  const paymentOpt = PAYMENT_STATUS_OPTIONS.find(
    (o) => o.value === order.payment_status
  );
  const deliveryOpt = DELIVERY_STATUS_OPTIONS.find(
    (o) => o.value === order.delivery_status
  );

  return (
    <div className="print-reset-layout space-y-5">
      <ToastContainer toasts={toasts} onDismiss={dismiss} />

      {/* Top Action Toolbar (Hidden when printing) */}
      <div className="no-print rounded-2xl border border-[#E5DED4] bg-white p-4 shadow-xs">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5DED4] bg-[#FAF8F5] px-3 py-2 text-xs font-semibold text-[#5C4E46] hover:bg-[#F5EFE4]"
            >
              <ArrowLeft className="h-4 w-4" />
              Kembali
            </Link>
            <div>
              <p className="font-mono text-xs font-bold text-[#7B1E26]">
                {order.invoice_number}
              </p>
              <h1 className="text-base font-bold text-[#1F1A17]">
                {order.customer_name} · Kirim {formatDateId(order.delivery_date)}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={order.payment_status}
              disabled={updatingStatus}
              onChange={(e) =>
                handleStatusChange({
                  payment_status: e.target.value as PaymentStatus,
                })
              }
              aria-label="Status Pembayaran"
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${paymentOpt?.badgeClass ?? ""}`}
            >
              {PAYMENT_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <select
              value={order.delivery_status}
              disabled={updatingStatus}
              onChange={(e) =>
                handleStatusChange({
                  delivery_status: e.target.value as DeliveryStatus,
                })
              }
              aria-label="Status Pengiriman"
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${deliveryOpt?.badgeClass ?? ""}`}
            >
              {DELIVERY_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setShowCustomize((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                showCustomize
                  ? "border-[#7B1E26] bg-[#7B1E26]/10 text-[#7B1E26]"
                  : "border-[#E5DED4] bg-white text-[#5C4E46] hover:bg-[#FAF8F5]"
              }`}
            >
              <Settings2 className="h-4 w-4" />
              Opsi Tampilan
            </button>

            <Link
              href={`/admin/orders/${order.id}/edit`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5DED4] bg-white px-3 py-2 text-xs font-semibold text-[#1F1A17] hover:bg-[#FAF8F5]"
            >
              <Edit3 className="h-4 w-4" />
              Edit
            </Link>

            <a
              href={toWhatsAppUrl(order.customer_phone, waInvoiceMessage)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
            >
              <MessageCircle className="h-4 w-4" />
              Kirim WA
            </a>

            <button
              type="button"
              onClick={handleDownloadPng}
              disabled={downloadingPng}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#7B1E26]/30 bg-[#F5EFE4] px-3.5 py-2 text-xs font-semibold text-[#7B1E26] hover:bg-[#EAE0CE] disabled:opacity-60"
            >
              <Download className="h-4 w-4" />
              {downloadingPng ? "Membuat PNG..." : "Download PNG"}
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#7B1E26] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#5C151B]"
            >
              <Printer className="h-4 w-4" />
              Print / Save PDF
            </button>
          </div>
        </div>

        {/* Collapsible Invoice Customization Panel */}
        {showCustomize && (
          <div className="mt-4 grid gap-4 border-t border-[#E5DED4] pt-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="flex items-center gap-2.5 text-xs font-semibold text-[#1F1A17]">
              <input
                type="checkbox"
                checked={showPaymentBadge}
                onChange={(e) => setShowPaymentBadge(e.target.checked)}
                className="h-4 w-4 rounded border-[#D6CBC0] accent-[#7B1E26]"
              />
              Tampilkan Stempel & Rincian Status Bayar (DP 50% / LUNAS)
            </label>

            <label className="flex items-center gap-2.5 text-xs font-semibold text-[#1F1A17]">
              <input
                type="checkbox"
                checked={showOrderMeta}
                onChange={(e) => setShowOrderMeta(e.target.checked)}
                className="h-4 w-4 rounded border-[#D6CBC0] accent-[#7B1E26]"
              />
              Tampilkan Info Customer & No. Invoice di atas tabel
            </label>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[#6B5F58]">
                Catatan Terms Pembayaran
              </label>
              <input
                type="text"
                value={paymentTerms}
                onChange={(e) => setPaymentTerms(e.target.value)}
                className="w-full rounded-lg border border-[#E5DED4] bg-[#FAF8F5] px-2.5 py-1.5 text-xs focus:border-[#7B1E26] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[#6B5F58]">
                Info Rekening Bank
              </label>
              <input
                type="text"
                value={bankInfo}
                onChange={(e) => setBankInfo(e.target.value)}
                className="w-full rounded-lg border border-[#E5DED4] bg-[#FAF8F5] px-2.5 py-1.5 text-xs focus:border-[#7B1E26] focus:bg-white focus:outline-none"
              />
            </div>
          </div>
        )}
      </div>

      {/* Responsive Auto-Fit Preview Container on Screen, Full Sheet on Print */}
      <div
        id="invoice-print-wrapper"
        ref={previewWrapperRef}
        className="overflow-hidden rounded-2xl border border-[#E5DED4] bg-[#EDE7DD]/60 p-3 sm:p-8"
      >
        <div
          className="invoice-scaled-frame mx-auto overflow-hidden rounded-sm shadow-lg"
          style={{
            width: `${Math.round(900 * previewScale)}px`,
            height: `${Math.round(sheetHeight * previewScale)}px`,
          }}
        >
          <div
            className="invoice-scaled-frame"
            style={{
              width: "900px",
              transform: `scale(${previewScale})`,
              transformOrigin: "top left",
            }}
          >
            <InvoiceSheet
              id="invoice-print-area"
              sheetRef={visibleSheetRef}
              order={order}
              options={{
                showOrderMeta,
                showPaymentBadge,
                paymentTerms,
                bankInfo,
              }}
            />
          </div>
        </div>
      </div>

      {/* Off-screen fixed-width capture node for crisp PNG download */}
      <div
        aria-hidden="true"
        className="no-print pointer-events-none fixed top-0 -left-[9999px] opacity-100"
      >
        <InvoiceSheet
          sheetRef={exportRef}
          order={order}
          options={{
            showOrderMeta,
            showPaymentBadge,
            paymentTerms,
            bankInfo,
          }}
        />
      </div>
    </div>
  );
}
