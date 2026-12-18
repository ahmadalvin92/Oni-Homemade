import assert from "node:assert/strict";
import test from "node:test";
import bcrypt from "bcryptjs";
import { signSessionToken, verifySessionToken } from "./auth.ts";
import { formatInvoiceRupiah } from "./format.ts";
import {
  encodeMenuDescription,
  normalizeMenuRow,
  parseMenuDescription,
} from "./menu-availability.ts";
import { parseRecipients, serializeRecipients } from "./recipients.ts";
import { parseIndonesianDate, parseWhatsAppOrder } from "./wa-parser.ts";
import type { MenuItem } from "../types/database.ts";

const SAMPLE_MENUS: MenuItem[] = [
  {
    id: 1,
    name: "Original Lapis Legit (10x20)",
    invoice_label: "Original Lapis Legit (10x20)",
    category: "Lapis Legit",
    variant: "10x20",
    price: 125000,
    description: "",
    is_active: true,
    sort_order: 10,
    created_at: "",
  },
  {
    id: 2,
    name: "Original Lapis Legit (20x20)",
    invoice_label: "Original Lapis Legit (20x20)",
    category: "Lapis Legit",
    variant: "20x20",
    price: 240000,
    description: "",
    is_active: true,
    sort_order: 20,
    created_at: "",
  },
  {
    id: 3,
    name: "Lapis Legit Prunes (10x20)",
    invoice_label: "Lapis Legit Prunes (10x20)",
    category: "Lapis Legit",
    variant: "10x20",
    price: 130000,
    description: "",
    is_active: true,
    sort_order: 30,
    created_at: "",
  },
  {
    id: 4,
    name: "Lapis Legit Prunes (20x20)",
    invoice_label: "Lapis Legit Prunes (20x20)",
    category: "Lapis Legit",
    variant: "20x20",
    price: 250000,
    description: "",
    is_active: true,
    sort_order: 40,
    created_at: "",
  },
  {
    id: 5,
    name: "Macaroni & Cheese Edam (Large)",
    invoice_label: "Macaroni & Cheese Edam (Large)",
    category: "Macaroni & Cheese",
    variant: "Large",
    price: 475000,
    description: "",
    is_active: true,
    sort_order: 50,
    created_at: "",
  },
  {
    id: 6,
    name: "Banana Cheese Bread / Cake (10x20)",
    invoice_label: "Banana Cheese Cake (10x20)",
    category: "Banana Cheese Bread",
    variant: "10x20",
    price: 120000,
    description: "",
    is_active: true,
    sort_order: 60,
    created_at: "",
  },
  {
    id: 7,
    name: "Chicken Rosemary & Garnish (1 Whole Chicken)",
    invoice_label: "1 pc Whole Rosemary Chicken (with Garnish)",
    category: "Chicken Rosemary",
    variant: "1 whole chicken",
    price: 475000,
    description: "",
    is_active: true,
    sort_order: 70,
    created_at: "",
  },
  {
    id: 8,
    name: "Chicken Rosemary & Garnish (2 Whole Chicken)",
    invoice_label: "2 pcs Whole Rosemary Chicken (with Garnish)",
    category: "Chicken Rosemary",
    variant: "2 whole chicken",
    price: 525000,
    description: "",
    is_active: true,
    sort_order: 80,
    created_at: "",
  },
];

test("formatInvoiceRupiah formats exact invoice currency style", () => {
  assert.equal(formatInvoiceRupiah(1100000), "Rp. 1.100.000");
  assert.equal(formatInvoiceRupiah(525000), "Rp. 525.000");
  assert.equal(formatInvoiceRupiah(50000), "Rp. 50.000");
});

test("parseIndonesianDate parses numeric and Indonesian month formats", () => {
  const ref = new Date("2026-12-09T00:00:00Z");
  assert.equal(parseIndonesianDate("24 Desember 2026", ref), "2026-12-24");
  assert.equal(parseIndonesianDate("25 Des", ref), "2026-12-25");
  assert.equal(parseIndonesianDate("12/12/2026", ref), "2026-12-12");
  assert.equal(parseIndonesianDate("2026-12-24", ref), "2026-12-24");
});

test("parseWhatsAppOrder extracts full template reply and matches Master Menu", () => {
  const reply = `Halo Kak Clarissa! 🌸
Ada kabar baik dari Oni Homemade—slot pesanan sudah terbuka:

📋 DETAIL PESANAN ONI HOMEMADE (Wajib diisi)

Nama: Ibu Clarissa Wijaya
Nomor Telepon: 0812-8899-7766
Jenis Pesanan:
2x 2 pcs Whole Rosemary Chicken (with Garnish)
1x Lapis Legit Prunes 20x20
Tanggal Pengiriman: 24 Desember 2026
Alamat Pengiriman: Jl. Metro Pondok Indah No. 18
Jakarta Selatan

🎁 DATA PENERIMA (Opsional — isi jika dikirimkan untuk orang lain)

Nama Penerima: Bapak Hendra
Nomor Telepon Penerima: 0811-2233-4455

Terima kasih sudah memilih Oni Homemade sebagai teman di momen spesial Kakak. Silakan kirim balik format ini kalau sudah siap, ya! 🥰🍽️`;

  const parsed = parseWhatsAppOrder(reply, SAMPLE_MENUS, new Date("2026-12-09T00:00:00Z"));

  assert.equal(parsed.customerName, "Ibu Clarissa Wijaya");
  assert.equal(parsed.customerPhone, "0812-8899-7766");
  assert.equal(parsed.deliveryDate, "2026-12-24");
  assert.equal(parsed.deliveryArea, "Pondok Indah");
  assert.equal(parsed.recipientName, "Bapak Hendra");
  assert.equal(parsed.recipientPhone, "0811-2233-4455");
  assert.equal(parsed.matchedItems.length, 2);
  assert.equal(parsed.matchedItems[0].menu_id, 8);
  assert.equal(parsed.matchedItems[0].quantity, 2);
  assert.equal(parsed.matchedItems[0].unit_price, 525000);
  assert.equal(parsed.matchedItems[1].menu_id, 4);
  assert.equal(parsed.matchedItems[1].quantity, 1);
  assert.equal(parsed.matchedItems[1].unit_price, 250000);
});

test("parseWhatsAppOrder handles WhatsApp *bold* formatting without template headers", () => {
  const reply = `*Nama*: Andi Pratama
*Nomor Telepon*: 087894026598
*Jenis Pesanan*: 1x Macaroni & Cheese Edam Large, 2x Banana Cheese Cake 10x20
*Tanggal Pengiriman*: 26/12/2026
*Alamat Pengiriman*: Jl. Kemang Raya No. 10, Jakarta Selatan
*Nama Penerima*:
*Nomor Telepon Penerima*:`;

  const parsed = parseWhatsAppOrder(reply, SAMPLE_MENUS);
  assert.equal(parsed.customerName, "Andi Pratama");
  assert.equal(parsed.customerPhone, "087894026598");
  assert.equal(parsed.deliveryDate, "2026-12-26");
  assert.equal(parsed.deliveryArea, "Kemang");
  assert.equal(parsed.recipientName, "");
  assert.equal(parsed.matchedItems.length, 2);
  assert.equal(parsed.matchedItems[0].menu_id, 5);
  assert.equal(parsed.matchedItems[1].menu_id, 6);
  assert.equal(parsed.matchedItems[1].quantity, 2);
});

test("bcryptjs hash & compare and jose JWT sign/verify round-trip work", async () => {
  const hash = await bcrypt.hash("michael.piot3", 10);
  assert.equal(await bcrypt.compare("michael.piot3", hash), true);
  assert.equal(await bcrypt.compare("wrong-pass", hash), false);

  process.env.JWT_SECRET = "oni-homemade-test-secret-key-at-least-32-chars";
  const token = await signSessionToken({
    sub: "1",
    username: "michael",
    role: "SUPER_ADMIN",
    fullName: "Michael (Owner)",
  });
  const verified = await verifySessionToken(token);
  assert.ok(verified);
  assert.equal(verified.sub, "1");
  assert.equal(verified.username, "michael");
  assert.equal(verified.role, "SUPER_ADMIN");
});

test("serializeRecipients & parseRecipients handle empty, legacy single, and multiple recipients", () => {
  assert.deepEqual(serializeRecipients([]), {
    recipient_name: null,
    recipient_phone: null,
  });

  const single = serializeRecipients([
    { name: "Ibu Melinda", phone: "0813-5566-7788" },
  ]);
  assert.equal(single.recipient_name, "Ibu Melinda");
  assert.equal(single.recipient_phone, "0813-5566-7788");
  assert.deepEqual(parseRecipients(single.recipient_name, single.recipient_phone), [
    { name: "Ibu Melinda", phone: "0813-5566-7788" },
  ]);

  const multi = serializeRecipients([
    {
      name: "Bapak Budi",
      phone: "0811-1111-2222",
      address: "Jl. Kemang No. 1",
      note: "Selamat Ulang Tahun",
    },
    {
      name: "Ibu Sari",
      phone: "0812-3333-4444",
      note: "Terima kasih",
    },
  ]);
  const parsedMulti = parseRecipients(multi.recipient_name, multi.recipient_phone);
  assert.equal(parsedMulti.length, 2);
  assert.equal(parsedMulti[0].name, "Bapak Budi");
  assert.equal(parsedMulti[0].phone, "0811-1111-2222");
  assert.equal(parsedMulti[0].address, "Jl. Kemang No. 1");
  assert.equal(parsedMulti[0].note, "Selamat Ulang Tahun");
  assert.equal(parsedMulti[1].name, "Ibu Sari");
  assert.equal(parsedMulti[1].phone, "0812-3333-4444");
  assert.equal(parsedMulti[1].note, "Terima kasih");
});

test("parseWhatsAppOrder matches Kartu Ucapan (Additional)", () => {
  const menusWithCard: MenuItem[] = [
    ...SAMPLE_MENUS,
    {
      id: 9,
      name: "Kartu Ucapan (Additional)",
      invoice_label: "Kartu Ucapan (Additional)",
      category: "Additional",
      variant: "per pcs",
      price: 10000,
      description: "",
      is_active: true,
      sort_order: 90,
      created_at: "",
    },
  ];
  const parsed = parseWhatsAppOrder(
    `Nama: Alvin
Nomor Telepon: 08123456789
Jenis Pesanan:
1x Original Lapis Legit (10x20)
2x Kartu Ucapan (Additional)
Tanggal Pengiriman: 20/12/2026
Alamat Pengiriman: Pondok Indah`,
    menusWithCard
  );
  assert.equal(parsed.matchedItems.length, 2);
  assert.equal(parsed.matchedItems[1].menu_id, 9);
  assert.equal(parsed.matchedItems[1].quantity, 2);
  assert.equal(parsed.matchedItems[1].unit_price, 10000);
});

test("parseMenuDescription, encodeMenuDescription, and normalizeMenuRow preserve descriptions and Sold Out state", () => {
  assert.deepEqual(parseMenuDescription("Lapis legit spesial"), {
    description: "Lapis legit spesial",
    is_sold_out: false,
  });
  assert.deepEqual(parseMenuDescription("[SOLD_OUT]"), {
    description: "",
    is_sold_out: true,
  });
  assert.deepEqual(parseMenuDescription("[SOLD_OUT]   Lapis legit spesial"), {
    description: "Lapis legit spesial",
    is_sold_out: true,
  });

  const encoded = encodeMenuDescription("Kue klasik", true);
  assert.equal(encoded, "[SOLD_OUT] Kue klasik");
  assert.equal(encodeMenuDescription(encoded, true), "[SOLD_OUT] Kue klasik");
  assert.equal(encodeMenuDescription(encoded, false), "Kue klasik");
  assert.equal(encodeMenuDescription("", true), "[SOLD_OUT]");
  assert.equal(encodeMenuDescription("[SOLD_OUT]", false), "");

  const normalized = normalizeMenuRow({
    id: 10,
    price: "125000",
    description: "[SOLD_OUT] Deskripsi singkat",
  });
  assert.equal(normalized.price, 125000);
  assert.equal(normalized.is_sold_out, true);
  assert.equal(normalized.description, "Deskripsi singkat");
});
