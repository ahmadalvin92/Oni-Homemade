# Oni Homemade — Sistem Manajemen Pesanan, Pemesanan Online & Invoice

Aplikasi web sistem pemesanan customer, manajemen pesanan, invoicing otomatis, dan database pesanan untuk usaha kuliner rumahan **Oni Homemade** (IG: `@onihomemade` · WA: `0878-9402-6598`), dibangun dengan **Next.js (App Router) + TypeScript + Tailwind CSS + Supabase (PostgreSQL)** dan siap deploy di **Vercel**.

---

## Fitur Utama

1. **Halaman Publik Menu & Pemesanan Customer (`/`)**
   - Katalog menu interaktif terhubung langsung ke Master Menu (lengkap dengan foto asli setiap menu & poster menu).
   - Form pemesanan langsung masuk ke database Admin + tombol konfirmasi & pantau bukti pengiriman via WhatsApp.
2. **Autentikasi & RBAC (`/login`, `/admin`)**
   - Login custom username & password (`bcryptjs` + `jose` HTTP-only JWT cookie).
   - 3 Role akses:
     - **`SUPER_ADMIN` (Owner)**: Akses penuh, hapus pesanan/menu permanen, dan CMS Manajemen User (`/admin/users`).
     - **`ADMIN` (Admin Order)**: Input & edit pesanan, generate/download/print invoice, kelola Master Menu, dan Export Excel.
     - **`STAFF` (Dapur / Kurir)**: Melihat jadwal pengiriman & detail item pesanan (tanpa nominal harga/omzet) serta memperbarui status pengiriman.
3. **Dashboard & Database Pesanan (`/admin`)**
   - Ringkasan pesanan aktif, jadwal kirim hari ini & H-1, tagihan belum lunas, dan total omzet.
   - Pencarian & filter status bayar, status kirim, serta rentang tanggal pengiriman.
   - Update status bayar (`Belum Bayar` / `DP 50%` / `Lunas`) & status kirim (`Belum Dikirim` / `Sudah Dikirim`) 1-klik langsung di tabel.
   - Tombol cepat **Bukti WA**, **Salin Format Order WA**, dan **Export Excel (`.xlsx`)**.
4. **Input Pesanan + Smart WA Parser (`/admin/orders/new`)**
   - Tempel (paste) balasan WhatsApp customer lalu klik **Parse Otomatis** untuk mengisi form & mencocokkan menu ke Master Menu.
5. **Generate, Download PNG & Print Invoice (`/admin/orders/[id]/invoice`)**
   - Layout invoice sesuai acuan brand Oni Homemade (`Rp. 1.100.000`, `Delivery Fee (To Area)`, `DP 50% setelah menerima Invoice dan Pelunasan H-2`, `Mandiri: 1640001637273 an JM Rani Hermiari`, dan tanda tangan `Thank You`).
   - Mendukung **Download PNG** (`html-to-image`) dan **Print / Save PDF** (`@media print`).
6. **Master Menu & Upload Foto (`/admin/menus`)**
   - Sudah terisi 8 menu awal **Christmas Menu Oni Homemade** beserta foto produk, mendukung upload foto baru, atur urutan (`↑`/`↓`), dan aktif/nonaktif menu.

---

## Panduan Setup Supabase & Vercel

### 1. Setup Database Supabase
1. Buat project baru di [Supabase](https://supabase.com).
2. Buka **SQL Editor** -> **New Query**.
3. Salin seluruh isi file [`supabase/schema.sql`](supabase/schema.sql) lalu jalankan (**Run**).
4. Script otomatis membuat tabel `users`, `menus`, `orders`, `order_items`, mengaktifkan `pgcrypto` + RLS, mengisi 8 data Master Menu awal, dan membuat akun Owner default:
   - **Username**: `michael`
   - **Password**: `michael.piot3`
   - **Role**: `SUPER_ADMIN`

### 2. Konfigurasi Environment Variables
Salin `.env.example` menjadi `.env.local` (atau isi di **Vercel -> Settings -> Environment Variables**):

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-or-secret-key
JWT_SECRET=isi-dengan-string-acak-minimal-32-karakter
```

### 3. Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

- Halaman Menu Customer: `http://localhost:3000`
- Panel Admin: `http://localhost:3000/admin` (login dengan `michael` / `michael.piot3`)
