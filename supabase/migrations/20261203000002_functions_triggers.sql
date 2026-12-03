-- =====================================================================
-- 0002 HELPERS & TRIGGERS
-- Role helpers live in the non-exposed `private` schema.
-- =====================================================================

-- ---------- Role helpers (SECURITY DEFINER, fixed search_path, non-recursive) ----------
create or replace function private.current_app_role()
returns public.app_role
language sql stable security definer
set search_path = ''
as $$
  select p.role from public.profiles p
  where p.id = auth.uid() and p.is_active
$$;

create or replace function private.is_staff_or_admin()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select coalesce(private.current_app_role() in ('staff', 'admin'), false)
$$;

create or replace function private.is_admin()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select coalesce(private.current_app_role() = 'admin', false)
$$;

revoke all on function private.current_app_role() from public;
revoke all on function private.is_staff_or_admin() from public;
revoke all on function private.is_admin() from public;
grant usage on schema private to authenticated, anon;
grant execute on function private.current_app_role() to authenticated;
grant execute on function private.is_staff_or_admin() to authenticated, anon;
grant execute on function private.is_admin() to authenticated, anon;

-- ---------- updated_at ----------
create or replace function private.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['profiles','restaurant_settings','categories','products','carts',
                           'cart_items','orders','payments','dining_tables','reservations']
  loop
    execute format('create trigger set_updated_at before update on public.%I
                    for each row execute function private.set_updated_at()', t);
  end loop;
end $$;

-- ---------- Profile creation for new auth users ----------
-- Always CUSTOMER. Role from user-editable metadata is NEVER trusted.
create or replace function private.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, phone, role)
  values (
    new.id,
    new.email,
    left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120),
    nullif(left(coalesce(new.raw_user_meta_data ->> 'phone', ''), 30), ''),
    'customer'
  )
  on conflict (id) do nothing;
  return new;
end $$;
revoke all on function private.handle_new_user() from public;

create trigger on_auth_user_created_restaurant
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Accounts that already exist (e.g. a Supabase project shared with other apps) get a CUSTOMER profile too.
insert into public.profiles (id, email, full_name, role)
select u.id, u.email, left(coalesce(u.raw_user_meta_data ->> 'full_name', ''), 120), 'customer'
from auth.users u
on conflict (id) do nothing;

-- ---------- Guard: protected profile columns ----------
-- Even if a grant is misconfigured, non-admins cannot change role/is_active.
create or replace function private.guard_profile_update()
returns trigger language plpgsql set search_path = '' as $$
begin
  if (new.role is distinct from old.role or new.is_active is distinct from old.is_active)
     and current_user in ('authenticated', 'anon') then
    raise exception 'Not allowed to change role or active status' using errcode = '42501';
  end if;
  if new.id <> old.id
     or (new.email is distinct from old.email and current_user in ('authenticated', 'anon')) then
    raise exception 'Not allowed to change identity fields' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger guard_profile_update before update on public.profiles
  for each row execute function private.guard_profile_update();

-- ---------- Order numbers / reservation numbers ----------
create or replace function private.next_order_number()
returns text language sql volatile set search_path = '' as $$
  select 'ORD-' || to_char(now() at time zone 'Asia/Manila', 'YYMMDD') || '-' ||
         lpad(nextval('public.order_number_seq')::text, 5, '0')
$$;

create or replace function private.next_reservation_number()
returns text language sql volatile set search_path = '' as $$
  select 'RSV-' || to_char(now() at time zone 'Asia/Manila', 'YYMMDD') || '-' ||
         lpad(nextval('public.reservation_number_seq')::text, 5, '0')
$$;

-- ---------- Reservation end time ----------
create or replace function private.set_reservation_end()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.reservation_end := new.reservation_date + make_interval(mins => new.duration_minutes);
  return new;
end $$;
create trigger set_reservation_end before insert or update of reservation_date, duration_minutes
  on public.reservations for each row execute function private.set_reservation_end();

-- ---------- Order status history (records every status change) ----------
create or replace function private.record_order_status()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.order_status_history (order_id, changed_by, old_status, new_status, note)
    values (new.id, auth.uid(), null, new.status, 'Order placed');
  elsif new.status is distinct from old.status then
    insert into public.order_status_history (order_id, changed_by, old_status, new_status, note)
    values (new.id, auth.uid(), old.status, new.status,
            nullif(current_setting('app.status_note', true), ''));
  end if;
  return new;
end $$;
revoke all on function private.record_order_status() from public;
create trigger record_order_status after insert or update of status on public.orders
  for each row execute function private.record_order_status();

-- ---------- Protect order money fields & ownership from any later change ----------
create or replace function private.guard_order_update()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.subtotal <> old.subtotal or new.discount <> old.discount
     or new.delivery_fee <> old.delivery_fee or new.tax_amount <> old.tax_amount
     or new.total <> old.total or new.user_id <> old.user_id
     or new.order_number <> old.order_number or new.order_type <> old.order_type then
    raise exception 'Order amounts and ownership are immutable' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger guard_order_update before update on public.orders
  for each row execute function private.guard_order_update();

-- Order items are immutable snapshots
create or replace function private.block_change()
returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception '% on % is not allowed (historical record)', tg_op, tg_table_name using errcode = '42501';
end $$;
create trigger order_items_immutable before update or delete on public.order_items
  for each row execute function private.block_change();
create trigger order_history_immutable before update or delete on public.order_status_history
  for each row execute function private.block_change();
create trigger orders_no_delete before delete on public.orders
  for each row execute function private.block_change();
create trigger payments_no_delete before delete on public.payments
  for each row execute function private.block_change();

-- ---------- Notification helper ----------
create or replace function private.notify(p_user uuid, p_title text, p_message text, p_type text, p_link text default null)
returns void language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, title, message, notification_type, link)
  values (p_user, p_title, p_message, p_type, p_link)
$$;
revoke all on function private.notify(uuid, text, text, text, text) from public;

-- Notify all active staff/admin
create or replace function private.notify_staff(p_title text, p_message text, p_type text, p_link text default null)
returns void language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, title, message, notification_type, link)
  select id, p_title, p_message, p_type, p_link
  from public.profiles where role in ('staff','admin') and is_active
$$;
revoke all on function private.notify_staff(text, text, text, text) from public;

-- ---------- Admin bootstrap (run ONLY from the SQL editor as postgres) ----------
create or replace function private.bootstrap_admin(p_email text)
returns text language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if exists (select 1 from public.profiles where role = 'admin') then
    raise exception 'An admin already exists. Use the admin dashboard to manage staff.';
  end if;
  select id into v_id from auth.users where lower(email) = lower(p_email);
  if v_id is null then
    raise exception 'No auth user with email %. Register the account first.', p_email;
  end if;
  update public.profiles set role = 'admin', is_active = true where id = v_id;
  return 'Admin granted to ' || p_email;
end $$;
revoke all on function private.bootstrap_admin(text) from public, anon, authenticated;
