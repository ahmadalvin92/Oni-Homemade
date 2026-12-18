"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AtSign,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Gift,
  Image as ImageIcon,
  Lock,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import { BRAND } from "@/lib/constants";
import { formatDateId, formatInvoiceRupiah, formatRupiah } from "@/lib/format";
import { formatRecipientsPlainText, parseRecipients } from "@/lib/recipients";
import type { MenuItem, OrderRecipient } from "@/types/database";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { ToastContainer, useToast } from "@/components/ui/Toast";

interface SubmittedOrderConfirmation {
  id: number;
  invoice_number: string;
  order_date: string;
  delivery_date: string;
  customer_name: string;
  customer_phone: string;
  recipient_name: string | null;
  recipient_phone: string | null;
  recipients?: OrderRecipient[];
  delivery_address: string;
  delivery_area: string | null;
  subtotal: number;
  total_amount: number;
  order_items: Array<{
    menu_id: number;
    description: string;
    quantity: number;
    unit_price: number;
    line_total: number;
  }>;
}

interface RecipientRowState extends OrderRecipient {
  localId: string;
}

function makeRecipientRow(): RecipientRowState {
  return {
    localId: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: "",
    phone: "",
    address: "",
    note: "",
  };
}

function formatShortPrice(price: number): string {
  if (price >= 1000 && price % 1000 === 0) {
    return `${price / 1000}K`;
  }
  return formatRupiah(price);
}

export function CustomerStorefront({ menus }: { menus: MenuItem[] }) {
  const { toasts, showToast, dismiss } = useToast();

  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [cart, setCart] = useState<Record<number, number>>({});

  // Customer Checkout Form
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [deliveryDate, setDeliveryDate] = useState("");
  const [deliveryArea, setDeliveryArea] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [hasRecipient, setHasRecipient] = useState(false);
  const [recipients, setRecipients] = useState<RecipientRowState[]>([]);
  const [notes, setNotes] = useState("");

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submittedOrder, setSubmittedOrder] =
    useState<SubmittedOrderConfirmation | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<{
    src: string;
    title: string;
  } | null>(null);

  const categories = useMemo(() => {
    const ordered: string[] = [];
    for (const m of menus) {
      const cat = m.category || "Menu Utama";
      if (!ordered.includes(cat)) ordered.push(cat);
    }
    return ["ALL", ...ordered];
  }, [menus]);

  const groupedMenus = useMemo(() => {
    const map = new Map<string, MenuItem[]>();
    for (const item of menus) {
      if (selectedCategory !== "ALL" && item.category !== selectedCategory) {
        continue;
      }
      const cat = item.category || "Menu Utama";
      const list = map.get(cat) ?? [];
      list.push(item);
      map.set(cat, list);
    }
    return Array.from(map.entries());
  }, [menus, selectedCategory]);

  const cartItems = useMemo(() => {
    const menuMap = new Map<number, MenuItem>(menus.map((m) => [m.id, m]));
    return Object.entries(cart)
      .map(([idStr, qty]) => {
        const menu = menuMap.get(Number(idStr));
        if (!menu || menu.is_sold_out || qty <= 0) return null;
        return { menu, quantity: qty, lineTotal: menu.price * qty };
      })
      .filter(
        (row): row is { menu: MenuItem; quantity: number; lineTotal: number } =>
          row !== null
      );
  }, [cart, menus]);

  const totalQty = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.quantity, 0),
    [cartItems]
  );

  const subtotal = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.lineTotal, 0),
    [cartItems]
  );

  function updateCartQty(menuId: number, delta: number) {
    if (delta > 0) {
      const targetMenu = menus.find((m) => m.id === menuId);
      if (targetMenu?.is_sold_out) {
        showToast(
          `Maaf, "${targetMenu.name}" sedang Sold Out.`,
          "error"
        );
        return;
      }
    }
    setCart((prev) => {
      const current = prev[menuId] ?? 0;
      const next = Math.max(0, current + delta);
      if (next === 0) {
        const copy = { ...prev };
        delete copy[menuId];
        return copy;
      }
      return { ...prev, [menuId]: next };
    });
    setFieldErrors((prev) => {
      if (!prev.items) return prev;
      const copy = { ...prev };
      delete copy.items;
      return copy;
    });
  }

  function clearFieldError(key: string) {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
  }

  function scrollToCheckout() {
    const el = document.getElementById("form-pesan");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function handleSubmitOrder(e: React.FormEvent) {
    e.preventDefault();

    const errors: Record<string, string> = {};
    const missing: string[] = [];

    if (cartItems.length === 0) {
      errors.items = "Pilih minimal 1 menu di daftar sebelah kiri.";
      missing.push("Pilih Menu");
    }
    if (!customerName.trim()) {
      errors.customer_name = "Nama pemesan wajib diisi.";
      missing.push("Nama Lengkap");
    }
    if (!customerPhone.trim()) {
      errors.customer_phone = "Nomor WhatsApp wajib diisi.";
      missing.push("Nomor WhatsApp");
    }
    if (!deliveryDate) {
      errors.delivery_date = "Tanggal pengiriman wajib dipilih.";
      missing.push("Tanggal Pengiriman");
    }
    if (!deliveryAddress.trim()) {
      errors.delivery_address = "Alamat pengiriman wajib diisi.";
      missing.push("Alamat Pengiriman");
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      showToast(`Mohon lengkapi: ${missing.join(", ")}.`, "error");
      const firstKey = Object.keys(errors)[0];
      if (firstKey === "items") {
        document
          .getElementById("katalog-menu")
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      } else {
        const inputEl = document.getElementById(`public-field-${firstKey}`);
        if (inputEl) {
          inputEl.scrollIntoView({ behavior: "smooth", block: "center" });
          inputEl.focus();
        }
      }
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/public/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer_name: customerName.trim(),
          customer_phone: customerPhone.trim(),
          delivery_date: deliveryDate,
          delivery_area: deliveryArea.trim() || null,
          delivery_address: deliveryAddress.trim(),
          recipients: hasRecipient
            ? recipients.map(({ name, phone, address, note }) => ({
                name,
                phone,
                address,
                note,
              }))
            : [],
          notes: notes.trim(),
          items: cartItems.map((c) => ({
            menu_id: c.menu.id,
            quantity: c.quantity,
          })),
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data?.error || "Gagal mengirim pesanan.", "error");
        return;
      }

      setSubmittedOrder(data.order as SubmittedOrderConfirmation);
      setCart({});
      setFieldErrors({});
      showToast("Pesanan Anda berhasil dicatat! Silakan konfirmasi via WhatsApp.");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      showToast("Gagal terhubung ke server. Coba lagi sebentar.", "error");
    } finally {
      setSubmitting(false);
    }
  }

  function buildCustomerWaText(order: SubmittedOrderConfirmation): string {
    const itemsList = order.order_items
      .map(
        (item) =>
          `• ${item.quantity}x ${item.description} (${formatInvoiceRupiah(item.line_total)})`
      )
      .join("\n");

    const recList =
      order.recipients && order.recipients.length > 0
        ? order.recipients
        : parseRecipients(order.recipient_name, order.recipient_phone);

    const recipientLine =
      recList.length > 0
        ? `\n🎁 *Data Penerima (${recList.length}):*\n${formatRecipientsPlainText(recList)}`
        : "";

    return `Halo Admin *Oni Homemade* 🌸
Saya sudah input pesanan melalui website dengan detail berikut:

🧾 *No. Pesanan:* ${order.invoice_number}
👤 *Nama:* ${order.customer_name}
📱 *No. HP:* ${order.customer_phone}
📅 *Tanggal Pengiriman:* ${formatDateId(order.delivery_date, true)}
📍 *Alamat:* ${order.delivery_address}${recipientLine}

🍽️ *Daftar Pesanan:*
${itemsList}

*Subtotal Menu:* ${formatInvoiceRupiah(order.subtotal)}
_(Mohon info total ongkos kirim & Invoice resmi, serta bukti pengiriman saat hari H ya Kak!)_`;
  }

  async function handleCopySummary() {
    if (!submittedOrder) return;
    try {
      await navigator.clipboard.writeText(buildCustomerWaText(submittedOrder));
      setCopiedSummary(true);
      showToast("Ringkasan pesanan disalin!");
      setTimeout(() => setCopiedSummary(false), 2200);
    } catch {
      showToast("Gagal menyalin ringkasan.", "error");
    }
  }

  function handleResetOrderFlow() {
    setSubmittedOrder(null);
    setCustomerName("");
    setCustomerPhone("");
    setDeliveryDate("");
    setDeliveryArea("");
    setDeliveryAddress("");
    setHasRecipient(false);
    setRecipients([]);
    setNotes("");
  }

  return (
    <div className="min-h-screen overflow-x-clip bg-[#FAF8F5] text-[#1F1A17]">
      <ToastContainer toasts={toasts} onDismiss={dismiss} />

      {/* Top Sticky Navigation */}
      <header className="sticky top-0 z-30 border-b border-[#E5DED4] bg-[#FAF8F5]/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <Link href="/" className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <BrandLogo variant="medallion" size="sm" className="shrink-0" />
            <div className="min-w-0">
              <p className="truncate font-brand text-lg font-semibold leading-none text-[#7B1E26] sm:text-xl">
                {BRAND.name}
              </p>
              <p className="mt-0.5 truncate text-[11px] font-medium text-[#6B5F58]">
                {BRAND.instagram}
                <span className="hidden sm:inline"> · {BRAND.whatsapp}</span>
              </p>
            </div>
          </Link>

          <div className="flex shrink-0 items-center gap-2">
            {totalQty > 0 && !submittedOrder && (
              <button
                type="button"
                onClick={scrollToCheckout}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#7B1E26] px-2.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#5C151B] sm:px-3"
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                <span>{totalQty} Item</span>
                <span className="hidden sm:inline">
                  · {formatRupiah(subtotal)}
                </span>
              </button>
            )}

            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5DED4] bg-white px-2.5 py-2 text-xs font-semibold text-[#5C4E46] transition hover:border-[#7B1E26]/35 hover:text-[#7B1E26] sm:px-3"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>Admin</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      {submittedOrder ? (
        /* Order Confirmation View */
        <section className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
          <div className="rounded-3xl border border-[#2F5229]/30 bg-white p-6 shadow-lg sm:p-8">
            <div className="flex flex-col items-center text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <p className="mt-4 font-mono text-xs font-bold text-[#7B1E26]">
                {submittedOrder.invoice_number}
              </p>
              <h1 className="mt-1 font-brand text-3xl font-semibold text-[#1F1A17]">
                Pesanan Anda Berhasil Dicatat!
              </h1>
              <p className="mt-2 max-w-md text-sm text-[#5C4E46]">
                Pesanan sudah masuk ke sistem Admin Oni Homemade. Lanjutkan ke WhatsApp kami untuk konfirmasi ongkos kirim, pembayaran, dan menerima{" "}
                <span className="font-semibold text-[#2F5229]">
                  foto bukti pengiriman
                </span>{" "}
                pada hari pengantaran.
              </p>
            </div>

            <div className="mt-6 space-y-3 rounded-2xl border border-[#E5DED4] bg-[#FAF8F5] p-4 text-sm">
              <div className="flex flex-wrap justify-between gap-2 border-b border-[#E5DED4] pb-2.5">
                <div>
                  <p className="text-xs text-[#6B5F58]">Pemesan</p>
                  <p className="font-semibold">
                    {submittedOrder.customer_name} ({submittedOrder.customer_phone})
                  </p>
                </div>
                <div className="text-left sm:text-right">
                  <p className="text-xs text-[#6B5F58]">Jadwal Kirim</p>
                  <p className="font-semibold text-[#7B1E26]">
                    {formatDateId(submittedOrder.delivery_date, true)}
                  </p>
                </div>
              </div>

              <div className="text-xs text-[#5C4E46]">
                <p>
                  <span className="font-semibold text-[#1F1A17]">Alamat:</span>{" "}
                  {submittedOrder.delivery_address}
                </p>
                {(() => {
                  const recList =
                    submittedOrder.recipients &&
                    submittedOrder.recipients.length > 0
                      ? submittedOrder.recipients
                      : parseRecipients(
                          submittedOrder.recipient_name,
                          submittedOrder.recipient_phone
                        );
                  if (recList.length === 0) return null;
                  return (
                    <div className="mt-1.5 space-y-1 rounded-xl bg-white/80 p-2.5">
                      <p className="font-semibold text-[#7B1E26]">
                        🎁 Data Penerima ({recList.length}):
                      </p>
                      {recList.map((r, i) => (
                        <p key={i} className="text-[11px] text-[#3D332D]">
                          {recList.length > 1 ? `${i + 1}. ` : ""}
                          <strong>{r.name}</strong>
                          {r.phone ? ` (${r.phone})` : ""}
                          {r.address ? ` — ${r.address}` : ""}
                          {r.note ? ` · Ucapan: "${r.note}"` : ""}
                        </p>
                      ))}
                    </div>
                  );
                })()}
              </div>

              <ul className="divide-y divide-[#E5DED4] border-t border-[#E5DED4] pt-2 text-xs">
                {submittedOrder.order_items.map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-center justify-between py-1.5"
                  >
                    <span>
                      <strong className="text-[#7B1E26]">{item.quantity}x</strong>{" "}
                      {item.description}
                    </span>
                    <span className="font-semibold">
                      {formatInvoiceRupiah(item.line_total)}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="flex items-center justify-between border-t border-dashed border-[#D6CBC0] pt-2.5 text-sm font-bold">
                <span>Subtotal Menu (Belum Termasuk Ongkir)</span>
                <span className="text-base text-[#7B1E26]">
                  {formatInvoiceRupiah(submittedOrder.subtotal)}
                </span>
              </div>
            </div>

            <div className="mt-4 rounded-2xl border border-[#E5DED4] bg-[#F5EFE4]/70 p-4 text-xs text-[#3D332D]">
              <p className="font-bold italic">{BRAND.defaultPaymentTerms}</p>
              <p className="mt-1 font-bold">{BRAND.defaultBankInfo}</p>
            </div>

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              <a
                href={`https://wa.me/${BRAND.whatsappNumeric}?text=${encodeURIComponent(
                  buildCustomerWaText(submittedOrder)
                )}`}
                target="_blank"
                rel="noreferrer"
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#1EBE5D]"
              >
                <MessageCircle className="h-4 w-4" />
                Konfirmasi & Pantau Bukti Kirim via WA
              </a>

              <button
                type="button"
                onClick={handleCopySummary}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E5DED4] bg-white px-4 py-3 text-xs font-semibold text-[#1F1A17] hover:bg-[#FAF8F5]"
              >
                {copiedSummary ? (
                  <Check className="h-4 w-4 text-emerald-600" />
                ) : (
                  <ClipboardCopy className="h-4 w-4" />
                )}
                {copiedSummary ? "Disalin!" : "Salin Ringkasan"}
              </button>
            </div>

            <div className="mt-4 text-center">
              <button
                type="button"
                onClick={handleResetOrderFlow}
                className="text-xs font-semibold text-[#7B1E26] hover:underline"
              >
                Buat Pesanan Baru Lagi
              </button>
            </div>
          </div>
        </section>
      ) : (
        <>
          {/* Hero Banner */}
          <section className="relative overflow-hidden border-b border-[#E5DED4] bg-gradient-to-b from-[#F5EFE4]/80 to-[#FAF8F5] py-10 sm:py-12">
            <div className="mx-auto flex max-w-6xl flex-col items-center px-4 text-center sm:px-6">
              <div className="flex w-full max-w-sm items-center justify-center gap-3">
                <div className="h-[1px] flex-1 bg-[#2F5229]/40" />
                <Sparkles className="h-3.5 w-3.5 text-[#2F5229]" />
                <BrandLogo variant="medallion" size="lg" />
                <Sparkles className="h-3.5 w-3.5 text-[#2F5229]" />
                <div className="h-[1px] flex-1 bg-[#2F5229]/40" />
              </div>

              <h1 className="mt-4 font-brand text-3xl font-bold tracking-wide text-[#7B1E26] uppercase sm:text-5xl">
                Homemade Menu
              </h1>
              <p className="mt-1.5 font-brand text-lg font-semibold text-[#2F5229] sm:text-xl">
                Cita Rasa Rumahan Istimewa, Dibuat Segar untuk Momen Spesial Anda
              </p>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#5C4E46]">
                Setiap sajian Oni Homemade diracik dari bahan pilihan berkualitas dan dibuat segar sesuai pesanan — cocok untuk santapan keluarga, hantaran, hingga hampers spesial bagi orang terkasih.
              </p>

              <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5 text-xs font-semibold">
                <span className="rounded-full border border-[#7B1E26]/25 bg-white px-3.5 py-1.5 text-[#7B1E26]">
                  * Pre-Order Maksimal H-{BRAND.preOrderLeadDays} Pemesanan *
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2F5229]/25 bg-white px-3.5 py-1.5 text-[#2F5229]">
                  <Truck className="h-3.5 w-3.5" />
                  Ongkir ditanggung pembeli · Bukti kirim dikirim via WA
                </span>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                <a
                  href="#katalog-menu"
                  className="rounded-full bg-[#2F5229] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#233F1F]"
                >
                  Pilih Menu & Pesan Sekarang
                </a>
                <button
                  type="button"
                  onClick={() =>
                    setLightboxImage({
                      src: "/images/christmas-menu.jpg",
                      title: "Oni Homemade — Katalog Menu",
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#7B1E26]/30 bg-white px-4 py-2.5 text-xs font-semibold text-[#7B1E26] hover:bg-[#F5EFE4]"
                >
                  <ImageIcon className="h-3.5 w-3.5" />
                  Lihat Poster Menu
                </button>
                <a
                  href={`https://wa.me/${BRAND.whatsappNumeric}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#E5DED4] bg-white px-4 py-2.5 text-xs font-semibold text-[#1F1A17] hover:bg-[#F5EFE4]"
                >
                  <MessageCircle className="h-3.5 w-3.5 text-[#25D366]" />
                  Chat WA {BRAND.whatsapp}
                </a>
              </div>
            </div>
          </section>

          {/* Menu Catalog + Order Form Grid */}
          <section
            id="katalog-menu"
            className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-10"
          >
            <div className="grid gap-8 lg:grid-cols-12">
              {/* Left: Flyer-Inspired Interactive Menu List */}
              <div className="space-y-5 lg:col-span-7">
                <div className="flex flex-wrap items-center gap-1.5">
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                        selectedCategory === cat
                          ? "bg-[#7B1E26] text-white shadow-xs"
                          : "border border-[#E5DED4] bg-white text-[#5C4E46] hover:bg-[#F5EFE4]"
                      }`}
                    >
                      {cat === "ALL" ? "Semua Menu" : cat}
                    </button>
                  ))}
                </div>

                {fieldErrors.items && (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700">
                    {fieldErrors.items}
                  </div>
                )}

                {groupedMenus.length === 0 ? (
                  <div className="rounded-3xl border border-[#E5DED4] bg-white p-8 text-center text-sm text-[#6B5F58]">
                    Menu belum tersedia saat ini. Silakan hubungi WhatsApp kami di{" "}
                    {BRAND.whatsapp}.
                  </div>
                ) : (
                  <div className="space-y-5">
                    {groupedMenus.map(
                      ([categoryName, categoryItems], catIdx) => {
                        const primaryPhoto =
                          categoryItems.find((i) => i.image_url)?.image_url ||
                          "";
                        const allCategorySoldOut =
                          categoryItems.length > 0 &&
                          categoryItems.every((i) => Boolean(i.is_sold_out));
                        const photoRight = catIdx % 2 === 1;

                        return (
                          <div
                            key={categoryName}
                            className="rounded-[24px] border-2 border-[#2F5229]/75 bg-[#F5EFE4]/75 p-4 shadow-xs sm:rounded-[28px] sm:px-7 sm:py-6"
                          >
                            <div
                              className={`flex flex-col items-center gap-5 sm:items-start ${
                                primaryPhoto
                                  ? photoRight
                                    ? "sm:flex-row-reverse"
                                    : "sm:flex-row"
                                  : ""
                              }`}
                            >
                              {primaryPhoto && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setLightboxImage({
                                      src: primaryPhoto,
                                      title: categoryName,
                                    })
                                  }
                                  title={`Perbesar foto ${categoryName}`}
                                  className="group relative h-28 w-28 shrink-0 overflow-hidden rounded-full border-[3px] border-[#2F5229] bg-white shadow-md transition hover:scale-[1.03] sm:mt-1 sm:h-34 sm:w-34"
                                >
                                  <img
                                    src={primaryPhoto}
                                    alt={categoryName}
                                    className={`h-full w-full scale-105 object-cover ${
                                      allCategorySoldOut ? "opacity-60 grayscale-[30%]" : ""
                                    }`}
                                  />
                                  {allCategorySoldOut && (
                                    <span className="absolute inset-x-2 bottom-2 rounded-full bg-red-600/95 px-2 py-0.5 text-center text-[10px] font-extrabold tracking-wide text-white shadow">
                                      SOLD OUT
                                    </span>
                                  )}
                                </button>
                              )}

                              <div className="w-full min-w-0 flex-1">
                                <h2 className="border-b border-[#2F5229]/20 pb-2 text-center font-brand text-2xl font-bold text-[#7B1E26] sm:text-left sm:text-[28px]">
                                  {categoryName}
                                </h2>

                                <div className="mt-2 divide-y divide-[#2F5229]/15">
                                  {categoryItems.map((menu) => {
                                    const qty = cart[menu.id] ?? 0;
                                    const isSoldOut = Boolean(menu.is_sold_out);
                                    const hasDistinctItemPhoto =
                                      Boolean(menu.image_url) &&
                                      menu.image_url !== primaryPhoto;

                                    return (
                                      <div
                                        key={menu.id}
                                        className={`flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between ${
                                          isSoldOut ? "opacity-75" : ""
                                        }`}
                                      >
                                        <div className="flex min-w-0 flex-1 items-center gap-3">
                                          {hasDistinctItemPhoto && (
                                            <button
                                              type="button"
                                              onClick={() =>
                                                setLightboxImage({
                                                  src: menu.image_url!,
                                                  title: menu.name,
                                                })
                                              }
                                              className="h-12 w-12 shrink-0 overflow-hidden rounded-full border-2 border-[#2F5229]/70 bg-white"
                                            >
                                              <img
                                                src={menu.image_url}
                                                alt={menu.name}
                                                className={`h-full w-full scale-105 object-cover ${
                                                  isSoldOut ? "opacity-60 grayscale-[35%]" : ""
                                                }`}
                                              />
                                            </button>
                                          )}
                                          <div className="min-w-0 flex-1">
                                            <div className="flex flex-wrap items-center gap-2">
                                              <span className="text-sm font-bold text-[#1F1A17] sm:text-base">
                                                {menu.name}
                                              </span>
                                              {menu.variant && (
                                                <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-medium italic text-[#5C4E46] ring-1 ring-[#E5DED4]">
                                                  ({menu.variant})
                                                </span>
                                              )}
                                              {isSoldOut && (
                                                <span className="rounded-full bg-red-600 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide text-white shadow-xs">
                                                  SOLD OUT
                                                </span>
                                              )}
                                            </div>
                                            {menu.description && (
                                              <p className="mt-0.5 text-xs text-[#6B5F58]">
                                                {menu.description}
                                              </p>
                                            )}
                                          </div>
                                        </div>

                                        <div className="flex items-center justify-between gap-3 sm:justify-end">
                                          <div className="text-left sm:text-right">
                                            <span
                                              className={`text-base font-extrabold ${
                                                isSoldOut
                                                  ? "text-[#8C7E75] line-through"
                                                  : "text-[#7B1E26]"
                                              }`}
                                            >
                                              {formatShortPrice(menu.price)}
                                            </span>
                                            <p
                                              className={`text-[11px] font-medium text-[#6B5F58] ${
                                                isSoldOut ? "line-through" : ""
                                              }`}
                                            >
                                              {formatRupiah(menu.price)}
                                            </p>
                                          </div>

                                          {isSoldOut ? (
                                            <button
                                              type="button"
                                              disabled
                                              className="inline-flex cursor-not-allowed items-center rounded-full border border-red-200 bg-red-50 px-3.5 py-1.5 text-xs font-bold text-red-700"
                                            >
                                              Sold Out
                                            </button>
                                          ) : qty === 0 ? (
                                            <button
                                              type="button"
                                              onClick={() =>
                                                updateCartQty(menu.id, 1)
                                              }
                                              className="inline-flex items-center gap-1 rounded-full bg-[#2F5229] px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#233F1F]"
                                            >
                                              <Plus className="h-3.5 w-3.5" />
                                              Pesan
                                            </button>
                                          ) : (
                                            <div className="inline-flex items-center gap-2 rounded-full border border-[#7B1E26]/30 bg-white px-2 py-1 shadow-xs">
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  updateCartQty(menu.id, -1)
                                                }
                                                className="flex h-6 w-6 items-center justify-center rounded-full bg-[#FAF8F5] text-[#7B1E26] hover:bg-[#7B1E26] hover:text-white"
                                                aria-label={`Kurangi ${menu.name}`}
                                              >
                                                <Minus className="h-3.5 w-3.5" />
                                              </button>
                                              <span className="min-w-[18px] text-center text-xs font-bold text-[#1F1A17]">
                                                {qty}
                                              </span>
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  updateCartQty(menu.id, 1)
                                                }
                                                className="flex h-6 w-6 items-center justify-center rounded-full bg-[#7B1E26] text-white hover:bg-[#5C151B]"
                                                aria-label={`Tambah ${menu.name}`}
                                              >
                                                <Plus className="h-3.5 w-3.5" />
                                              </button>
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      }
                    )}
                  </div>
                )}
              </div>

              {/* Right: Cart & Customer Order Form */}
              <div id="form-pesan" className="lg:col-span-5">
                <form
                  onSubmit={handleSubmitOrder}
                  className="sticky top-20 space-y-5 rounded-3xl border border-[#E5DED4] bg-white p-5 shadow-sm sm:p-6"
                >
                  <div className="flex items-center justify-between border-b border-[#E5DED4] pb-3.5">
                    <div>
                      <h2 className="font-brand text-2xl font-bold text-[#7B1E26]">
                        Form Pemesanan
                      </h2>
                      <p className="text-xs text-[#6B5F58]">
                        Pesanan langsung tercatat ke Admin Oni Homemade
                      </p>
                    </div>
                    <span className="rounded-full bg-[#F5EFE4] px-3 py-1 text-xs font-bold text-[#7B1E26]">
                      {totalQty} Item
                    </span>
                  </div>

                  {/* Selected Cart Items */}
                  {cartItems.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-[#D6CBC0] bg-[#FAF8F5] p-4 text-center text-xs text-[#6B5F58]">
                      Belum ada menu dipilih. Klik tombol{" "}
                      <span className="font-bold text-[#2F5229]">+ Pesan</span>{" "}
                      pada daftar menu untuk memulai.
                    </div>
                  ) : (
                    <div className="space-y-2 rounded-2xl bg-[#FAF8F5] p-3.5">
                      {cartItems.map(({ menu, quantity, lineTotal }) => (
                        <div
                          key={menu.id}
                          className="flex items-center justify-between gap-2.5 text-xs"
                        >
                          {menu.image_url && (
                            <img
                              src={menu.image_url}
                              alt={menu.name}
                              className="h-9 w-9 shrink-0 rounded-full border border-[#2F5229]/40 object-cover"
                            />
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-semibold text-[#1F1A17]">
                              {quantity}x {menu.name}
                            </p>
                            <p className="text-[11px] text-[#6B5F58]">
                              @ {formatRupiah(menu.price)}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-[#7B1E26]">
                              {formatRupiah(lineTotal)}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateCartQty(menu.id, -quantity)}
                              className="rounded p-1 text-[#8C7E75] hover:bg-red-50 hover:text-red-600"
                              title="Hapus dari keranjang"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}

                      <div className="mt-2 flex items-center justify-between border-t border-[#E5DED4] pt-2.5 text-sm font-bold">
                        <span>Subtotal Menu</span>
                        <span className="text-[#7B1E26]">
                          {formatRupiah(subtotal)}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#6B5F58]">
                        * Ongkos kirim ditanggung pembeli & diinfokan pada Invoice resmi.
                      </p>
                    </div>
                  )}

                  {/* Customer Details */}
                  <div className="space-y-3">
                    <div>
                      <label
                        htmlFor="public-field-customer_name"
                        className="mb-1 block text-xs font-semibold text-[#3D332D]"
                      >
                        Nama Lengkap <span className="text-red-600">*</span>
                      </label>
                      <input
                        id="public-field-customer_name"
                        type="text"
                        value={customerName}
                        onChange={(e) => {
                          setCustomerName(e.target.value);
                          clearFieldError("customer_name");
                        }}
                        placeholder="cth: Ibu Clarissa"
                        className={`w-full rounded-xl border px-3.5 py-2 text-sm focus:bg-white focus:outline-none ${
                          fieldErrors.customer_name
                            ? "border-red-400 bg-red-50/40"
                            : "border-[#E5DED4] bg-[#FAF8F5] focus:border-[#7B1E26]"
                        }`}
                      />
                      {fieldErrors.customer_name && (
                        <p className="mt-1 text-[11px] font-medium text-red-600">
                          {fieldErrors.customer_name}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="public-field-customer_phone"
                        className="mb-1 block text-xs font-semibold text-[#3D332D]"
                      >
                        Nomor WhatsApp <span className="text-red-600">*</span>
                      </label>
                      <input
                        id="public-field-customer_phone"
                        type="text"
                        value={customerPhone}
                        onChange={(e) => {
                          setCustomerPhone(e.target.value);
                          clearFieldError("customer_phone");
                        }}
                        placeholder="cth: 0812-8899-7766"
                        className={`w-full rounded-xl border px-3.5 py-2 text-sm focus:bg-white focus:outline-none ${
                          fieldErrors.customer_phone
                            ? "border-red-400 bg-red-50/40"
                            : "border-[#E5DED4] bg-[#FAF8F5] focus:border-[#7B1E26]"
                        }`}
                      />
                      {fieldErrors.customer_phone && (
                        <p className="mt-1 text-[11px] font-medium text-red-600">
                          {fieldErrors.customer_phone}
                        </p>
                      )}
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="public-field-delivery_date"
                          className="mb-1 block text-xs font-semibold text-[#3D332D]"
                        >
                          Tanggal Pengiriman{" "}
                          <span className="text-red-600">*</span>
                        </label>
                        <input
                          id="public-field-delivery_date"
                          type="date"
                          value={deliveryDate}
                          onChange={(e) => {
                            setDeliveryDate(e.target.value);
                            clearFieldError("delivery_date");
                          }}
                          className={`w-full min-w-0 max-w-full appearance-none rounded-xl border px-3 py-2 text-sm focus:bg-white focus:outline-none ${
                            fieldErrors.delivery_date
                              ? "border-red-400 bg-red-50/40"
                              : "border-[#E5DED4] bg-[#FAF8F5] focus:border-[#7B1E26]"
                          }`}
                        />
                        {fieldErrors.delivery_date && (
                          <p className="mt-1 text-[11px] font-medium text-red-600">
                            {fieldErrors.delivery_date}
                          </p>
                        )}
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-semibold text-[#3D332D]">
                          Area Kirim
                        </label>
                        <input
                          type="text"
                          value={deliveryArea}
                          onChange={(e) => setDeliveryArea(e.target.value)}
                          placeholder="cth: Pondok Indah"
                          className="w-full rounded-xl border border-[#E5DED4] bg-[#FAF8F5] px-3 py-2 text-sm focus:border-[#7B1E26] focus:bg-white focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="public-field-delivery_address"
                        className="mb-1 block text-xs font-semibold text-[#3D332D]"
                      >
                        Alamat Pengiriman Lengkap{" "}
                        <span className="text-red-600">*</span>
                      </label>
                      <textarea
                        id="public-field-delivery_address"
                        rows={2}
                        value={deliveryAddress}
                        onChange={(e) => {
                          setDeliveryAddress(e.target.value);
                          clearFieldError("delivery_address");
                        }}
                        placeholder="Jalan, nomor rumah, patokan, atau nama gedung..."
                        className={`w-full rounded-xl border px-3.5 py-2 text-sm focus:bg-white focus:outline-none ${
                          fieldErrors.delivery_address
                            ? "border-red-400 bg-red-50/40"
                            : "border-[#E5DED4] bg-[#FAF8F5] focus:border-[#7B1E26]"
                        }`}
                      />
                      {fieldErrors.delivery_address && (
                        <p className="mt-1 text-[11px] font-medium text-red-600">
                          {fieldErrors.delivery_address}
                        </p>
                      )}
                    </div>

                    {/* Optional Multi-Recipient Section */}
                    <div className="rounded-2xl border border-[#E5DED4] bg-[#FAF8F5]/70 p-3">
                      <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#5C151B]">
                        <input
                          type="checkbox"
                          checked={hasRecipient}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setHasRecipient(checked);
                            if (checked && recipients.length === 0) {
                              setRecipients([makeRecipientRow()]);
                            }
                          }}
                          className="h-4 w-4 accent-[#7B1E26]"
                        />
                        <Gift className="h-3.5 w-3.5" />
                        Dikirim untuk orang lain? (Bisa isi beberapa penerima)
                      </label>

                      {hasRecipient && (
                        <div className="mt-3 space-y-2.5">
                          {recipients.map((rec, idx) => (
                            <div
                              key={rec.localId}
                              className="space-y-2 rounded-xl border border-[#E5DED4] bg-white p-2.5"
                            >
                              <div className="flex items-center justify-between">
                                <span className="text-[11px] font-bold text-[#7B1E26]">
                                  Penerima #{idx + 1}
                                </span>
                                {recipients.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setRecipients((prev) =>
                                        prev.filter(
                                          (r) => r.localId !== rec.localId
                                        )
                                      )
                                    }
                                    className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold text-red-600 hover:bg-red-50"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                    Hapus
                                  </button>
                                )}
                              </div>

                              <div className="grid gap-2 sm:grid-cols-2">
                                <input
                                  type="text"
                                  value={rec.name}
                                  onChange={(e) =>
                                    setRecipients((prev) =>
                                      prev.map((r) =>
                                        r.localId === rec.localId
                                          ? { ...r, name: e.target.value }
                                          : r
                                      )
                                    )
                                  }
                                  placeholder="Nama Penerima"
                                  className="w-full rounded-lg border border-[#E5DED4] bg-[#FAF8F5] px-2.5 py-1.5 text-xs focus:border-[#7B1E26] focus:bg-white focus:outline-none"
                                />
                                <input
                                  type="text"
                                  value={rec.phone}
                                  onChange={(e) =>
                                    setRecipients((prev) =>
                                      prev.map((r) =>
                                        r.localId === rec.localId
                                          ? { ...r, phone: e.target.value }
                                          : r
                                      )
                                    )
                                  }
                                  placeholder="No. HP Penerima"
                                  className="w-full rounded-lg border border-[#E5DED4] bg-[#FAF8F5] px-2.5 py-1.5 text-xs focus:border-[#7B1E26] focus:bg-white focus:outline-none"
                                />
                              </div>

                              <input
                                type="text"
                                value={rec.address || ""}
                                onChange={(e) =>
                                  setRecipients((prev) =>
                                    prev.map((r) =>
                                      r.localId === rec.localId
                                        ? { ...r, address: e.target.value }
                                        : r
                                    )
                                  )
                                }
                                placeholder="Alamat khusus penerima (opsional jika beda)"
                                className="w-full rounded-lg border border-[#E5DED4] bg-[#FAF8F5] px-2.5 py-1.5 text-xs focus:border-[#7B1E26] focus:bg-white focus:outline-none"
                              />
                              <input
                                type="text"
                                value={rec.note || ""}
                                onChange={(e) =>
                                  setRecipients((prev) =>
                                    prev.map((r) =>
                                      r.localId === rec.localId
                                        ? { ...r, note: e.target.value }
                                        : r
                                    )
                                  )
                                }
                                placeholder="Isi kartu ucapan / catatan untuk penerima (opsional)"
                                className="w-full rounded-lg border border-[#E5DED4] bg-[#FAF8F5] px-2.5 py-1.5 text-xs focus:border-[#7B1E26] focus:bg-white focus:outline-none"
                              />
                            </div>
                          ))}

                          <button
                            type="button"
                            onClick={() =>
                              setRecipients((prev) => [
                                ...prev,
                                makeRecipientRow(),
                              ])
                            }
                            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#7B1E26]/40 bg-white py-2 text-xs font-semibold text-[#7B1E26] transition hover:bg-[#F5EFE4]"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            Tambah Penerima Lain
                          </button>
                        </div>
                      )}
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#3D332D]">
                        Catatan / Request Tambahan
                      </label>
                      <input
                        type="text"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="cth: Tambah kartu ucapan, kirim pagi..."
                        className="w-full rounded-xl border border-[#E5DED4] bg-[#FAF8F5] px-3.5 py-2 text-xs focus:border-[#7B1E26] focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#7B1E26] px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#5C151B] disabled:opacity-60"
                  >
                    <ShoppingBag className="h-4 w-4" />
                    {submitting ? "Mengirim Pesanan..." : "Kirim Pesanan Sekarang"}
                  </button>
                </form>
              </div>
            </div>
          </section>
        </>
      )}

      {/* Photo / Flyer Lightbox Modal */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setLightboxImage(null)}
        >
          <div
            className="relative max-h-[90vh] max-w-xl overflow-hidden rounded-2xl bg-white p-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 flex items-center justify-between px-1">
              <p className="font-brand text-lg font-bold text-[#7B1E26]">
                {lightboxImage.title}
              </p>
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                className="rounded-lg p-1 text-[#5C4E46] hover:bg-[#FAF8F5]"
                aria-label="Tutup foto"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <img
              src={lightboxImage.src}
              alt={lightboxImage.title}
              className="max-h-[78vh] w-full rounded-xl object-contain"
            />
          </div>
        </div>
      )}

      {/* Sticky Mobile Bottom Cart Bar */}
      {totalQty > 0 && !submittedOrder && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E5DED4] bg-white/95 px-4 py-2.5 shadow-[0_-4px_16px_rgba(0,0,0,0.06)] backdrop-blur lg:hidden">
          <button
            type="button"
            onClick={scrollToCheckout}
            className="flex w-full items-center justify-between rounded-xl bg-[#7B1E26] px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#5C151B]"
          >
            <span className="inline-flex items-center gap-2">
              <ShoppingBag className="h-4 w-4" />
              {totalQty} Item Dipilih · Isi Form Pesanan
            </span>
            <span>{formatRupiah(subtotal)} →</span>
          </button>
        </div>
      )}

      {/* Footer */}
      <footer
        className={`border-t border-[#E5DED4] bg-[#F5EFE4]/60 py-6 text-center text-xs text-[#5C4E46] ${
          totalQty > 0 && !submittedOrder ? "pb-20 lg:pb-6" : ""
        }`}
      >
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-4 px-4">
          <span className="font-brand text-base font-bold text-[#7B1E26]">
            {BRAND.name}
          </span>
          <span className="inline-flex items-center gap-1">
            <AtSign className="h-3.5 w-3.5" />
            {BRAND.instagram}
          </span>
          <span className="inline-flex items-center gap-1">
            <MessageCircle className="h-3.5 w-3.5 text-[#25D366]" />
            {BRAND.whatsapp}
          </span>
        </div>
      </footer>
    </div>
  );
}
