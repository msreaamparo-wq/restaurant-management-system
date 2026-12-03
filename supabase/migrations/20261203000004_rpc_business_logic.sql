-- =====================================================================
-- 0004 BUSINESS-LOGIC RPCs
-- All are SECURITY DEFINER with a fixed empty search_path, identify the
-- caller ONLY through auth.uid(), check roles server-side and run in a
-- single transaction (all writes succeed or roll back together).
-- Execution is granted to `authenticated` only.
-- =====================================================================

-- ---------------------------------------------------------------------
-- PLACE ORDER  (called by the place-order Edge Function with the user's JWT)
-- ---------------------------------------------------------------------
create or replace function public.place_order(
  p_order_type       public.order_type,
  p_customer_name    text,
  p_customer_phone   text,
  p_delivery_address text,
  p_notes            text,
  p_payment_method   public.payment_method,
  p_idempotency_key  uuid
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid       uuid := auth.uid();
  v_settings  public.restaurant_settings%rowtype;
  v_cart_id   uuid;
  v_existing  public.orders%rowtype;
  v_item      record;
  v_count     int := 0;
  v_subtotal  numeric(10,2) := 0;
  v_fee       numeric(10,2) := 0;
  v_tax       numeric(10,2) := 0;
  v_total     numeric(10,2);
  v_order_id  uuid;
  v_order_no  text;
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if not exists (select 1 from public.profiles where id = v_uid and is_active) then
    raise exception 'Account is inactive' using errcode = '42501';
  end if;
  if p_idempotency_key is null then
    raise exception 'Missing idempotency key' using errcode = '22023';
  end if;

  -- Lock the customer's cart: serialises concurrent/duplicate checkouts.
  select id into v_cart_id from public.carts where user_id = v_uid for update;

  -- Duplicate submission? Return the original order instead of creating a new one.
  select * into v_existing from public.orders where user_id = v_uid and idempotency_key = p_idempotency_key;
  if found then
    return jsonb_build_object('order_id', v_existing.id, 'order_number', v_existing.order_number,
                              'total', v_existing.total, 'duplicate', true);
  end if;

  if v_cart_id is null then
    raise exception 'Your cart is empty' using errcode = 'P0001';
  end if;

  select * into v_settings from public.restaurant_settings where id = 1;

  -- Validate fulfilment details
  p_customer_name  := btrim(coalesce(p_customer_name, ''));
  p_customer_phone := btrim(coalesce(p_customer_phone, ''));
  p_delivery_address := nullif(btrim(coalesce(p_delivery_address, '')), '');
  if char_length(p_customer_name) < 2 then raise exception 'Customer name is required' using errcode = 'P0001'; end if;
  if p_customer_phone !~ '^[0-9+()\- ]{7,20}$' then raise exception 'A valid phone number is required' using errcode = 'P0001'; end if;
  if p_order_type = 'delivery' then
    if not v_settings.delivery_enabled then raise exception 'Delivery is currently unavailable' using errcode = 'P0001'; end if;
    if p_delivery_address is null or char_length(p_delivery_address) < 5 then
      raise exception 'Delivery address is required' using errcode = 'P0001';
    end if;
    v_fee := v_settings.delivery_fee;
  else
    if not v_settings.pickup_enabled then raise exception 'Pickup is currently unavailable' using errcode = 'P0001'; end if;
    p_delivery_address := null;
  end if;

  -- Validate items using CURRENT database prices; lock product rows (ordered to avoid deadlocks)
  for v_item in
    select ci.product_id, ci.quantity, p.name, p.price, p.is_active, p.is_available,
           p.track_stock, p.stock_quantity
    from public.cart_items ci
    join public.products p on p.id = ci.product_id
    where ci.cart_id = v_cart_id
    order by p.id
    for update of p
  loop
    v_count := v_count + 1;
    if not v_item.is_active or not v_item.is_available then
      raise exception '"%" is no longer available', v_item.name using errcode = 'P0001';
    end if;
    if v_item.track_stock and v_item.stock_quantity < v_item.quantity then
      raise exception 'Only % left of "%"', v_item.stock_quantity, v_item.name using errcode = 'P0001';
    end if;
    v_subtotal := v_subtotal + v_item.price * v_item.quantity;
  end loop;

  if v_count = 0 then
    raise exception 'Your cart is empty' using errcode = 'P0001';
  end if;
  if v_subtotal < v_settings.min_order_amount then
    raise exception 'Minimum order is %', v_settings.min_order_amount using errcode = 'P0001';
  end if;

  v_tax   := round(v_subtotal * v_settings.tax_rate, 2);
  v_total := v_subtotal + v_fee + v_tax;          -- discount = 0 (no promo engine yet)
  v_order_no := private.next_order_number();

  insert into public.orders (order_number, user_id, order_type, status, customer_name, customer_phone,
                             delivery_address, notes, subtotal, discount, delivery_fee, tax_amount,
                             total, idempotency_key)
  values (v_order_no, v_uid, p_order_type, 'pending', p_customer_name, p_customer_phone,
          p_delivery_address, nullif(left(btrim(coalesce(p_notes,'')), 500), ''),
          v_subtotal, 0, v_fee, v_tax, v_total, p_idempotency_key)
  returning id into v_order_id;

  insert into public.order_items (order_id, product_id, product_name_snapshot, unit_price, quantity, line_total)
  select v_order_id, p.id, p.name, p.price, ci.quantity, p.price * ci.quantity
  from public.cart_items ci join public.products p on p.id = ci.product_id
  where ci.cart_id = v_cart_id;

  insert into public.payments (order_id, payment_method, payment_status, amount)
  values (v_order_id, p_payment_method, 'unpaid', v_total);

  -- Atomic stock decrement (only tracked products)
  update public.products p
     set stock_quantity = p.stock_quantity - ci.quantity
    from public.cart_items ci
   where ci.cart_id = v_cart_id and ci.product_id = p.id and p.track_stock;

  -- Clear cart only after everything above succeeded (same transaction)
  delete from public.cart_items where cart_id = v_cart_id;

  perform private.notify(v_uid, 'Order received',
    'Your order ' || v_order_no || ' was placed and is waiting for confirmation.', 'order',
    '/orders/' || v_order_id);
  perform private.notify_staff('New order ' || v_order_no,
    initcap(p_order_type::text) || ' order from ' || p_customer_name || ' — ' ||
    v_settings.currency_code || ' ' || v_total, 'order', '/staff/orders/' || v_order_id);

  return jsonb_build_object('order_id', v_order_id, 'order_number', v_order_no,
                            'total', v_total, 'duplicate', false);
end $$;

-- ---------------------------------------------------------------------
-- ORDER STATUS TRANSITIONS
-- ---------------------------------------------------------------------
create or replace function private.order_transition_allowed(
  p_type public.order_type, p_from public.order_status, p_to public.order_status)
returns boolean language sql immutable set search_path = '' as $$
  select case p_from
    when 'pending'          then p_to in ('confirmed', 'rejected', 'cancelled')
    when 'confirmed'        then p_to in ('preparing', 'cancelled')
    when 'preparing'        then p_to in ('ready', 'cancelled')
    when 'ready'            then (p_type = 'delivery' and p_to = 'out_for_delivery')
                              or (p_type = 'pickup' and p_to = 'completed')
    when 'out_for_delivery' then p_to = 'completed'
    else false
  end
$$;

create or replace function private.restore_stock(p_order_id uuid)
returns void language sql security definer set search_path = '' as $$
  update public.products p
     set stock_quantity = p.stock_quantity + oi.quantity
    from public.order_items oi
   where oi.order_id = p_order_id and oi.product_id = p.id and p.track_stock
$$;
revoke all on function private.restore_stock(uuid) from public;

create or replace function public.update_order_status(
  p_order_id uuid, p_new_status public.order_status, p_note text default null)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
  v_msg   text;
begin
  if not private.is_staff_or_admin() then
    raise exception 'Only staff can update order status' using errcode = '42501';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'Order not found' using errcode = 'P0002'; end if;

  if not private.order_transition_allowed(v_order.order_type, v_order.status, p_new_status) then
    raise exception 'Cannot change order from % to %', v_order.status, p_new_status using errcode = 'P0001';
  end if;

  perform set_config('app.status_note', left(coalesce(p_note, ''), 300), true);
  update public.orders set status = p_new_status where id = p_order_id;

  if p_new_status in ('rejected', 'cancelled') then
    perform private.restore_stock(p_order_id);
  end if;

  v_msg := case p_new_status
    when 'confirmed'        then 'Your order was confirmed by the restaurant.'
    when 'preparing'        then 'The kitchen is preparing your order.'
    when 'ready'            then case when v_order.order_type = 'pickup'
                                      then 'Your order is ready for pickup.'
                                      else 'Your order is ready and will be dispatched soon.' end
    when 'out_for_delivery' then 'Your order is on the way.'
    when 'completed'        then 'Your order is completed. Thank you!'
    when 'rejected'         then 'Sorry, your order was rejected.' || coalesce(' Reason: ' || p_note, '')
    when 'cancelled'        then 'Your order was cancelled.' || coalesce(' Reason: ' || p_note, '')
  end;
  perform private.notify(v_order.user_id, 'Order ' || v_order.order_number, v_msg, 'order',
                         '/orders/' || v_order.id);

  return jsonb_build_object('order_id', p_order_id, 'status', p_new_status);
end $$;

-- Customer may cancel their own order while it is still pending
create or replace function public.cancel_my_order(p_order_id uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare v_order public.orders%rowtype;
begin
  select * into v_order from public.orders
   where id = p_order_id and user_id = auth.uid() for update;
  if not found then raise exception 'Order not found' using errcode = 'P0002'; end if;
  if v_order.status <> 'pending' then
    raise exception 'Only pending orders can be cancelled' using errcode = 'P0001';
  end if;
  perform set_config('app.status_note', 'Cancelled by customer', true);
  update public.orders set status = 'cancelled' where id = p_order_id;
  perform private.restore_stock(p_order_id);
  perform private.notify_staff('Order ' || v_order.order_number || ' cancelled',
    'The customer cancelled this order.', 'order', '/staff/orders/' || p_order_id);
  return jsonb_build_object('order_id', p_order_id, 'status', 'cancelled');
end $$;

-- ---------------------------------------------------------------------
-- PAYMENTS
-- ---------------------------------------------------------------------
-- Customer submits GCash reference + proof (file already uploaded to private bucket)
create or replace function public.submit_payment_proof(
  p_order_id uuid, p_reference_code text, p_proof_path text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_pay public.payments%rowtype;
  v_order public.orders%rowtype;
begin
  select * into v_order from public.orders where id = p_order_id and user_id = v_uid;
  if not found then raise exception 'Order not found' using errcode = 'P0002'; end if;

  select * into v_pay from public.payments where order_id = p_order_id for update;
  if v_pay.payment_method <> 'gcash' then
    raise exception 'This order is not a GCash payment' using errcode = 'P0001';
  end if;
  if v_pay.payment_status not in ('unpaid', 'failed') then
    raise exception 'Payment proof was already submitted' using errcode = 'P0001';
  end if;
  if v_order.status in ('cancelled', 'rejected') then
    raise exception 'Order is no longer active' using errcode = 'P0001';
  end if;
  p_reference_code := btrim(coalesce(p_reference_code, ''));
  if p_reference_code !~ '^[A-Za-z0-9\-]{4,40}$' then
    raise exception 'Enter a valid GCash reference number' using errcode = 'P0001';
  end if;
  -- proof must live in the caller's own folder of the private bucket
  if p_proof_path is null or p_proof_path not like v_uid::text || '/%' or p_proof_path like '%..%' then
    raise exception 'Invalid proof file' using errcode = 'P0001';
  end if;

  update public.payments
     set reference_code = p_reference_code, proof_path = p_proof_path,
         payment_status = 'pending_verification', verified_by = null, verified_at = null,
         verification_note = null
   where id = v_pay.id;

  perform private.notify_staff('GCash proof for ' || v_order.order_number,
    'A customer submitted GCash payment proof for verification.', 'payment',
    '/staff/payments');
  return jsonb_build_object('payment_id', v_pay.id, 'payment_status', 'pending_verification');
end $$;

-- Staff/admin verify or update a payment
create or replace function public.verify_payment(
  p_payment_id uuid, p_new_status public.payment_status, p_note text default null)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_pay public.payments%rowtype;
  v_order public.orders%rowtype;
  v_ok boolean;
begin
  if not private.is_staff_or_admin() then
    raise exception 'Only staff can verify payments' using errcode = '42501';
  end if;
  select * into v_pay from public.payments where id = p_payment_id for update;
  if not found then raise exception 'Payment not found' using errcode = 'P0002'; end if;
  select * into v_order from public.orders where id = v_pay.order_id;

  v_ok := case
    -- GCash: only a submitted proof can be approved or declined
    when v_pay.payment_method = 'gcash' and v_pay.payment_status = 'pending_verification'
      then p_new_status in ('paid', 'failed')
    -- Cash: collected at pickup/delivery
    when v_pay.payment_method = 'cash' and v_pay.payment_status = 'unpaid'
      then p_new_status in ('paid', 'failed')
    -- Refunds are admin-only
    when v_pay.payment_status = 'paid' then p_new_status = 'refunded' and private.is_admin()
    else false
  end;
  if not v_ok then
    raise exception 'Cannot change payment from % to %', v_pay.payment_status, p_new_status using errcode = 'P0001';
  end if;

  update public.payments
     set payment_status = p_new_status, verified_by = auth.uid(), verified_at = now(),
         verification_note = nullif(left(coalesce(p_note, ''), 300), '')
   where id = p_payment_id;

  perform private.notify(v_order.user_id, 'Payment ' || replace(p_new_status::text, '_', ' '),
    case p_new_status
      when 'paid' then 'Your payment for ' || v_order.order_number || ' was verified.'
      when 'failed' then 'We could not verify your payment for ' || v_order.order_number || '.'
                         || coalesce(' Note: ' || p_note, '') || ' You may re-submit your proof.'
      else 'Your payment for ' || v_order.order_number || ' was refunded.'
    end, 'payment', '/orders/' || v_order.id);

  return jsonb_build_object('payment_id', p_payment_id, 'payment_status', p_new_status);
end $$;

-- ---------------------------------------------------------------------
-- RESERVATIONS
-- ---------------------------------------------------------------------
create or replace function public.create_reservation(
  p_reservation_date timestamptz, p_party_size int, p_customer_name text,
  p_customer_phone text, p_special_requests text default null)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_s public.restaurant_settings%rowtype;
  v_id uuid;
  v_no text;
begin
  if v_uid is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  select * into v_s from public.restaurant_settings where id = 1;
  if not v_s.reservations_enabled then
    raise exception 'Reservations are currently closed' using errcode = 'P0001';
  end if;
  if p_reservation_date < now() + interval '1 hour' then
    raise exception 'Reservations must be at least 1 hour in advance' using errcode = 'P0001';
  end if;
  if p_reservation_date > now() + interval '90 days' then
    raise exception 'Reservations can be made up to 90 days ahead' using errcode = 'P0001';
  end if;
  if p_party_size < 1 or p_party_size > v_s.max_party_size then
    raise exception 'Party size must be between 1 and %', v_s.max_party_size using errcode = 'P0001';
  end if;
  if char_length(btrim(coalesce(p_customer_name, ''))) < 2 then
    raise exception 'Name is required' using errcode = 'P0001';
  end if;
  if btrim(coalesce(p_customer_phone, '')) !~ '^[0-9+()\- ]{7,20}$' then
    raise exception 'A valid phone number is required' using errcode = 'P0001';
  end if;
  if (select count(*) from public.reservations
       where user_id = v_uid and status = 'pending') >= 3 then
    raise exception 'You already have 3 pending reservation requests' using errcode = 'P0001';
  end if;

  v_no := private.next_reservation_number();
  insert into public.reservations (reservation_number, user_id, customer_name, customer_phone,
                                   reservation_date, party_size, duration_minutes, special_requests)
  values (v_no, v_uid, btrim(p_customer_name), btrim(p_customer_phone), p_reservation_date,
          p_party_size, v_s.default_reservation_minutes,
          nullif(left(btrim(coalesce(p_special_requests, '')), 500), ''))
  returning id into v_id;

  perform private.notify(v_uid, 'Reservation requested',
    'Request ' || v_no || ' was received. We will confirm it shortly.', 'reservation', '/reservations');
  perform private.notify_staff('New reservation ' || v_no,
    'Party of ' || p_party_size || ' on ' ||
    to_char(p_reservation_date at time zone 'Asia/Manila', 'Mon DD, HH12:MI AM'),
    'reservation', '/staff/reservations');
  return jsonb_build_object('reservation_id', v_id, 'reservation_number', v_no);
end $$;

create or replace function public.cancel_reservation(p_reservation_id uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare v_r public.reservations%rowtype;
begin
  select * into v_r from public.reservations
   where id = p_reservation_id and user_id = auth.uid() for update;
  if not found then raise exception 'Reservation not found' using errcode = 'P0002'; end if;
  if v_r.status not in ('pending', 'confirmed') or v_r.reservation_date <= now() then
    raise exception 'This reservation can no longer be cancelled' using errcode = 'P0001';
  end if;
  update public.reservations set status = 'cancelled' where id = p_reservation_id;
  perform private.notify_staff('Reservation ' || v_r.reservation_number || ' cancelled',
    'The customer cancelled their reservation.', 'reservation', '/staff/reservations');
  return jsonb_build_object('reservation_id', p_reservation_id, 'status', 'cancelled');
end $$;

-- Tables that can host a reservation (capacity + no overlapping confirmed booking)
create or replace function public.available_tables(p_reservation_id uuid)
returns setof public.dining_tables
language plpgsql stable security definer set search_path = ''
as $$
declare v_r public.reservations%rowtype;
begin
  if not private.is_staff_or_admin() then
    raise exception 'Only staff can view table availability' using errcode = '42501';
  end if;
  select * into v_r from public.reservations where id = p_reservation_id;
  return query
    select t.* from public.dining_tables t
     where t.is_active and t.capacity >= v_r.party_size
       and not exists (
         select 1 from public.reservations o
          where o.table_id = t.id and o.id <> v_r.id
            and o.status in ('confirmed', 'seated')
            and tstzrange(o.reservation_date, o.reservation_end, '[)')
                && tstzrange(v_r.reservation_date, v_r.reservation_end, '[)'))
     order by t.capacity, t.table_number;
end $$;

create or replace function public.manage_reservation(
  p_reservation_id uuid, p_action text, p_table_id uuid default null, p_note text default null)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_r public.reservations%rowtype;
  v_t public.dining_tables%rowtype;
  v_new public.reservation_status;
begin
  if not private.is_staff_or_admin() then
    raise exception 'Only staff can manage reservations' using errcode = '42501';
  end if;
  select * into v_r from public.reservations where id = p_reservation_id for update;
  if not found then raise exception 'Reservation not found' using errcode = 'P0002'; end if;

  if p_action = 'confirm' then
    if v_r.status not in ('pending', 'confirmed') then
      raise exception 'Only pending reservations can be confirmed' using errcode = 'P0001';
    end if;
    select * into v_t from public.dining_tables where id = p_table_id and is_active;
    if not found then raise exception 'Select an active table' using errcode = 'P0001'; end if;
    if v_t.capacity < v_r.party_size then
      raise exception 'Table % seats only %', v_t.table_number, v_t.capacity using errcode = 'P0001';
    end if;
    begin
      update public.reservations set status = 'confirmed', table_id = p_table_id, handled_by = auth.uid()
       where id = p_reservation_id;
    exception when exclusion_violation then
      raise exception 'Table % is already booked at that time', v_t.table_number using errcode = 'P0001';
    end;
    v_new := 'confirmed';
  elsif p_action = 'reject' then
    if v_r.status <> 'pending' then raise exception 'Only pending reservations can be rejected' using errcode = 'P0001'; end if;
    v_new := 'rejected';
  elsif p_action = 'seat' then
    if v_r.status <> 'confirmed' then raise exception 'Only confirmed reservations can be seated' using errcode = 'P0001'; end if;
    v_new := 'seated';
  elsif p_action = 'complete' then
    if v_r.status <> 'seated' then raise exception 'Only seated reservations can be completed' using errcode = 'P0001'; end if;
    v_new := 'completed';
  elsif p_action = 'cancel' then
    if v_r.status not in ('pending', 'confirmed') then raise exception 'Cannot cancel this reservation' using errcode = 'P0001'; end if;
    v_new := 'cancelled';
  else
    raise exception 'Unknown action' using errcode = '22023';
  end if;

  if p_action <> 'confirm' then
    update public.reservations set status = v_new, handled_by = auth.uid() where id = p_reservation_id;
  end if;

  perform private.notify(v_r.user_id, 'Reservation ' || v_r.reservation_number,
    case v_new
      when 'confirmed' then 'Your reservation is confirmed — table ' || v_t.table_number || '.'
      when 'rejected'  then 'Sorry, we cannot accommodate this reservation.' || coalesce(' ' || p_note, '')
      when 'seated'    then 'Welcome! You have been seated.'
      when 'completed' then 'Thank you for dining with us.'
      else 'Your reservation was cancelled by the restaurant.' || coalesce(' ' || p_note, '')
    end, 'reservation', '/reservations');

  return jsonb_build_object('reservation_id', p_reservation_id, 'status', v_new);
end $$;

-- ---------------------------------------------------------------------
-- ADMIN: staff management + reports
-- ---------------------------------------------------------------------
create or replace function public.admin_set_staff_active(p_user_id uuid, p_active boolean)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare v_role public.app_role;
begin
  if not private.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  if p_user_id = auth.uid() then raise exception 'You cannot deactivate yourself' using errcode = 'P0001'; end if;
  select role into v_role from public.profiles where id = p_user_id for update;
  if v_role is distinct from 'staff' then
    raise exception 'Only staff accounts can be changed here' using errcode = 'P0001';
  end if;
  update public.profiles set is_active = p_active where id = p_user_id;
  return jsonb_build_object('user_id', p_user_id, 'is_active', p_active);
end $$;

-- Sales report for a Manila-local date range (inclusive). Revenue = completed orders.
create or replace function public.admin_sales_report(p_from date, p_to date)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_start timestamptz;
  v_end   timestamptz;
  v_result jsonb;
begin
  if not private.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 366 then
    raise exception 'Invalid date range' using errcode = '22023';
  end if;
  v_start := (p_from::timestamp) at time zone 'Asia/Manila';
  v_end   := ((p_to + 1)::timestamp) at time zone 'Asia/Manila';

  with o as (
    select * from public.orders where created_at >= v_start and created_at < v_end
  ),
  days as (
    select d::date as day from generate_series(p_from, p_to, interval '1 day') d
  ),
  daily as (
    select days.day,
           coalesce(sum(o.total) filter (where o.status = 'completed'), 0) as revenue,
           count(o.id) as orders
      from days
      left join o on (o.created_at at time zone 'Asia/Manila')::date = days.day
     group by days.day order by days.day
  ),
  best as (
    select oi.product_name_snapshot as name, sum(oi.quantity)::int as quantity,
           sum(oi.line_total) as revenue
      from public.order_items oi join o on o.id = oi.order_id
     where o.status = 'completed'
     group by oi.product_name_snapshot
     order by sum(oi.quantity) desc limit 10
  )
  select jsonb_build_object(
    'revenue',         (select coalesce(sum(total), 0) from o where status = 'completed'),
    'orders_total',    (select count(*) from o),
    'orders_completed',(select count(*) from o where status = 'completed'),
    'orders_cancelled',(select count(*) from o where status in ('cancelled', 'rejected')),
    'average_order',   (select coalesce(round(avg(total), 2), 0) from o where status = 'completed'),
    'by_status',       (select coalesce(jsonb_object_agg(status, c), '{}'::jsonb)
                          from (select status, count(*) c from o group by status) s),
    'by_type',         (select coalesce(jsonb_object_agg(order_type, c), '{}'::jsonb)
                          from (select order_type, count(*) c from o where status = 'completed' group by order_type) s),
    'by_payment',      (select coalesce(jsonb_object_agg(payment_method, c), '{}'::jsonb)
                          from (select p.payment_method, sum(o.total) c from o join public.payments p on p.order_id = o.id
                                 where o.status = 'completed' group by p.payment_method) s),
    'daily',           (select coalesce(jsonb_agg(jsonb_build_object('day', day, 'revenue', revenue, 'orders', orders)), '[]'::jsonb) from daily),
    'best_sellers',    (select coalesce(jsonb_agg(to_jsonb(best)), '[]'::jsonb) from best)
  ) into v_result;
  return v_result;
end $$;

-- Dashboard headline numbers (Manila-local today / this week / this month)
create or replace function public.admin_dashboard_stats()
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Asia/Manila')::date;
  v_week  date := date_trunc('week', now() at time zone 'Asia/Manila')::date;
  v_month date := date_trunc('month', now() at time zone 'Asia/Manila')::date;
begin
  if not private.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  return jsonb_build_object(
    'sales_total', (select coalesce(sum(total),0) from public.orders where status = 'completed'),
    'sales_today', (select coalesce(sum(total),0) from public.orders where status = 'completed'
                      and created_at >= v_today::timestamp at time zone 'Asia/Manila'),
    'sales_week',  (select coalesce(sum(total),0) from public.orders where status = 'completed'
                      and created_at >= v_week::timestamp at time zone 'Asia/Manila'),
    'sales_month', (select coalesce(sum(total),0) from public.orders where status = 'completed'
                      and created_at >= v_month::timestamp at time zone 'Asia/Manila'),
    'orders_total',     (select count(*) from public.orders),
    'orders_pending',   (select count(*) from public.orders where status = 'pending'),
    'orders_active',    (select count(*) from public.orders where status in ('confirmed','preparing','ready','out_for_delivery')),
    'orders_completed', (select count(*) from public.orders where status = 'completed'),
    'reservations_pending', (select count(*) from public.reservations where status = 'pending'),
    'payments_pending', (select count(*) from public.payments where payment_status = 'pending_verification'),
    'low_stock', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name,
                    'stock_quantity', stock_quantity, 'threshold', low_stock_threshold)), '[]'::jsonb)
                  from public.products where is_active and track_stock and stock_quantity <= low_stock_threshold),
    'unavailable_products', (select count(*) from public.products where is_active and not is_available)
  );
end $$;

-- ---------- Execution grants: authenticated only ----------
revoke all on function public.place_order(public.order_type, text, text, text, text, public.payment_method, uuid) from public, anon;
revoke all on function public.update_order_status(uuid, public.order_status, text) from public, anon;
revoke all on function public.cancel_my_order(uuid) from public, anon;
revoke all on function public.submit_payment_proof(uuid, text, text) from public, anon;
revoke all on function public.verify_payment(uuid, public.payment_status, text) from public, anon;
revoke all on function public.create_reservation(timestamptz, int, text, text, text) from public, anon;
revoke all on function public.cancel_reservation(uuid) from public, anon;
revoke all on function public.available_tables(uuid) from public, anon;
revoke all on function public.manage_reservation(uuid, text, uuid, text) from public, anon;
revoke all on function public.admin_set_staff_active(uuid, boolean) from public, anon;
revoke all on function public.admin_sales_report(date, date) from public, anon;
revoke all on function public.admin_dashboard_stats() from public, anon;

grant execute on function public.place_order(public.order_type, text, text, text, text, public.payment_method, uuid) to authenticated;
grant execute on function public.update_order_status(uuid, public.order_status, text) to authenticated;
grant execute on function public.cancel_my_order(uuid) to authenticated;
grant execute on function public.submit_payment_proof(uuid, text, text) to authenticated;
grant execute on function public.verify_payment(uuid, public.payment_status, text) to authenticated;
grant execute on function public.create_reservation(timestamptz, int, text, text, text) to authenticated;
grant execute on function public.cancel_reservation(uuid) to authenticated;
grant execute on function public.available_tables(uuid) to authenticated;
grant execute on function public.manage_reservation(uuid, text, uuid, text) to authenticated;
grant execute on function public.admin_set_staff_active(uuid, boolean) to authenticated;
grant execute on function public.admin_sales_report(date, date) to authenticated;
grant execute on function public.admin_dashboard_stats() to authenticated;

-- Private helpers are never callable directly by API roles
revoke all on function private.next_order_number() from public, anon, authenticated;
revoke all on function private.next_reservation_number() from public, anon, authenticated;
revoke all on function private.order_transition_allowed(public.order_type, public.order_status, public.order_status) from public, anon, authenticated;
