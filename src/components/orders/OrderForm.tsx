"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  FileText,
  Gift,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Wand2,
} from "lucide-react";
import {
  DELIVERY_STATUS_OPTIONS,
  PAYMENT_STATUS_OPTIONS,
} from "@/lib/constants";
import { formatRupiah, getJakartaTodayIso } from "@/lib/format";
import { parseRecipients } from "@/lib/recipients";
import { parseWhatsAppOrder } from "@/lib/wa-parser";
import type {
  DeliveryStatus,
  MenuItem,
  OrderRecipient,
  OrderWithItems,
  PaymentStatus,
} from "@/types/database";
import { ToastContainer, useToast } from "@/components/ui/Toast";

interface FormItemRow {
  localId: string;
  menu_id: number | null;
  description: string;
  quantity: number;
  unit_price: number;
}

const SAMPLE_WA_REPLY = `Nama: Ibu Clarissa Wijaya
Nomor Telepon: 0812-8899-7766
Jenis Pesanan:
2x 2 pcs Whole Rosemary Chicken (with Garnish)
1x Lapis Legit Prunes (20x20)
Tanggal Pengiriman: 24 Desember 2026
Alamat Pengiriman: Jl. Metro Pondok Indah No. 18, Kebayoran Lama, Jakarta Selatan

Nama Penerima: Bapak Hendra
Nomor Telepon Penerima: 0811-2233-4455`;

function makeRowId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function OrderForm({
  menus,
  initialOrder,
}: {
  menus: MenuItem[];
  initialOrder?: OrderWithItems;
}) {
  const router = useRouter();
  const { toasts, showToast, dismiss } = useToast();
  const isEditing = Boolean(initialOrder);

  const [waRawText, setWaRawText] = useState("");
  const [parseFeedback, setParseFeedback] = useState<{
    warnings: string[];
    matchedCount: number;
  } | null>(null);

  const [orderDate, setOrderDate] = useState(
    initialOrder?.order_date?.slice(0, 10) || getJakartaTodayIso()
  );
  const [deliveryDate, setDeliveryDate] = useState(
    initialOrder?.delivery_date?.slice(0, 10) || ""
  );
  const [customerName, setCustomerName] = useState(
    initialOrder?.customer_name || ""
  );
  const [customerPhone, setCustomerPhone] = useState(
    initialOrder?.customer_phone || ""
  );
  const [recipients, setRecipients] = useState<
    Array<OrderRecipient & { localId: string }>
  >(() =>
    parseRecipients(
      initialOrder?.recipient_name,
      initialOrder?.recipient_phone
    ).map((r) => ({ ...r, localId: makeRowId() }))
  );
  const [deliveryArea, setDeliveryArea] = useState(
    initialOrder?.delivery_area || ""
  );
  const [deliveryAddress, setDeliveryAddress] = useState(
    initialOrder?.delivery_address || ""
  );
  const [deliveryFee, setDeliveryFee] = useState<number>(
    initialOrder?.delivery_fee ?? 0
  );
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>(
    initialOrder?.payment_status || "BELUM_BAYAR"
  );
  const [deliveryStatus, setDeliveryStatus] = useState<DeliveryStatus>(
    initialOrder?.delivery_status || "BELUM_DIKIRIM"
  );
  const [notes, setNotes] = useState(initialOrder?.notes || "");

  const [items, setItems] = useState<FormItemRow[]>(() => {
    if (initialOrder?.order_items?.length) {
      return initialOrder.order_items.map((item) => ({
        localId: makeRowId(),
        menu_id: item.menu_id,
        description: item.description,
        quantity: item.quantity,
        unit_price: item.unit_price,
      }));
    }
    const defaultMenu = menus.find((m) => m.is_active) ?? menus[0];
    return [
      {
        localId: makeRowId(),
        menu_id: defaultMenu ? defaultMenu.id : null,
        description: defaultMenu ? defaultMenu.invoice_label : "",
        quantity: 1,
        unit_price: defaultMenu ? defaultMenu.price : 0,
      },
    ];
  });

  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  function clearFieldError(key: string) {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
  }

  const subtotal = useMemo(() => {
    return items.reduce(
      (sum, row) =>
        sum + Math.max(0, row.quantity || 0) * Math.max(0, row.unit_price || 0),
      0
    );
  }, [items]);

  const totalAmount = subtotal + Math.max(0, deliveryFee || 0);
  const dp50Amount = Math.round(totalAmount * 0.5);

  const activeMenus = useMemo(
    () => menus.filter((m) => m.is_active),
    [menus]
  );

  function handleParseWa() {
    if (!waRawText.trim()) {
      showToast("Tempel balasan WhatsApp customer terlebih dahulu.", "info");
      return;
    }

    const parsed = parseWhatsAppOrder(waRawText, menus);

    if (parsed.customerName) setCustomerName(parsed.customerName);
    if (parsed.customerPhone) setCustomerPhone(parsed.customerPhone);
    if (parsed.recipientName || parsed.recipientPhone) {
      setRecipients([
        {
          localId: makeRowId(),
          name: parsed.recipientName || "",
          phone: parsed.recipientPhone || "",
          address: "",
          note: "",
        },
      ]);
    }
    if (parsed.deliveryDate) setDeliveryDate(parsed.deliveryDate);
    if (parsed.deliveryAddress) setDeliveryAddress(parsed.deliveryAddress);
    if (parsed.deliveryArea) setDeliveryArea(parsed.deliveryArea);

    if (parsed.matchedItems.length > 0) {
      setItems(
        parsed.matchedItems.map((m) => ({
          localId: makeRowId(),
          menu_id: m.menu_id,
          description: m.description,
          quantity: m.quantity,
          unit_price: m.unit_price,
        }))
      );
    }

    setParseFeedback({
      warnings: parsed.warnings,
      matchedCount: parsed.matchedItems.filter((m) => m.menu_id !== null).length,
    });
    showToast("Teks balasan WA berhasil di-parse ke dalam form!");
  }

  function handleSelectMenu(localId: string, menuIdStr: string) {
    if (!menuIdStr) {
      setItems((prev) =>
        prev.map((row) =>
          row.localId === localId ? { ...row, menu_id: null } : row
        )
      );
      return;
    }
    const menuId = Number(menuIdStr);
    const chosen = menus.find((m) => m.id === menuId);
    if (!chosen) return;

    setItems((prev) =>
      prev.map((row) =>
        row.localId === localId
          ? {
              ...row,
              menu_id: chosen.id,
              description: chosen.invoice_label || chosen.name,
              unit_price: chosen.price,
            }
          : row
      )
    );
  }

  function handleUpdateRow(localId: string, patch: Partial<FormItemRow>) {
    setItems((prev) =>
      prev.map((row) => (row.localId === localId ? { ...row, ...patch } : row))
    );
  }

  function handleAddRow() {
    setItems((prev) => [
      ...prev,
      {
        localId: makeRowId(),
        menu_id: null,
        description: "",
        quantity: 1,
        unit_price: 0,
      },
    ]);
  }

  function handleRemoveRow(localId: string) {
    if (items.length <= 1) {
      showToast("Minimal harus ada 1 item pesanan.", "info");
      return;
    }
    setItems((prev) => prev.filter((row) => row.localId !== localId));
  }

  async function submitOrder(redirectToInvoice: boolean) {
    const errors: Record<string, string> = {};
    const missingLabels: string[] = [];

    if (!customerName.trim()) {
      errors.customer_name = "Nama pemesan wajib diisi.";
      missingLabels.push("Nama Pemesan");
    }
    if (!customerPhone.trim()) {
      errors.customer_phone = "Nomor telepon / WA wajib diisi.";
      missingLabels.push("Nomor Telepon / WA");
    }
    if (!deliveryDate) {
      errors.delivery_date = "Tanggal pengiriman wajib dipilih.";
      missingLabels.push("Tanggal Pengiriman");
    }
    if (!deliveryAddress.trim()) {
      errors.delivery_address = "Alamat pengiriman wajib diisi.";
      missingLabels.push("Alamat Pengiriman");
    }

    const validItems = items.filter((row) => row.description.trim().length > 0);
    if (validItems.length === 0) {
      errors.items = "Minimal 1 item pesanan harus diisi deskripsinya.";
      missingLabels.push("Item Pesanan");
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      showToast(`Mohon lengkapi: ${missingLabels.join(", ")}.`, "error");
      const firstKey = Object.keys(errors)[0];
      const el = document.getElementById(`order-field-${firstKey}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        el.focus();
      }
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const payload = {
        order_date: orderDate,
        delivery_date: deliveryDate,
        customer_name: customerName.trim(),
        customer_phone: customerPhone.trim(),
        recipients: recipients.map(({ name, phone, address, note }) => ({
          name,
          phone,
          address,
          note,
        })),
        delivery_area: deliveryArea.trim() || null,
        delivery_address: deliveryAddress.trim(),
        delivery_fee: Math.max(0, Math.round(Number(deliveryFee) || 0)),
        payment_status: paymentStatus,
        delivery_status: deliveryStatus,
        notes: notes.trim(),
        items: validItems.map((row) => ({
          menu_id: row.menu_id,
          description: row.description.trim(),
          quantity: Math.max(1, Math.round(Number(row.quantity) || 1)),
          unit_price: Math.max(0, Math.round(Number(row.unit_price) || 0)),
        })),
      };

      const url = isEditing ? `/api/orders/${initialOrder!.id}` : "/api/orders";
      const method = isEditing ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data?.error || "Gagal menyimpan pesanan.", "error");
        return;
      }

      const savedId = data?.order?.id ?? initialOrder?.id;
      showToast(
        isEditing
          ? "Pesanan berhasil diperbarui!"
          : "Pesanan baru berhasil disimpan!"
      );

      if (redirectToInvoice && savedId) {
        router.push(`/admin/orders/${savedId}/invoice`);
      } else {
        router.push("/admin");
      }
      router.refresh();
    } catch {
      showToast("Terjadi kesalahan koneksi saat menyimpan.", "error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <ToastContainer toasts={toasts} onDismiss={dismiss} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5DED4] bg-white px-3 py-2 text-xs font-semibold text-[#5C4E46] hover:bg-[#F5EFE4]"
          >
            <ArrowLeft className="h-4 w-4" />
            Kembali
          </Link>
          <div>
            <h1 className="font-brand text-3xl font-semibold text-[#1F1A17]">
              {isEditing
                ? `Edit Pesanan ${initialOrder?.invoice_number}`
                : "Input Pesanan Baru"}
            </h1>
            <p className="text-xs text-[#6B5F58]">
              {isEditing
                ? "Perbarui rincian pemesan, jadwal pengiriman, atau item invoice."
                : "Paste balasan WhatsApp customer atau isi detail pesanan secara manual."}
            </p>
          </div>
        </div>
      </div>

      {/* Smart WA Parser Card */}
      {!isEditing && (
        <section className="rounded-2xl border border-[#2F5229]/25 bg-gradient-to-br from-[#F5EFE4]/70 to-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="rounded-xl bg-[#2F5229] p-2 text-white">
                <Sparkles className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-[#1F1A17]">
                  Paste Balasan WA Customer (Smart WA Parser)
                </h2>
                <p className="text-xs text-[#6B5F58]">
                  Otomatis ekstrak nama, nomor HP, tanggal kirim, alamat, penerima, dan cocokkan ke Master Menu.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setWaRawText(SAMPLE_WA_REPLY)}
              className="rounded-lg border border-[#E5DED4] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#5C4E46] hover:bg-[#FAF8F5]"
            >
              Isi Contoh Balasan WA
            </button>
          </div>

          <textarea
            rows={5}
            value={waRawText}
            onChange={(e) => setWaRawText(e.target.value)}
            placeholder="Tempel (paste) pesan balasan format order WhatsApp dari customer di sini..."
            className="mt-3 w-full rounded-xl border border-[#E5DED4] bg-white p-3.5 text-xs leading-relaxed text-[#1F1A17] placeholder-[#9B8E85] focus:border-[#2F5229] focus:ring-2 focus:ring-[#2F5229]/15 focus:outline-none"
          />

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {parseFeedback && (
                <>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {parseFeedback.matchedCount} item cocok dengan Master Menu
                  </span>
                  {parseFeedback.warnings.map((w, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-800"
                    >
                      <AlertTriangle className="h-3 w-3 shrink-0" />
                      {w}
                    </span>
                  ))}
                </>
              )}
            </div>

            <button
              type="button"
              onClick={handleParseWa}
              className="inline-flex items-center gap-2 rounded-xl bg-[#2F5229] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#233F1F]"
            >
              <Wand2 className="h-4 w-4" />
              Parse Otomatis
            </button>
          </div>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Main Form Left */}
        <div className="space-y-6 lg:col-span-8">
          {/* Customer & Recipient */}
          <section className="rounded-2xl border border-[#E5DED4] bg-white p-5 shadow-xs">
            <h2 className="text-sm font-bold text-[#1F1A17]">
              1. Data Pemesan & Penerima
            </h2>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="order-field-customer_name"
                  className="mb-1 block text-xs font-semibold text-[#3D332D]"
                >
                  Nama Pemesan <span className="text-red-600">*</span>
                </label>
                <input
                  id="order-field-customer_name"
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => {
                    setCustomerName(e.target.value);
                    clearFieldError("customer_name");
                  }}
                  placeholder="cth: Ibu Clarissa"
                  className={`w-full rounded-xl border px-3.5 py-2 text-sm focus:bg-white focus:outline-none ${
                    fieldErrors.customer_name
                      ? "border-red-400 bg-red-50/40 focus:border-red-500"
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
                  htmlFor="order-field-customer_phone"
                  className="mb-1 block text-xs font-semibold text-[#3D332D]"
                >
                  Nomor Telepon / WA Pemesan <span className="text-red-600">*</span>
                </label>
                <input
                  id="order-field-customer_phone"
                  type="text"
                  required
                  value={customerPhone}
                  onChange={(e) => {
                    setCustomerPhone(e.target.value);
                    clearFieldError("customer_phone");
                  }}
                  placeholder="cth: 0812-8899-7766"
                  className={`w-full rounded-xl border px-3.5 py-2 text-sm focus:bg-white focus:outline-none ${
                    fieldErrors.customer_phone
                      ? "border-red-400 bg-red-50/40 focus:border-red-500"
                      : "border-[#E5DED4] bg-[#FAF8F5] focus:border-[#7B1E26]"
                  }`}
                />
                {fieldErrors.customer_phone && (
                  <p className="mt-1 text-[11px] font-medium text-red-600">
                    {fieldErrors.customer_phone}
                  </p>
                )}
              </div>

              <div className="sm:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3D332D]">
                    <Gift className="h-3.5 w-3.5 text-[#7B1E26]" />
                    Data Penerima{" "}
                    <span className="font-normal text-[#8C7E75]">
                      (Opsional — bisa tambah lebih dari 1 penerima)
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setRecipients((prev) => [
                        ...prev,
                        {
                          localId: makeRowId(),
                          name: "",
                          phone: "",
                          address: "",
                          note: "",
                        },
                      ])
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-[#7B1E26]/30 bg-[#7B1E26]/5 px-2.5 py-1 text-[11px] font-semibold text-[#7B1E26] hover:bg-[#7B1E26] hover:text-white"
                  >
                    <Plus className="h-3 w-3" />
                    Tambah Penerima
                  </button>
                </div>

                {recipients.length > 0 && (
                  <div className="mt-2.5 space-y-2.5">
                    {recipients.map((rec, idx) => (
                      <div
                        key={rec.localId}
                        className="rounded-xl border border-[#E5DED4] bg-[#FAF8F5]/70 p-3"
                      >
                        <div className="mb-2 flex items-center justify-between">
                          <span className="text-[11px] font-bold text-[#7B1E26]">
                            Penerima #{idx + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setRecipients((prev) =>
                                prev.filter((r) => r.localId !== rec.localId)
                              )
                            }
                            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="h-3 w-3" />
                            Hapus
                          </button>
                        </div>
                        <div className="grid gap-2.5 sm:grid-cols-2">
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
                            className="w-full rounded-lg border border-[#E5DED4] bg-white px-3 py-1.5 text-xs focus:border-[#7B1E26] focus:outline-none"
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
                            placeholder="No. Telepon Penerima"
                            className="w-full rounded-lg border border-[#E5DED4] bg-white px-3 py-1.5 text-xs focus:border-[#7B1E26] focus:outline-none"
                          />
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
                            placeholder="Alamat khusus penerima (opsional)"
                            className="w-full rounded-lg border border-[#E5DED4] bg-white px-3 py-1.5 text-xs focus:border-[#7B1E26] focus:outline-none"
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
                            placeholder="Ucapan / catatan kartu (opsional)"
                            className="w-full rounded-lg border border-[#E5DED4] bg-white px-3 py-1.5 text-xs focus:border-[#7B1E26] focus:outline-none"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Delivery Details */}
          <section className="rounded-2xl border border-[#E5DED4] bg-white p-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#1F1A17]">
                2. Jadwal & Alamat Pengiriman
              </h2>
              <span className="rounded-full bg-[#F5EFE4] px-2.5 py-0.5 text-[11px] font-semibold text-[#7B1E26]">
                Info Brand: Pre-Order Maksimal H-7 Pemesanan
              </span>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#3D332D]">
                  Tanggal Order
                </label>
                <input
                  type="date"
                  value={orderDate}
                  onChange={(e) => setOrderDate(e.target.value)}
                  className="w-full min-w-0 max-w-full appearance-none rounded-xl border border-[#E5DED4] bg-[#FAF8F5] px-3 py-2 text-sm focus:border-[#7B1E26] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="order-field-delivery_date"
                  className="mb-1 block text-xs font-semibold text-[#3D332D]"
                >
                  Tanggal Pengiriman <span className="text-red-600">*</span>
                </label>
                <input
                  id="order-field-delivery_date"
                  type="date"
                  required
                  value={deliveryDate}
                  onChange={(e) => {
                    setDeliveryDate(e.target.value);
                    clearFieldError("delivery_date");
                  }}
                  className={`w-full min-w-0 max-w-full appearance-none rounded-xl border px-3 py-2 text-sm focus:bg-white focus:outline-none ${
                    fieldErrors.delivery_date
                      ? "border-red-400 bg-red-50/40 focus:border-red-500"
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
                  Area Kirim (di Invoice)
                </label>
                <input
                  type="text"
                  value={deliveryArea}
                  onChange={(e) => setDeliveryArea(e.target.value)}
                  placeholder="cth: Pondok Indah"
                  className="w-full rounded-xl border border-[#E5DED4] bg-[#FAF8F5] px-3 py-2 text-sm focus:border-[#7B1E26] focus:bg-white focus:outline-none"
                />
                <p className="mt-1 text-[10px] text-[#8C7E75]">
                  Ditampilkan sebagai: Delivery Fee (To {deliveryArea || "Area"})
                </p>
              </div>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label
                  htmlFor="order-field-delivery_address"
                  className="mb-1 block text-xs font-semibold text-[#3D332D]"
                >
                  Alamat Pengiriman Lengkap <span className="text-red-600">*</span>
                </label>
                <textarea
                  id="order-field-delivery_address"
                  rows={2}
                  required
                  value={deliveryAddress}
                  onChange={(e) => {
                    setDeliveryAddress(e.target.value);
                    clearFieldError("delivery_address");
                  }}
                  placeholder="Alamat lengkap, patokan, atau nama gedung/perumahan..."
                  className={`w-full rounded-xl border px-3.5 py-2 text-sm focus:bg-white focus:outline-none ${
                    fieldErrors.delivery_address
                      ? "border-red-400 bg-red-50/40 focus:border-red-500"
                      : "border-[#E5DED4] bg-[#FAF8F5] focus:border-[#7B1E26]"
                  }`}
                />
                {fieldErrors.delivery_address && (
                  <p className="mt-1 text-[11px] font-medium text-red-600">
                    {fieldErrors.delivery_address}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#3D332D]">
                  Ongkos Kirim / Delivery Fee (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  step={1000}
                  value={deliveryFee}
                  onChange={(e) => setDeliveryFee(Number(e.target.value) || 0)}
                  className="w-full rounded-xl border border-[#E5DED4] bg-[#FAF8F5] px-3.5 py-2 text-sm font-semibold focus:border-[#7B1E26] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* Order Items Builder */}
          <section className="rounded-2xl border border-[#E5DED4] bg-white p-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-[#1F1A17]">
                  3. Item Pesanan & Harga
                </h2>
                <p className="text-xs text-[#6B5F58]">
                  Pilih dari Master Menu atau ketik deskripsi custom yang akan tercetak pada Invoice.
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddRow}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#7B1E26]/30 bg-[#7B1E26]/5 px-3 py-1.5 text-xs font-semibold text-[#7B1E26] hover:bg-[#7B1E26] hover:text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah Item
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {items.map((row, idx) => (
                <div
                  key={row.localId}
                  className="rounded-xl border border-[#E5DED4] bg-[#FAF8F5]/70 p-3.5"
                >
                  <div className="grid gap-3 sm:grid-cols-12">
                    <div className="sm:col-span-5">
                      <label className="mb-1 block text-[11px] font-semibold text-[#6B5F58]">
                        Pilih Master Menu #{idx + 1}
                      </label>
                      <select
                        value={row.menu_id ?? ""}
                        onChange={(e) =>
                          handleSelectMenu(row.localId, e.target.value)
                        }
                        className="w-full rounded-lg border border-[#E5DED4] bg-white px-2.5 py-2 text-xs font-medium text-[#1F1A17] focus:border-[#7B1E26] focus:outline-none"
                      >
                        <option value="">-- Item Custom / Bebas --</option>
                        {activeMenus.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name} ({formatRupiah(m.price)})
                            {m.is_sold_out ? " — [SOLD OUT]" : ""}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-7">
                      <label className="mb-1 block text-[11px] font-semibold text-[#6B5F58]">
                        Deskripsi di Invoice <span className="text-red-600">*</span>
                      </label>
                      <input
                        type="text"
                        value={row.description}
                        onChange={(e) =>
                          handleUpdateRow(row.localId, {
                            description: e.target.value,
                          })
                        }
                        placeholder="cth: 2 pcs Whole Rosemary Chicken (with Garnish)"
                        className="w-full rounded-lg border border-[#E5DED4] bg-white px-3 py-2 text-xs font-medium text-[#1F1A17] focus:border-[#7B1E26] focus:outline-none"
                      />
                    </div>

                    <div className="sm:col-span-3">
                      <label className="mb-1 block text-[11px] font-semibold text-[#6B5F58]">
                        Quantity
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={row.quantity}
                        onChange={(e) =>
                          handleUpdateRow(row.localId, {
                            quantity: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        className="w-full rounded-lg border border-[#E5DED4] bg-white px-3 py-2 text-xs font-semibold text-[#1F1A17] focus:border-[#7B1E26] focus:outline-none"
                      />
                    </div>

                    <div className="sm:col-span-4">
                      <label className="mb-1 block text-[11px] font-semibold text-[#6B5F58]">
                        Harga Satuan (Rp)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={1000}
                        value={row.unit_price}
                        onChange={(e) =>
                          handleUpdateRow(row.localId, {
                            unit_price: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-full rounded-lg border border-[#E5DED4] bg-white px-3 py-2 text-xs font-semibold text-[#1F1A17] focus:border-[#7B1E26] focus:outline-none"
                      />
                    </div>

                    <div className="flex items-end justify-between gap-2 sm:col-span-5">
                      <div>
                        <p className="text-[11px] font-semibold text-[#6B5F58]">
                          Subtotal Item
                        </p>
                        <p className="py-1.5 text-sm font-bold text-[#7B1E26]">
                          {formatRupiah(
                            (row.quantity || 0) * (row.unit_price || 0)
                          )}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveRow(row.localId)}
                        className="rounded-lg border border-red-200 bg-white p-2 text-red-600 hover:bg-red-50"
                        title="Hapus baris item"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Summary & Status Sidebar */}
        <div className="space-y-6 lg:col-span-4">
          <div className="sticky top-6 space-y-5 rounded-2xl border border-[#E5DED4] bg-white p-5 shadow-xs">
            <h2 className="text-sm font-bold text-[#1F1A17]">
              Status & Ringkasan Tagihan
            </h2>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#3D332D]">
                  Status Pembayaran
                </label>
                <select
                  value={paymentStatus}
                  onChange={(e) =>
                    setPaymentStatus(e.target.value as PaymentStatus)
                  }
                  className="w-full rounded-xl border border-[#E5DED4] bg-[#FAF8F5] px-3 py-2 text-sm font-medium focus:border-[#7B1E26] focus:bg-white focus:outline-none"
                >
                  {PAYMENT_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#3D332D]">
                  Status Pengiriman
                </label>
                <select
                  value={deliveryStatus}
                  onChange={(e) =>
                    setDeliveryStatus(e.target.value as DeliveryStatus)
                  }
                  className="w-full rounded-xl border border-[#E5DED4] bg-[#FAF8F5] px-3 py-2 text-sm font-medium focus:border-[#7B1E26] focus:bg-white focus:outline-none"
                >
                  {DELIVERY_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#3D332D]">
                  Catatan Internal / Request Customer
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="cth: Kartu ucapan custom, kirim jam 10 pagi..."
                  className="w-full rounded-xl border border-[#E5DED4] bg-[#FAF8F5] px-3 py-2 text-xs focus:border-[#7B1E26] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-2 border-t border-[#E5DED4] pt-4 text-sm">
              <div className="flex justify-between text-[#5C4E46]">
                <span>Subtotal Menu</span>
                <span className="font-semibold text-[#1F1A17]">
                  {formatRupiah(subtotal)}
                </span>
              </div>
              <div className="flex justify-between text-[#5C4E46]">
                <span>Delivery Fee / Ongkir</span>
                <span className="font-semibold text-[#1F1A17]">
                  {formatRupiah(deliveryFee)}
                </span>
              </div>
              <div className="flex justify-between border-t border-dashed border-[#E5DED4] pt-2.5 text-base font-bold text-[#1F1A17]">
                <span>Total Tagihan</span>
                <span className="text-[#7B1E26]">{formatRupiah(totalAmount)}</span>
              </div>
              <div className="flex justify-between rounded-xl bg-[#F5EFE4] px-3 py-2 text-xs font-semibold text-[#5C151B]">
                <span>Nominal DP 50%</span>
                <span>{formatRupiah(dp50Amount)}</span>
              </div>
            </div>

            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => submitOrder(true)}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#7B1E26] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#5C151B] disabled:opacity-60"
              >
                <FileText className="h-4 w-4" />
                {submitting ? "Menyimpan..." : "Simpan & Lihat Invoice"}
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={() => submitOrder(false)}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#E5DED4] bg-[#FAF8F5] px-4 py-2.5 text-xs font-semibold text-[#1F1A17] transition hover:bg-[#F5EFE4] disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                Simpan & Kembali ke Database
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
