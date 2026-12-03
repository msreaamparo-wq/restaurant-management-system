-- =====================================================================
-- DEVELOPMENT SEED DATA (do not run against production)
-- Menu items are sample content for local development / demo only.
-- =====================================================================

insert into public.restaurant_settings (id, restaurant_name, tagline, description, address,
  contact_number, contact_email, delivery_fee, gcash_account_name, gcash_number, gcash_instructions)
values (1, 'Casa Amparo', 'Filipino kitchen & grill',
  'Home-style Filipino dishes cooked to order, from slow-braised adobo to charcoal-grilled liempo.',
  'Poblacion, Tagbilaran City, Bohol', '+63 900 000 0000', 'hello@example.com', 50.00,
  'Casa Amparo', '0900 000 0000',
  'Send the exact total to our GCash number, then enter the 13-digit reference number and upload a screenshot of the receipt.')
on conflict (id) do update set
  restaurant_name = excluded.restaurant_name, tagline = excluded.tagline,
  description = excluded.description, address = excluded.address,
  contact_number = excluded.contact_number, contact_email = excluded.contact_email,
  delivery_fee = excluded.delivery_fee, gcash_account_name = excluded.gcash_account_name,
  gcash_number = excluded.gcash_number, gcash_instructions = excluded.gcash_instructions;

insert into public.categories (name, slug, description, sort_order) values
  ('Starters',  'starters',  'Small plates to share', 1),
  ('Mains',     'mains',     'Rice meals and house specialties', 2),
  ('Grill',     'grill',     'Charcoal-grilled favourites', 3),
  ('Desserts',  'desserts',  'Sweet endings', 4),
  ('Drinks',    'drinks',    'Coolers and coffee', 5)
on conflict (slug) do nothing;

insert into public.products (category_id, name, slug, description, price, image_path, track_stock, stock_quantity, preparation_time, is_featured)
select c.id, v.name, v.slug, v.description, v.price, v.image, v.track, v.stock, v.prep, v.featured
from (values
  ('starters', 'Lumpiang Shanghai', 'lumpiang-shanghai', 'Crisp pork spring rolls with sweet chili dip.', 180.00, 'https://images.unsplash.com/photo-1606525437679-037aca74a3e9?w=900&q=80', false, 0, 12, true),
  ('starters', 'Kinilaw na Tanigue', 'kinilaw-na-tanigue', 'Fresh mackerel cured in coconut vinegar, ginger and chili.', 260.00, 'https://images.unsplash.com/photo-1534604973900-c43ab4c2e0ab?w=900&q=80', true, 20, 10, false),
  ('mains', 'Chicken Adobo', 'chicken-adobo', 'Braised in soy, vinegar, garlic and bay leaf. Served with rice.', 220.00, 'https://images.unsplash.com/photo-1598515214211-89d3c73ae83b?w=900&q=80', false, 0, 20, true),
  ('mains', 'Beef Kare-Kare', 'beef-kare-kare', 'Oxtail and tripe in peanut sauce with bagoong.', 420.00, 'https://images.unsplash.com/photo-1544025162-d76694265947?w=900&q=80', true, 15, 25, true),
  ('mains', 'Sinigang na Baboy', 'sinigang-na-baboy', 'Tamarind pork soup with vegetables.', 340.00, 'https://images.unsplash.com/photo-1547592180-85f173990554?w=900&q=80', false, 0, 20, false),
  ('grill', 'Inihaw na Liempo', 'inihaw-na-liempo', 'Charcoal-grilled pork belly with atchara.', 290.00, 'https://images.unsplash.com/photo-1529692236671-f1f6cf9683ba?w=900&q=80', true, 25, 20, true),
  ('grill', 'Chicken Inasal', 'chicken-inasal', 'Annatto-marinated grilled chicken, Bacolod style.', 240.00, 'https://images.unsplash.com/photo-1532550907401-a500c9a57435?w=900&q=80', false, 0, 20, false),
  ('desserts', 'Leche Flan', 'leche-flan', 'Silky caramel custard.', 120.00, 'https://images.unsplash.com/photo-1528975604071-b4dc52a2d18c?w=900&q=80', true, 30, 5, false),
  ('desserts', 'Halo-Halo', 'halo-halo', 'Shaved ice, sweet beans, ube and leche flan.', 160.00, 'https://images.unsplash.com/photo-1563805042-7684c019e1cb?w=900&q=80', false, 0, 8, false),
  ('drinks', 'Calamansi Cooler', 'calamansi-cooler', 'Fresh calamansi juice with honey.', 90.00, 'https://images.unsplash.com/photo-1621263764928-df1444c5e859?w=900&q=80', false, 0, 3, false),
  ('drinks', 'Barako Coffee', 'barako-coffee', 'Strong Batangas liberica coffee.', 110.00, 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=900&q=80', false, 0, 4, false)
) as v(cat, name, slug, description, price, image, track, stock, prep, featured)
join public.categories c on c.slug = v.cat
on conflict (slug) do nothing;

insert into public.dining_tables (table_number, capacity, location) values
  ('T1', 2, 'Window'), ('T2', 2, 'Window'), ('T3', 4, 'Main hall'),
  ('T4', 4, 'Main hall'), ('T5', 6, 'Main hall'), ('T6', 8, 'Garden')
on conflict (table_number) do nothing;
