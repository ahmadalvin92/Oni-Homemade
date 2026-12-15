"use client";

import React from "react";
import {
  Calendar,
  Gift,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  X,
} from "lucide-react";
import { DELIVERY_STATUS_OPTIONS } from "@/lib/constants";
import { formatDateId, toWhatsAppUrl } from "@/lib/format";
import { parseRecipients } from "@/lib/recipients";
import type { StaffOrderWithItems } from "@/types/database";

export function DeliverySlipModal({
  order,
  onClose,
}: {
  order: StaffOrderWithItems;
  onClose: () => void;
}) {
  const deliveryMeta = DELIVERY_STATUS_OPTIONS.find(
    (s) => s.value === order.delivery_status
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-lg rounded-2xl border border-[#E5DED4] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E5DED4] px-5 py-4">
          <div>
            <p className="text-xs font-semibold tracking-wider text-[#7B1E26] uppercase">
              Surat Jalan / Detail Dapur & Kurir
            </p>
            <h3 className="text-base font-bold text-[#1F1A17]">
              {order.invoice_number}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#6B5F58] hover:bg-[#F5EFE4]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-[75vh] space-y-4 overflow-y-auto px-5 py-4 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#FAF8F5] px-3.5 py-2.5">
            <div className="flex items-center gap-2 font-semibold text-[#1F1A17]">
              <Calendar className="h-4 w-4 text-[#7B1E26]" />
              <span>Kirim: {formatDateId(order.delivery_date, true)}</span>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${deliveryMeta?.badgeClass ?? ""}`}
            >
              {deliveryMeta?.label}
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-[#E5DED4] p-3">
              <p className="text-[11px] font-bold text-[#8C7E75] uppercase">
                Pemesan
              </p>
              <p className="mt-1 font-semibold text-[#1F1A17]">
                {order.customer_name}
              </p>
              <a
                href={toWhatsAppUrl(order.customer_phone)}
                target="_blank"
                rel="noreferrer"
                className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-[#2F5229] hover:underline"
              >
                <Phone className="h-3 w-3" />
                {order.customer_phone}
              </a>
            </div>

            <div className="rounded-xl border border-[#E5DED4] p-3">
              <p className="flex items-center gap-1 text-[11px] font-bold text-[#8C7E75] uppercase">
                <Gift className="h-3 w-3 text-[#7B1E26]" />
                Penerima
              </p>
              {(() => {
                const recList = parseRecipients(
                  order.recipient_name,
                  order.recipient_phone
                );
                if (recList.length === 0) {
                  return (
                    <p className="mt-1 text-xs text-[#6B5F58]">
                      Sama dengan pemesan
                    </p>
                  );
                }
                return (
                  <div className="mt-1 space-y-2">
                    {recList.map((r, idx) => (
                      <div key={idx} className="text-xs">
                        <p className="font-semibold text-[#1F1A17]">
                          {recList.length > 1 ? `${idx + 1}. ` : ""}
                          {r.name || "Penerima"}
                        </p>
                        {r.phone && (
                          <a
                            href={toWhatsAppUrl(r.phone)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-[#2F5229] hover:underline"
                          >
                            <Phone className="h-3 w-3" />
                            {r.phone}
                          </a>
                        )}
                        {r.address && (
                          <p className="text-[11px] text-[#5C4E46]">
                            Alamat: {r.address}
                          </p>
                        )}
                        {r.note && (
                          <p className="text-[11px] italic text-[#7B1E26]">
                            Ucapan: {r.note}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>
          </div>

          <div className="rounded-xl border border-[#E5DED4] p-3">
            <p className="flex items-center gap-1.5 text-[11px] font-bold text-[#8C7E75] uppercase">
              <MapPin className="h-3.5 w-3.5 text-[#7B1E26]" />
              Alamat Pengiriman {order.delivery_area ? `(${order.delivery_area})` : ""}
            </p>
            <p className="mt-1 leading-relaxed text-[#1F1A17]">
              {order.delivery_address}
            </p>
          </div>

          <div className="rounded-xl border border-[#E5DED4] p-3">
            <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold text-[#8C7E75] uppercase">
              <Package className="h-3.5 w-3.5 text-[#7B1E26]" />
              Daftar Menu Disiapkan
            </p>
            <ul className="divide-y divide-[#F0EAE0]">
              {order.order_items.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between py-2 text-sm"
                >
                  <span className="font-medium text-[#1F1A17]">
                    {item.description}
                  </span>
                  <span className="ml-3 rounded-lg bg-[#F5EFE4] px-2.5 py-0.5 text-xs font-bold text-[#7B1E26]">
                    {item.quantity}x
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {order.notes && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900">
              <span className="font-bold">Catatan: </span>
              {order.notes}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5DED4] px-5 py-3">
          <a
            href={toWhatsAppUrl(
              order.customer_phone,
              `Halo Kak ${order.customer_name} 🌸\nPesanan Oni Homemade (${order.invoice_number}) untuk pengiriman tanggal ${formatDateId(order.delivery_date)} ke alamat:\n${order.delivery_address}\n\nBerikut kami kirimkan foto bukti pengirimannya ya Kak! 🚚✨`
            )}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            Kirim Bukti Pengiriman di WA
          </a>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-[#7B1E26] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5C151B]"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
