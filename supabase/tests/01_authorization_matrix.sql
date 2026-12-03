-- =====================================================================
-- AUTHORIZATION + BUSINESS LOGIC TEST MATRIX
-- Run after migrations + seed (see scripts/test-db.sh). Any failure aborts.
-- =====================================================================
\set ON_ERROR_STOP 1
set client_min_messages = warning;

create or replace function public.t_expect_error(p_sql text, p_label text) returns void
language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when others then
    raise notice 'PASS (denied): % -> %', p_label, sqlerrm;
    return;
  end;
  raise exception 'FAIL: expected error for: %', p_label;
end $$;
create or replace function public.t_assert(p_ok boolean, p_label text) returns void
language plpgsql as $$
begin
  if not coalesce(p_ok, false) then raise exception 'FAIL: %', p_label; end if;
  raise notice 'PASS: %', p_label;
end $$;
grant execute on function public.t_expect_error(text, text), public.t_assert(boolean, text) to anon, authenticated;
set client_min_messages = notice;

-- ---------- Users (profile trigger fires) ----------
insert into auth.users (id, email, raw_user_meta_data) values
 ('00000000-0000-0000-0000-00000000000a', 'admin@test.local', '{"full_name":"Owner","role":"admin"}'),
 ('00000000-0000-0000-0000-00000000000b', 'staff@test.local', '{"full_name":"Staff One"}'),
 ('00000000-0000-0000-0000-00000000000c', 'cust1@test.local', '{"full_name":"Customer One","role":"admin"}'),
 ('00000000-0000-0000-0000-00000000000d', 'cust2@test.local', '{"full_name":"Customer Two"}');

select t_assert((select count(*) = 4 from public.profiles where role = 'customer'),
  'new registrations get CUSTOMER even when metadata claims admin');
select private.bootstrap_admin('admin@test.local');
update public.profiles set role = 'staff' where email = 'staff@test.local';   -- what invite-staff does with service role
select t_expect_error($$select private.bootstrap_admin('cust1@test.local')$$, 'second admin bootstrap is refused');

-- ======================= ANON =======================
set role anon;
select t_assert((select count(*) > 0 from public.products), 'anon can browse products');
select t_assert((select count(*) > 0 from public.categories), 'anon can browse categories');
select t_assert((select count(*) = 1 from public.restaurant_settings), 'anon can read restaurant info');
select t_expect_error($$select * from public.orders$$, 'anon cannot read orders');
select t_expect_error($$select * from public.profiles$$, 'anon cannot read profiles');
select t_expect_error($$insert into public.categories(name, slug) values ('x','x')$$, 'anon cannot create category');
select t_expect_error($$select public.place_order('pickup','A','09171234567',null,null,'cash',gen_random_uuid())$$, 'anon cannot place order');
reset role;

-- hide one product: anon must not see unavailable/archived products
update public.products set is_available = false where slug = 'halo-halo';
set role anon;
select t_assert((select count(*) = 0 from public.products where slug = 'halo-halo'), 'anon cannot see unavailable product');
reset role;
update public.products set is_available = true where slug = 'halo-halo';

-- ======================= CUSTOMER 1 =======================
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000c', false);

select t_expect_error($$update public.profiles set role = 'admin' where id = auth.uid()$$, 'customer cannot promote self (role column)');
select t_expect_error($$update public.profiles set is_active = false where id = auth.uid()$$, 'customer cannot change is_active');
update public.profiles set full_name = 'Customer One Updated' where id = auth.uid();
select t_assert((select full_name = 'Customer One Updated' from public.profiles where id = auth.uid()), 'customer can update own name');
select t_assert((select count(*) = 1 from public.profiles), 'customer sees only own profile');

insert into public.carts (user_id) values (auth.uid());
select t_expect_error($$insert into public.carts (user_id) values ('00000000-0000-0000-0000-00000000000d')$$, 'customer cannot create cart for someone else');
insert into public.cart_items (cart_id, product_id, quantity)
select c.id, p.id, 2 from public.carts c, public.products p where p.slug = 'chicken-adobo';
insert into public.cart_items (cart_id, product_id, quantity)
select c.id, p.id, 3 from public.carts c, public.products p where p.slug = 'beef-kare-kare';
select t_expect_error($$insert into public.cart_items (cart_id, product_id, quantity)
  select c.id, p.id, 1 from public.carts c, public.products p where p.slug = 'chicken-adobo'$$, 'unique cart item per product');
update public.products set price = 1 where slug = 'chicken-adobo';  -- RLS silently matches 0 rows
select t_assert((select price = 220 from public.products where slug = 'chicken-adobo'), 'customer cannot change product prices');
select t_expect_error($$insert into public.orders (order_number,user_id,order_type,customer_name,customer_phone,subtotal,total,idempotency_key)
  values ('X', auth.uid(), 'pickup','a','09171234567',1,1,gen_random_uuid())$$, 'customer cannot insert orders directly');

-- place order: prices come from DB (adobo 220*2 + kare-kare 420*3 = 1700) + delivery fee 50
select t_expect_error($$select public.place_order('delivery','Customer One','09171234567','',null,'gcash','11111111-1111-1111-1111-111111111111')$$, 'delivery requires address');
select set_config('t.order', (public.place_order('delivery','Customer One','09171234567','12 Rizal St, Tagbilaran',
        'no onions','gcash','11111111-1111-1111-1111-111111111111')) ->> 'order_id', false);
select t_assert((select total = 1750.00 and subtotal = 1700.00 and delivery_fee = 50 from public.orders
                 where id = current_setting('t.order')::uuid), 'server-side totals are correct');
select t_assert((select count(*) = 0 from public.cart_items), 'cart cleared after order');
select t_assert((public.place_order('delivery','Customer One','09171234567','12 Rizal St, Tagbilaran',
        null,'gcash','11111111-1111-1111-1111-111111111111') ->> 'duplicate')::boolean, 'duplicate submission returns same order');
select t_assert((select count(*) = 1 from public.orders), 'only one order created');
select t_assert((select count(*) = 1 from public.order_status_history), 'order history recorded');
select t_assert((select count(*) >= 1 from public.notifications), 'customer notified');
select t_expect_error($$select public.place_order('pickup','Customer One','09171234567',null,null,'cash',gen_random_uuid())$$, 'empty cart cannot be checked out');
select t_expect_error($$select public.update_order_status(current_setting('t.order')::uuid, 'completed')$$, 'customer cannot set order status');
select t_expect_error($$select public.verify_payment((select id from public.payments), 'paid')$$, 'customer cannot verify own payment');
select t_expect_error($$select public.submit_payment_proof(current_setting('t.order')::uuid, 'REF12345', 'someone-else/x.png')$$, 'proof must be in own folder');
select public.submit_payment_proof(current_setting('t.order')::uuid, '1234567890123',
       auth.uid()::text || '/' || current_setting('t.order') || '/receipt.png');
select t_assert((select payment_status = 'pending_verification' from public.payments), 'payment pending verification after proof');

-- storage: payment proof upload rules
insert into storage.objects (bucket_id, name) values ('payment-proofs', auth.uid()::text || '/' || current_setting('t.order') || '/receipt.png');
select t_expect_error($$insert into storage.objects (bucket_id, name) values ('payment-proofs', '00000000-0000-0000-0000-00000000000d/x/receipt.png')$$, 'cannot upload proof into another user folder');
select t_expect_error($$insert into storage.objects (bucket_id, name) values ('product-images', 'hack.png')$$, 'customer cannot upload product images');

-- reservation
select t_expect_error($$select public.create_reservation(now() + interval '10 minutes', 2, 'Customer One', '09171234567')$$, 'reservation must be in advance');
select set_config('t.res1', (public.create_reservation(date_trunc('hour', now()) + interval '2 days', 4, 'Customer One', '09171234567')) ->> 'reservation_id', false);
select t_expect_error($$select public.manage_reservation(current_setting('t.res1')::uuid, 'confirm', (select id from public.dining_tables limit 1))$$, 'customer cannot confirm reservation');
select t_assert((select count(*) = 0 from public.dining_tables), 'customer sees no dining tables');
reset role;

-- ======================= CUSTOMER 2 (isolation) =======================
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000d', false);
select t_assert((select count(*) = 0 from public.orders), 'customer 2 cannot see customer 1 orders');
select t_assert((select count(*) = 0 from public.payments), 'customer 2 cannot see customer 1 payments');
select t_assert((select count(*) = 0 from public.reservations), 'customer 2 cannot see customer 1 reservations');
select t_assert((select count(*) = 0 from public.cart_items), 'customer 2 cannot see customer 1 cart');
select t_assert((select count(*) = 0 from public.notifications), 'customer 2 cannot see customer 1 notifications');
select t_assert((select count(*) = 0 from storage.objects where bucket_id = 'payment-proofs'), 'customer 2 cannot read customer 1 payment proof');
select t_expect_error($$select public.cancel_my_order(current_setting('t.order')::uuid)$$, 'customer 2 cannot cancel customer 1 order');
select t_expect_error($$select public.admin_dashboard_stats()$$, 'customer cannot read admin stats');
-- customer 2 books a reservation at the same time as customer 1
select set_config('t.res2', (public.create_reservation(date_trunc('hour', now()) + interval '2 days' + interval '30 minutes', 4, 'Customer Two', '09181234567')) ->> 'reservation_id', false);
reset role;

-- ======================= STAFF =======================
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
select t_assert((select count(*) = 1 from public.orders), 'staff sees operational orders');
select t_expect_error($$update public.orders set total = 1 where id = current_setting('t.order')::uuid$$, 'staff cannot modify order totals');
select t_expect_error($$update public.profiles set role = 'admin' where id = auth.uid()$$, 'staff cannot promote self');
select t_expect_error($$select public.admin_set_staff_active('00000000-0000-0000-0000-00000000000b', false)$$, 'staff cannot manage staff accounts');
select t_expect_error($$select public.update_order_status(current_setting('t.order')::uuid, 'completed')$$, 'invalid transition pending->completed rejected');
select public.update_order_status(current_setting('t.order')::uuid, 'confirmed');
select public.update_order_status(current_setting('t.order')::uuid, 'preparing');
select public.update_order_status(current_setting('t.order')::uuid, 'ready');
select t_expect_error($$select public.update_order_status(current_setting('t.order')::uuid, 'completed')$$, 'delivery order must go out_for_delivery first');
select public.update_order_status(current_setting('t.order')::uuid, 'out_for_delivery', 'Rider: Juan');
select public.update_order_status(current_setting('t.order')::uuid, 'completed');
select t_assert((select count(*) = 6 from public.order_status_history), 'every status change recorded');
select t_assert((select count(*) = 1 from storage.objects where bucket_id = 'payment-proofs'), 'staff can view payment proof');
select public.verify_payment((select id from public.payments), 'paid', 'Matched GCash receipt');
select t_assert((select payment_status = 'paid' and verified_by = auth.uid() from public.payments), 'staff verified payment, verifier recorded');
select t_expect_error($$select public.verify_payment((select id from public.payments), 'refunded')$$, 'staff cannot refund (admin only)');

-- reservations + double booking
select set_config('t.table4', (select id::text from public.dining_tables where table_number = 'T3'), false);
select t_expect_error($$select public.manage_reservation(current_setting('t.res1')::uuid, 'confirm', (select id from public.dining_tables where table_number='T1'))$$, 'table capacity is enforced');
select public.manage_reservation(current_setting('t.res1')::uuid, 'confirm', current_setting('t.table4')::uuid);
select t_assert((select count(*) = 0 from public.available_tables(current_setting('t.res2')::uuid) where id = current_setting('t.table4')::uuid), 'booked table not offered as available');
select t_expect_error($$select public.manage_reservation(current_setting('t.res2')::uuid, 'confirm', current_setting('t.table4')::uuid)$$, 'overlapping booking on same table blocked');
reset role;
select t_expect_error($$update public.reservations set status = 'confirmed', table_id = current_setting('t.table4')::uuid where id = current_setting('t.res2')::uuid$$, 'exclusion constraint blocks double booking even for direct SQL');
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
select public.manage_reservation(current_setting('t.res2')::uuid, 'confirm', (select id from public.dining_tables where table_number = 'T4'));
select public.manage_reservation(current_setting('t.res1')::uuid, 'seat');
select public.manage_reservation(current_setting('t.res1')::uuid, 'complete');
reset role;

-- ======================= ADMIN =======================
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
insert into public.categories (name, slug) values ('Specials', 'specials');
update public.products set price = 230 where slug = 'chicken-adobo';
select t_assert((select unit_price = 220 from public.order_items where product_name_snapshot = 'Chicken Adobo'), 'price change does not alter historical order snapshot');
select t_expect_error($$delete from public.orders$$, 'historical orders cannot be deleted');
select public.admin_set_staff_active('00000000-0000-0000-0000-00000000000b', false);
select t_assert(((public.admin_sales_report(current_date - 1, current_date + 1)) ->> 'revenue')::numeric = 1750, 'sales report revenue from real data');
select t_assert(((public.admin_dashboard_stats()) ->> 'orders_completed')::int = 1, 'dashboard stats from real data');
reset role;

-- deactivated staff loses access
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
select t_assert((select count(*) = 0 from public.orders), 'deactivated staff loses order access');
reset role;

-- ======================= STOCK =======================
select t_assert((select stock_quantity = 12 from public.products where slug = 'beef-kare-kare'), 'stock decremented atomically (15-3)');

\echo ALL AUTHORIZATION TESTS PASSED
