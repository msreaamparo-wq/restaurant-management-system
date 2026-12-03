-- =====================================================================
-- 0003 GRANTS + ROW LEVEL SECURITY
-- Grants are restricted first, then RLS narrows rows.
-- Critical writes (orders, payments, reservations, status changes) go
-- through SECURITY DEFINER RPCs in 0004 — no direct table writes.
-- =====================================================================

-- ---------- Lock down default grants ----------
-- Scoped to THIS system's objects only, so other apps sharing the project are untouched.
revoke all on public.profiles, public.restaurant_settings, public.categories, public.products,
              public.carts, public.cart_items, public.orders, public.order_items, public.payments,
              public.dining_tables, public.reservations, public.order_status_history, public.notifications
  from anon, authenticated;
revoke all on sequence public.order_number_seq, public.reservation_number_seq from anon, authenticated;

-- ---------- Enable RLS on every table ----------
alter table public.profiles             enable row level security;
alter table public.restaurant_settings  enable row level security;
alter table public.categories           enable row level security;
alter table public.products             enable row level security;
alter table public.carts                enable row level security;
alter table public.cart_items           enable row level security;
alter table public.orders               enable row level security;
alter table public.order_items          enable row level security;
alter table public.payments             enable row level security;
alter table public.dining_tables        enable row level security;
alter table public.reservations         enable row level security;
alter table public.order_status_history enable row level security;
alter table public.notifications        enable row level security;

-- ---------- PROFILES ----------
grant select on public.profiles to authenticated;
grant update (full_name, phone) on public.profiles to authenticated;

create policy "profiles: read own or staff reads all"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select private.is_staff_or_admin()));

create policy "profiles: update own permitted fields"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- ---------- RESTAURANT SETTINGS ----------
grant select on public.restaurant_settings to anon, authenticated;
grant update (restaurant_name, tagline, description, address, contact_number, contact_email,
              logo_path, hero_image_path, business_hours, delivery_enabled, pickup_enabled,
              reservations_enabled, delivery_fee, min_order_amount, tax_rate,
              gcash_account_name, gcash_number, gcash_instructions, max_party_size,
              default_reservation_minutes)
  on public.restaurant_settings to authenticated;

create policy "settings: public read"
  on public.restaurant_settings for select to anon, authenticated using (true);

create policy "settings: admin update"
  on public.restaurant_settings for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- ---------- CATEGORIES ----------
grant select on public.categories to anon, authenticated;
grant insert, update, delete on public.categories to authenticated;

create policy "categories: public reads active"
  on public.categories for select to anon, authenticated
  using (is_active or (select private.is_staff_or_admin()));

create policy "categories: admin insert"
  on public.categories for insert to authenticated with check ((select private.is_admin()));
create policy "categories: admin update"
  on public.categories for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "categories: admin delete"
  on public.categories for delete to authenticated using ((select private.is_admin()));

-- ---------- PRODUCTS ----------
grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;

create policy "products: public reads available"
  on public.products for select to anon, authenticated
  using ((is_active and is_available) or (select private.is_staff_or_admin()));

create policy "products: admin insert"
  on public.products for insert to authenticated with check ((select private.is_admin()));
create policy "products: admin update"
  on public.products for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "products: admin delete"
  on public.products for delete to authenticated using ((select private.is_admin()));

-- ---------- CARTS ----------
grant select, insert, delete on public.carts to authenticated;

create policy "carts: own select"
  on public.carts for select to authenticated using (user_id = (select auth.uid()));
create policy "carts: own insert"
  on public.carts for insert to authenticated with check (user_id = (select auth.uid()));
create policy "carts: own delete"
  on public.carts for delete to authenticated using (user_id = (select auth.uid()));

-- ---------- CART ITEMS ----------
grant select, insert, delete on public.cart_items to authenticated;
grant update (quantity) on public.cart_items to authenticated;

create policy "cart_items: own select"
  on public.cart_items for select to authenticated
  using (exists (select 1 from public.carts c where c.id = cart_id and c.user_id = (select auth.uid())));
create policy "cart_items: own insert"
  on public.cart_items for insert to authenticated
  with check (exists (select 1 from public.carts c where c.id = cart_id and c.user_id = (select auth.uid())));
create policy "cart_items: own update"
  on public.cart_items for update to authenticated
  using (exists (select 1 from public.carts c where c.id = cart_id and c.user_id = (select auth.uid())))
  with check (exists (select 1 from public.carts c where c.id = cart_id and c.user_id = (select auth.uid())));
create policy "cart_items: own delete"
  on public.cart_items for delete to authenticated
  using (exists (select 1 from public.carts c where c.id = cart_id and c.user_id = (select auth.uid())));

-- ---------- ORDERS (read-only via API; writes through RPCs) ----------
grant select on public.orders to authenticated;
create policy "orders: own or staff read"
  on public.orders for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_staff_or_admin()));

grant select on public.order_items to authenticated;
create policy "order_items: own or staff read"
  on public.order_items for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id
                 and (o.user_id = (select auth.uid()) or (select private.is_staff_or_admin()))));

grant select on public.order_status_history to authenticated;
create policy "order_status_history: own or staff read"
  on public.order_status_history for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id
                 and (o.user_id = (select auth.uid()) or (select private.is_staff_or_admin()))));

-- ---------- PAYMENTS ----------
grant select on public.payments to authenticated;
create policy "payments: own or staff read"
  on public.payments for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id
                 and (o.user_id = (select auth.uid()) or (select private.is_staff_or_admin()))));

-- ---------- DINING TABLES ----------
grant select, insert, update, delete on public.dining_tables to authenticated;
create policy "tables: staff read"
  on public.dining_tables for select to authenticated using ((select private.is_staff_or_admin()));
create policy "tables: admin insert"
  on public.dining_tables for insert to authenticated with check ((select private.is_admin()));
create policy "tables: admin update"
  on public.dining_tables for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "tables: admin delete"
  on public.dining_tables for delete to authenticated using ((select private.is_admin()));

-- ---------- RESERVATIONS ----------
grant select on public.reservations to authenticated;
create policy "reservations: own or staff read"
  on public.reservations for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_staff_or_admin()));

-- ---------- NOTIFICATIONS ----------
grant select, delete on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
create policy "notifications: own read"
  on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy "notifications: own mark read"
  on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "notifications: own delete"
  on public.notifications for delete to authenticated using (user_id = (select auth.uid()));
