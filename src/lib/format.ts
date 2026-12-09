import type { DeliveryStatus } from "../types/database.ts";

const ID_MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

const ID_DAYS_SHORT = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

/**
 * Format angka ke format exact invoice Oni Homemade: "Rp. 1.100.000"
 */
export function formatInvoiceRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const formatted = new Intl.NumberFormat("id-ID").format(Math.abs(safe));
  return safe < 0 ? `-Rp. ${formatted}` : `Rp. ${formatted}`;
}

/**
 * Format angka untuk tampilan UI dashboard: "Rp 1.100.000"
 */
export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const formatted = new Intl.NumberFormat("id-ID").format(Math.abs(safe));
  return safe < 0 ? `-Rp ${formatted}` : `Rp ${formatted}`;
}

/**
 * Mengembalikan tanggal hari ini di zona waktu WIB (Asia/Jakarta, YYYY-MM-DD).
 */
export function getJakartaTodayIso(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const year = parts.find((p) => p.type === "year")?.value ?? "2026";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

/**
 * Tambah/kurangi hari pada tanggal YYYY-MM-DD secara deterministik (UTC date math).
 */
export function addDaysIso(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(Date.UTC(y, m - 1, d + days));
  const yy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(date.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

export function formatDateId(isoDate: string, withDayName = false): string {
  if (!isoDate) return "-";
  const clean = isoDate.slice(0, 10);
  const [y, m, d] = clean.split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  const utc = new Date(Date.UTC(y, m - 1, d));
  const monthLabel = ID_MONTHS_SHORT[m - 1] ?? "";
  if (!withDayName) {
    return `${d} ${monthLabel} ${y}`;
  }
  const dayLabel = ID_DAYS_SHORT[utc.getUTCDay()] ?? "";
  return `${dayLabel}, ${d} ${monthLabel} ${y}`;
}

export function formatDateTimeId(isoTimestamp: string): string {
  if (!isoTimestamp) return "-";
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return isoTimestamp;
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export type DeliveryUrgency = "TODAY" | "TOMORROW" | "OVERDUE" | "UPCOMING" | "DONE";

export function getDeliveryUrgency(
  deliveryDate: string,
  deliveryStatus: DeliveryStatus,
  now: Date = new Date()
): DeliveryUrgency {
  if (deliveryStatus === "SUDAH_DIKIRIM") return "DONE";
  const today = getJakartaTodayIso(now);
  const tomorrow = addDaysIso(today, 1);
  const clean = deliveryDate.slice(0, 10);
  if (clean === today) return "TODAY";
  if (clean === tomorrow) return "TOMORROW";
  if (clean < today) return "OVERDUE";
  return "UPCOMING";
}

export function normalizePhoneForWhatsApp(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("0")) {
    return `62${digits.slice(1)}`;
  }
  if (digits.startsWith("8")) {
    return `62${digits}`;
  }
  return digits;
}

export function toWhatsAppUrl(phone: string, text?: string): string {
  const normalized = normalizePhoneForWhatsApp(phone);
  if (!normalized) return "#";
  if (text && text.trim().length > 0) {
    return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
  }
  return `https://wa.me/${normalized}`;
}

export function generateInvoiceNumber(sequence: number, dateIso?: string): string {
  const baseDate = (dateIso || getJakartaTodayIso()).slice(0, 10).replace(/-/g, "");
  const seq = String(Math.max(1, sequence)).padStart(3, "0");
  return `INV-ONI-${baseDate}-${seq}`;
}
