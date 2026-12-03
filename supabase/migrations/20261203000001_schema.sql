-- =====================================================================
-- 0001 SCHEMA: extensions, enums, tables, constraints, indexes
-- Restaurant Management & Online Ordering System (single restaurant)
-- Operating timezone: Asia/Manila
-- =====================================================================

create extension if not exists btree_gist with schema extensions;
create extension if not exists pgcrypto with schema extensions;

-- Non-exposed schema for privileged helpers (NOT added to the API's exposed schemas)
create schema if not exists private;
revoke all on schema private from public;

-- ---------- ENUMS ----------
create type public.app_role as enum ('customer', 'staff', 'admin');
create type public.order_type as enum ('pickup', 'delivery');
create type public.order_status as enum (
  'pending', 'confirmed', 'preparing', 'ready', 'out_for_delivery',
  'completed', 'cancelled', 'rejected'
);
create type public.payment_method as enum ('cash', 'gcash');
create type public.payment_status as enum (
  'unpaid', 'pending_verification', 'paid', 'failed', 'refunded'
);
create type public.reservation_status as enum (
  'pending', 'confirmed', 'seated', 'completed', 'cancelled', 'rejected'
);

-- ---------- SEQUENCES for human-readable numbers ----------
create sequence public.order_number_seq start 1001;
create sequence public.reservation_number_seq start 1001;

-- ---------- PROFILES ----------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text,
  full_name   text not null default '' check (char_length(full_name) <= 120),
  phone       text check (phone is null or char_length(phone) <= 30),
  role        public.app_role not null default 'customer',
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index profiles_role_idx on public.profiles (role);

-- ---------- RESTAURANT SETTINGS (single row) ----------
create table public.restaurant_settings (
  id                     smallint primary key default 1 check (id = 1),
  restaurant_name        text not null default 'Our Restaurant' check (char_length(restaurant_name) between 1 and 120),
  tagline                text,
  description            text,
  address                text,
  contact_number         text,
  contact_email          text,
  logo_path              text,
  hero_image_path        text,
  business_hours         jsonb not null default '{
    "mon": {"open": "10:00", "close": "21:00", "closed": false},
    "tue": {"open": "10:00", "close": "21:00", "closed": false},
    "wed": {"open": "10:00", "close": "21:00", "closed": false},
    "thu": {"open": "10:00", "close": "21:00", "closed": false},
    "fri": {"open": "10:00", "close": "22:00", "closed": false},
    "sat": {"open": "10:00", "close": "22:00", "closed": false},
    "sun": {"open": "10:00", "close": "21:00", "closed": false}
  }'::jsonb,
  delivery_enabled       boolean not null default true,
  pickup_enabled         boolean not null default true,
  reservations_enabled   boolean not null default true,
  delivery_fee           numeric(10,2) not null default 0 check (delivery_fee >= 0),
  min_order_amount       numeric(10,2) not null default 0 check (min_order_amount >= 0),
  tax_rate               numeric(5,4) not null default 0 check (tax_rate >= 0 and tax_rate < 1),
  currency_code          char(3) not null default 'PHP',
  gcash_account_name     text,
  gcash_number           text,
  gcash_instructions     text,
  max_party_size         int not null default 12 check (max_party_size between 1 and 100),
  default_reservation_minutes int not null default 90 check (default_reservation_minutes between 15 and 480),
  timezone               text not null default 'Asia/Manila',
  updated_at             timestamptz not null default now()
);

-- ---------- CATEGORIES ----------
create table public.categories (
  id           uuid primary key default gen_random_uuid(),
  name         text not null check (char_length(name) between 1 and 80),
  slug         text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description  text,
  sort_order   int not null default 0,
  is_active    boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index categories_active_sort_idx on public.categories (is_active, sort_order);

-- ---------- PRODUCTS ----------
create table public.products (
  id                uuid primary key default gen_random_uuid(),
  category_id       uuid references public.categories (id) on delete set null,
  name              text not null check (char_length(name) between 1 and 120),
  slug              text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description       text,
  price             numeric(10,2) not null check (price >= 0),
  image_path        text,
  track_stock       boolean not null default false,
  stock_quantity    int not null default 0 check (stock_quantity >= 0),
  low_stock_threshold int not null default 5 check (low_stock_threshold >= 0),
  is_available      boolean not null default true,
  is_active         boolean not null default true,   -- false = archived
  is_featured       boolean not null default false,
  preparation_time  int not null default 15 check (preparation_time between 0 and 600), -- minutes
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index products_category_idx on public.products (category_id);
create index products_public_idx on public.products (is_active, is_available);

-- ---------- CARTS ----------
create table public.carts (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null unique references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.cart_items (
  id          uuid primary key default gen_random_uuid(),
  cart_id     uuid not null references public.carts (id) on delete cascade,
  product_id  uuid not null references public.products (id) on delete cascade,
  quantity    int not null check (quantity between 1 and 99),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (cart_id, product_id)
);
create index cart_items_product_idx on public.cart_items (product_id);

-- ---------- ORDERS ----------
create table public.orders (
  id                uuid primary key default gen_random_uuid(),
  order_number      text not null unique,
  user_id           uuid not null references public.profiles (id) on delete restrict,
  order_type        public.order_type not null,
  status            public.order_status not null default 'pending',
  customer_name     text not null check (char_length(customer_name) between 1 and 120),
  customer_phone    text not null check (char_length(customer_phone) between 5 and 30),
  delivery_address  text,
  notes             text check (notes is null or char_length(notes) <= 500),
  subtotal          numeric(10,2) not null check (subtotal >= 0),
  discount          numeric(10,2) not null default 0 check (discount >= 0),
  delivery_fee      numeric(10,2) not null default 0 check (delivery_fee >= 0),
  tax_amount        numeric(10,2) not null default 0 check (tax_amount >= 0),
  total             numeric(10,2) not null check (total >= 0),
  idempotency_key   uuid not null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (user_id, idempotency_key),
  constraint delivery_requires_address check (
    order_type <> 'delivery' or (delivery_address is not null and char_length(delivery_address) >= 5)
  ),
  constraint total_matches check (total = subtotal - discount + delivery_fee + tax_amount)
);
create index orders_user_created_idx on public.orders (user_id, created_at desc);
create index orders_status_created_idx on public.orders (status, created_at desc);
create index orders_created_idx on public.orders (created_at desc);

create table public.order_items (
  id                     uuid primary key default gen_random_uuid(),
  order_id               uuid not null references public.orders (id) on delete restrict,
  product_id             uuid references public.products (id) on delete set null,
  product_name_snapshot  text not null,
  unit_price             numeric(10,2) not null check (unit_price >= 0),
  quantity               int not null check (quantity > 0),
  line_total             numeric(10,2) not null check (line_total >= 0),
  constraint line_total_matches check (line_total = unit_price * quantity)
);
create index order_items_order_idx on public.order_items (order_id);
create index order_items_product_idx on public.order_items (product_id);

-- ---------- PAYMENTS ----------
create table public.payments (
  id              uuid primary key default gen_random_uuid(),
  order_id        uuid not null unique references public.orders (id) on delete restrict,
  payment_method  public.payment_method not null,
  payment_status  public.payment_status not null default 'unpaid',
  amount          numeric(10,2) not null check (amount >= 0),
  reference_code  text check (reference_code is null or char_length(reference_code) between 4 and 40),
  proof_path      text,
  verified_by     uuid references public.profiles (id) on delete set null,
  verified_at     timestamptz,
  verification_note text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index payments_status_idx on public.payments (payment_status, created_at desc);

-- ---------- DINING TABLES ----------
create table public.dining_tables (
  id            uuid primary key default gen_random_uuid(),
  table_number  text not null unique check (char_length(table_number) between 1 and 20),
  capacity      int not null check (capacity between 1 and 50),
  location      text,
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- ---------- RESERVATIONS ----------
create table public.reservations (
  id                  uuid primary key default gen_random_uuid(),
  reservation_number  text not null unique,
  user_id             uuid not null references public.profiles (id) on delete restrict,
  table_id            uuid references public.dining_tables (id) on delete restrict,
  customer_name       text not null check (char_length(customer_name) between 1 and 120),
  customer_phone      text not null check (char_length(customer_phone) between 5 and 30),
  reservation_date    timestamptz not null,           -- start date+time
  reservation_end     timestamptz not null,           -- maintained by trigger
  party_size          int not null check (party_size between 1 and 100),
  duration_minutes    int not null default 90 check (duration_minutes between 15 and 480),
  status              public.reservation_status not null default 'pending',
  special_requests    text check (special_requests is null or char_length(special_requests) <= 500),
  handled_by          uuid references public.profiles (id) on delete set null,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint end_after_start check (reservation_end > reservation_date),
  constraint confirmed_needs_table check (status not in ('confirmed', 'seated') or table_id is not null),
  -- Database-level double-booking protection (also safe under concurrent requests)
  constraint no_table_overlap exclude using gist (
    table_id with =,
    tstzrange(reservation_date, reservation_end, '[)') with &&
  ) where (status in ('confirmed', 'seated'))
);
create index reservations_user_idx on public.reservations (user_id, reservation_date desc);
create index reservations_status_date_idx on public.reservations (status, reservation_date);

-- ---------- ORDER STATUS HISTORY ----------
create table public.order_status_history (
  id          uuid primary key default gen_random_uuid(),
  order_id    uuid not null references public.orders (id) on delete restrict,
  changed_by  uuid references public.profiles (id) on delete set null,
  old_status  public.order_status,
  new_status  public.order_status not null,
  note        text,
  created_at  timestamptz not null default now()
);
create index order_status_history_order_idx on public.order_status_history (order_id, created_at);

-- ---------- NOTIFICATIONS ----------
create table public.notifications (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references public.profiles (id) on delete cascade,
  title              text not null,
  message            text not null,
  notification_type  text not null default 'general'
                     check (notification_type in ('general','order','payment','reservation','system')),
  link               text,
  read_at            timestamptz,
  created_at         timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;

-- The single settings row always exists (values are edited from the admin dashboard)
insert into public.restaurant_settings (id) values (1) on conflict (id) do nothing;
