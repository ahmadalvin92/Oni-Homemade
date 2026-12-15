-- =============================================================================
-- Oni Homemade — Supabase PostgreSQL Schema & Initial Seed
-- =============================================================================
-- Jalankan script ini di Supabase Dashboard -> SQL Editor -> New Query.
-- Aman dijalankan ulang (idempotent) untuk tabel, trigger, index, RLS, & seed.
-- =============================================================================

-- 1. Aktifkan pgcrypto untuk hashing password bcrypt (crypt + gen_salt('bf'))
create extension if not exists pgcrypto;

-- 2. Trigger helper untuk otomatis memperbarui kolom updated_at
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- =============================================================================
-- 3. Tabel Users (Custom Username & Password Auth + RBAC)
-- =============================================================================
create table if not exists public.users (
  id bigint generated always as identity primary key,
  username text not null unique,
  full_name text not null,
  password_hash text not null,
  role text not null check (role in ('SUPER_ADMIN', 'ADMIN', 'STAFF')),
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint users_username_format check (
    username = lower(btrim(username)) and char_length(username) >= 3
  )
);

drop trigger if exists trg_users_updated_at on public.users;
create trigger trg_users_updated_at
  before update on public.users
  for each row execute function public.set_updated_at();

-- =============================================================================
-- 4. Tabel Master Menus
-- =============================================================================
create table if not exists public.menus (
  id bigint generated always as identity primary key,
  name text not null,
  invoice_label text not null,
  category text not null default 'Menu Utama',
  variant text not null default '',
  price bigint not null check (price >= 0),
  description text not null default '',
  image_url text not null default '',
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

alter table public.menus
  add column if not exists image_url text not null default '';

drop trigger if exists trg_menus_updated_at on public.menus;
create trigger trg_menus_updated_at
  before update on public.menus
  for each row execute function public.set_updated_at();

create index if not exists menus_active_sort_idx
  on public.menus (is_active, sort_order, name);

-- =============================================================================
-- 5. Tabel Orders (Database Pesanan)
-- =============================================================================
create table if not exists public.orders (
  id bigint generated always as identity primary key,
  invoice_number text not null unique,
  order_date date not null default ((timezone('Asia/Jakarta', now()))::date),
  delivery_date date not null,
  customer_name text not null,
  customer_phone text not null,
  recipient_name text,
  recipient_phone text,
  delivery_address text not null,
  delivery_area text,
  subtotal bigint not null default 0 check (subtotal >= 0),
  delivery_fee bigint not null default 0 check (delivery_fee >= 0),
  total_amount bigint not null default 0 check (total_amount >= 0),
  payment_status text not null default 'BELUM_BAYAR'
    check (payment_status in ('BELUM_BAYAR', 'DP_50', 'LUNAS')),
  delivery_status text not null default 'BELUM_DIKIRIM'
    check (delivery_status in ('BELUM_DIKIRIM', 'SUDAH_DIKIRIM')),
  notes text not null default '',
  created_by bigint references public.users(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists trg_orders_updated_at on public.orders;
create trigger trg_orders_updated_at
  before update on public.orders
  for each row execute function public.set_updated_at();

create index if not exists orders_created_by_idx
  on public.orders (created_by);

create index if not exists orders_delivery_date_idx
  on public.orders (delivery_date);

create index if not exists orders_status_delivery_idx
  on public.orders (payment_status, delivery_status, delivery_date);

create index if not exists orders_order_date_idx
  on public.orders (order_date desc);

-- =============================================================================
-- 6. Tabel Order Items (Detail Item per Pesanan & Invoice)
-- =============================================================================
create table if not exists public.order_items (
  id bigint generated always as identity primary key,
  order_id bigint not null references public.orders(id) on delete cascade,
  menu_id bigint references public.menus(id) on delete set null,
  description text not null,
  quantity integer not null check (quantity > 0),
  unit_price bigint not null check (unit_price >= 0),
  line_total bigint not null check (line_total >= 0),
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists order_items_order_id_idx
  on public.order_items (order_id);

create index if not exists order_items_menu_id_idx
  on public.order_items (menu_id);

-- =============================================================================
-- 7. Row Level Security (RLS) & Hak Akses Data API
--    Semua query aplikasi dijalankan di Next.js Server menggunakan
--    SUPABASE_SERVICE_ROLE_KEY (bypass RLS). Akses langsung anon/authenticated
--    ditutup total untuk mencegah kebocoran data lewat REST API publik.
-- =============================================================================
alter table public.users enable row level security;
alter table public.menus enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

revoke all on table public.users from anon, authenticated;
revoke all on table public.menus from anon, authenticated;
revoke all on table public.orders from anon, authenticated;
revoke all on table public.order_items from anon, authenticated;

grant all on table public.users, public.menus, public.orders, public.order_items to service_role;
grant usage, select on all sequences in schema public to service_role;

-- =============================================================================
-- 8. Seed Data Akun Default SUPER_ADMIN
--    Username : michael
--    Password : michael.piot3
-- =============================================================================
insert into public.users (username, full_name, password_hash, role, is_active)
values (
  'michael',
  'Michael (Owner)',
  crypt('michael.piot3', gen_salt('bf', 10)),
  'SUPER_ADMIN',
  true
)
on conflict (username) do nothing;

-- =============================================================================
-- 9. Seed Data Master Menu Awal (Christmas Menu Oni Homemade)
-- =============================================================================
insert into public.menus (name, invoice_label, category, variant, price, description, image_url, is_active, sort_order)
select v.name, v.invoice_label, v.category, v.variant, v.price, v.description, v.image_url, true, v.sort_order
from (
  values
    (
      'Original Lapis Legit (10x20)',
      'Original Lapis Legit (10x20)',
      'Lapis Legit Prunes',
      '10x20',
      125000,
      'Original Lapis Legit ukuran 10x20',
      '/images/menus/lapis-legit.jpg',
      10
    ),
    (
      'Original Lapis Legit (20x20)',
      'Original Lapis Legit (20x20)',
      'Lapis Legit Prunes',
      '20x20',
      240000,
      'Original Lapis Legit ukuran 20x20',
      '/images/menus/lapis-legit.jpg',
      20
    ),
    (
      'Lapis Legit Prunes (10x20)',
      'Lapis Legit Prunes (10x20)',
      'Lapis Legit Prunes',
      '10x20',
      130000,
      'Lapis Legit Prunes ukuran 10x20',
      '/images/menus/lapis-legit.jpg',
      30
    ),
    (
      'Lapis Legit Prunes (20x20)',
      'Lapis Legit Prunes (20x20)',
      'Lapis Legit Prunes',
      '20x20',
      250000,
      'Lapis Legit Prunes ukuran 20x20',
      '/images/menus/lapis-legit.jpg',
      40
    ),
    (
      'Macaroni & Cheese Edam (Large)',
      'Macaroni & Cheese Edam (Large)',
      'Macaroni & Cheese Edam',
      'Large',
      475000,
      'Macaroni & Cheese Edam ukuran Large',
      '/images/menus/macaroni-cheese.jpg',
      50
    ),
    (
      'Banana Cheese Cake (10x20)',
      'Banana Cheese Cake (10x20)',
      'Banana Cheese Bread',
      '10x20',
      120000,
      'Banana Cheese Cake ukuran 10x20',
      '/images/menus/banana-cheese.jpg',
      60
    ),
    (
      'Chicken Rosemary & Garnish (1 whole chicken)',
      '1 pc Whole Rosemary Chicken (with Garnish)',
      'Chicken Rosemary',
      '1 whole chicken',
      475000,
      'Chicken Rosemary & Garnish (1 whole chicken)',
      '/images/menus/chicken-rosemary.jpg',
      70
    ),
    (
      'Chicken Rosemary & Garnish (2 whole chicken)',
      '2 pcs Whole Rosemary Chicken (with Garnish)',
      'Chicken Rosemary',
      '2 whole chicken',
      525000,
      'Chicken Rosemary & Garnish (2 whole chicken)',
      '/images/menus/chicken-rosemary.jpg',
      80
    ),
    (
      'Kartu Ucapan (Additional)',
      'Kartu Ucapan (Additional)',
      'Additional',
      'per pcs',
      10000,
      'Kartu ucapan eksklusif Oni Homemade (Rp 10.000 / pcs)',
      '/images/menus/kartu-ucapan.svg',
      90
    )
) as v(name, invoice_label, category, variant, price, description, image_url, sort_order)
where not exists (
  select 1 from public.menus m where m.name = v.name
);
