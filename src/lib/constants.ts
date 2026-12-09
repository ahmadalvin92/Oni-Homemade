import type { DeliveryStatus, PaymentStatus, UserRole } from "../types/database.ts";

export const BRAND = {
  name: "Oni Homemade",
  instagram: "@onihomemade",
  whatsapp: "0878-9402-6598",
  whatsappNumeric: "6287894026598",
  defaultPaymentTerms: "DP 50% setelah menerima Invoice dan Pelunasan H-2",
  defaultBankInfo: "Mandiri: 1640001637273 an JM Rani Hermiari",
  preOrderLeadDays: 7,
} as const;

export const WA_ORDER_TEMPLATE = `Nama:
Nomor Telepon:
Jenis Pesanan:
Tanggal Pengiriman:
Alamat Pengiriman:
Nama Penerima:
Nomor Telepon Penerima:

Halo Kak [Nama Pelanggan]! 🌸
Ada kabar baik dari Oni Homemade—slot pesanan sudah terbuka dan kami sudah nggak sabar menyiapkan hidangan spesial untuk Kakak! Yuk, amankan jadwal kirimnya dengan mengisi detail di bawah ini (Catatan: untuk pengiriman, ongkos kirim ditanggung oleh pembeli ya Kak) 🚚✨ :

📋 DETAIL PESANAN ONI HOMEMADE (Wajib diisi)

Nama:
Nomor Telepon:
Jenis Pesanan:
Tanggal Pengiriman:
Alamat Pengiriman:

🎁 DATA PENERIMA (Opsional — isi jika dikirimkan untuk orang lain)

Nama Penerima:
Nomor Telepon Penerima:

Terima kasih sudah memilih Oni Homemade sebagai teman di momen spesial Kakak. Silakan kirim balik format ini kalau sudah siap, ya! 🥰🍽️`;

export const PAYMENT_STATUS_OPTIONS: Array<{
  value: PaymentStatus;
  label: string;
  badgeClass: string;
  dotClass: string;
}> = [
  {
    value: "BELUM_BAYAR",
    label: "Belum Bayar",
    badgeClass: "bg-red-50 text-red-700 border-red-200 hover:bg-red-100",
    dotClass: "bg-red-500",
  },
  {
    value: "DP_50",
    label: "DP 50%",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100",
    dotClass: "bg-amber-500",
  },
  {
    value: "LUNAS",
    label: "Lunas",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100",
    dotClass: "bg-emerald-500",
  },
];

export const DELIVERY_STATUS_OPTIONS: Array<{
  value: DeliveryStatus;
  label: string;
  badgeClass: string;
  dotClass: string;
}> = [
  {
    value: "BELUM_DIKIRIM",
    label: "Belum Dikirim",
    badgeClass: "bg-orange-50 text-orange-700 border-orange-200 hover:bg-orange-100",
    dotClass: "bg-orange-500",
  },
  {
    value: "SUDAH_DIKIRIM",
    label: "Sudah Dikirim",
    badgeClass: "bg-sky-50 text-sky-700 border-sky-200 hover:bg-sky-100",
    dotClass: "bg-sky-500",
  },
];

export const ROLE_META: Record<
  UserRole,
  { label: string; shortDesc: string; badgeClass: string }
> = {
  SUPER_ADMIN: {
    label: "Owner (Super Admin)",
    shortDesc: "Akses penuh seluruh fitur, hapus data, dan manajemen user",
    badgeClass: "bg-[#7B1E26]/10 text-[#7B1E26] border-[#7B1E26]/25",
  },
  ADMIN: {
    label: "Admin Order",
    shortDesc: "Kelola pesanan, invoice, master menu, dan export Excel",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
  },
  STAFF: {
    label: "Dapur / Kurir",
    shortDesc: "Lihat jadwal kirim & ubah status pengiriman (tanpa omzet)",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
};

export function getPaymentStatusLabel(status: PaymentStatus): string {
  return PAYMENT_STATUS_OPTIONS.find((item) => item.value === status)?.label ?? status;
}

export function getDeliveryStatusLabel(status: DeliveryStatus): string {
  return DELIVERY_STATUS_OPTIONS.find((item) => item.value === status)?.label ?? status;
}
