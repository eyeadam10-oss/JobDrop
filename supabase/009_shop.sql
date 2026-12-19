-- =====================================================================
-- JobDrop Shop: new and used work gear sold by JobDrop itself. Only staff
-- (admins) add products; members buy them by card. Run AFTER
-- 008_marketplace.sql, once, in Supabase:
--   Dashboard → SQL Editor → New query → paste this whole file → Run
-- It is safe to run again.
--
-- How it works:
--   1. Staff add products in Admin Control → Shop products, with photos,
--      a price, how many are in stock, a delivery price (or none, for
--      collection only) and whether the item can be collected.
--   2. A member fills a basket and presses "Pay securely". The website's
--      server code calls shop_reserve_order(): the prices come from here,
--      never from the browser, and the items are held for 35 minutes while
--      the member pays on Stripe's page.
--   3. When Stripe confirms the payment, the server calls
--      shop_record_payment(): the order becomes Paid and the stock goes down.
--   4. Staff mark each order as sent / ready to collect / completed (or
--      cancelled / refunded) in Admin Control → Shop orders.
-- Delivery is charged once per order: the highest delivery price in the basket.
-- =====================================================================


-- ---------------------------------------------------------------------
-- Products
-- ---------------------------------------------------------------------
create table if not exists public.shop_products (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 3 and 80),
  description text not null check (char_length(trim(description)) between 20 and 3000),
  category text not null check (category in ('vehicles', 'tools', 'workwear', 'equipment', 'other')),
  condition text not null check (condition in ('new', 'like_new', 'good', 'fair', 'spares')),
  price numeric(10, 2) not null check (price > 0 and price <= 1000000),
  -- Empty: no delivery (collection only). 0: free delivery.
  delivery_price numeric(10, 2) check (delivery_price >= 0 and delivery_price <= 10000),
  collection_available boolean not null default false,
  -- Shown to buyers, e.g. "Collect from Bristol, BS7".
  collection_note text not null default '' check (char_length(collection_note) <= 120),
  stock integer not null default 1 check (stock between 0 and 100000),
  -- Paths in the "shop" storage bucket. The first is the cover photo.
  photos text[] not null default '{}' check (cardinality(photos) between 1 and 6),
  -- Hidden products stay in Admin Control but not in the Shop.
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Every product can be delivered, collected, or both.
  constraint shop_products_can_be_received check (delivery_price is not null or collection_available)
);

create index if not exists shop_products_published_idx on public.shop_products (published);

create or replace function public.shop_products_before_write()
returns trigger
language plpgsql set search_path = ''
as $$
declare
  v_path text;
begin
  foreach v_path in array coalesce(new.photos, '{}') loop
    if v_path not like 'products/%' or v_path like '%..%' then
      raise exception 'Please add the photos again.';
    end if;
  end loop;
  new.updated_at := now();
  if tg_op = 'INSERT' then
    new.created_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists shop_products_before_write on public.shop_products;
create trigger shop_products_before_write
  before insert or update on public.shop_products
  for each row execute function public.shop_products_before_write();

alter table public.shop_products enable row level security;
revoke all on public.shop_products from anon, authenticated;
grant select on public.shop_products to anon, authenticated;
grant insert, update, delete on public.shop_products to authenticated;

drop policy if exists "Everyone can view products in the Shop" on public.shop_products;
create policy "Everyone can view products in the Shop" on public.shop_products
  for select to anon, authenticated
  using (published or (select public.is_admin()));

drop policy if exists "Staff can add products" on public.shop_products;
create policy "Staff can add products" on public.shop_products
  for insert to authenticated
  with check ((select public.is_admin()));

drop policy if exists "Staff can edit products" on public.shop_products;
create policy "Staff can edit products" on public.shop_products
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Staff can remove products" on public.shop_products;
create policy "Staff can remove products" on public.shop_products
  for delete to authenticated
  using ((select public.is_admin()));


-- ---------------------------------------------------------------------
-- Orders. Members can read their own; staff can read all. Nobody writes
-- them directly: only the functions below (and the server code) do.
-- Orders are kept when an account is deleted (sales records), without
-- the link to the account.
-- ---------------------------------------------------------------------
create table if not exists public.shop_orders (
  id uuid primary key default gen_random_uuid(),
  -- The number customers see, e.g. Order 1001.
  order_number bigint generated always as identity (start with 1001),
  user_id uuid references public.profiles (id) on delete set null,
  buyer_name text not null default '',
  buyer_email text not null default '',
  -- pending: waiting for payment · paid: to be sent or collected · dispatched: sent ·
  -- ready: ready to collect · completed: delivered or collected · cancelled · refunded
  status text not null default 'pending' check (status in ('pending', 'paid', 'dispatched', 'ready', 'completed', 'cancelled', 'refunded')),
  fulfilment text not null check (fulfilment in ('delivery', 'collection')),
  items_pence integer not null check (items_pence > 0),
  delivery_pence integer not null default 0 check (delivery_pence >= 0),
  total_pence integer not null check (total_pence > 0),
  stripe_session_id text unique,
  stripe_payment_intent text,
  ship_name text,
  ship_line1 text,
  ship_line2 text,
  ship_city text,
  ship_postcode text,
  ship_country text,
  phone text,
  -- For staff only: tracking numbers, collection times and so on.
  staff_note text not null default '' check (char_length(staff_note) <= 1000),
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  dispatched_at timestamptz,
  completed_at timestamptz,
  cancelled_at timestamptz
);

create index if not exists shop_orders_user_idx on public.shop_orders (user_id);
create index if not exists shop_orders_status_idx on public.shop_orders (status, created_at);

create table if not exists public.shop_order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.shop_orders (id) on delete cascade,
  -- Kept as it was at the time of the order, even if the product changes or is removed.
  product_id uuid references public.shop_products (id) on delete set null,
  title text not null,
  photo text,
  unit_pence integer not null check (unit_pence > 0),
  quantity integer not null check (quantity between 1 and 100)
);

create index if not exists shop_order_items_order_idx on public.shop_order_items (order_id);
create index if not exists shop_order_items_product_idx on public.shop_order_items (product_id);

alter table public.shop_orders enable row level security;
alter table public.shop_order_items enable row level security;
revoke all on public.shop_orders from anon, authenticated;
revoke all on public.shop_order_items from anon, authenticated;
grant select on public.shop_orders to authenticated;
grant select on public.shop_order_items to authenticated;

drop policy if exists "Buyers see their own orders, staff see all" on public.shop_orders;
create policy "Buyers see their own orders, staff see all" on public.shop_orders
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists "Buyers see their own order items, staff see all" on public.shop_order_items;
create policy "Buyers see their own order items, staff see all" on public.shop_order_items
  for select to authenticated
  using (
    exists (
      select 1 from public.shop_orders o
      where o.id = shop_order_items.order_id
        and (o.user_id = (select auth.uid()) or (select public.is_admin()))
    )
  );


-- ---------------------------------------------------------------------
-- How many of a product can still be bought: the stock, minus what is
-- held for people paying right now. Read it as products?select=*,available_stock
-- ---------------------------------------------------------------------
create or replace function public.available_stock(p public.shop_products)
returns integer
language sql stable security definer set search_path = ''
as $$
  select greatest(0, p.stock - coalesce((
    select sum(i.quantity)
      from public.shop_order_items i
      join public.shop_orders o on o.id = i.order_id
     where i.product_id = p.id
       and o.status = 'pending'
       and o.created_at > now() - interval '35 minutes'
  ), 0))::integer;
$$;

revoke all on function public.available_stock(public.shop_products) from public;
grant execute on function public.available_stock(public.shop_products) to anon, authenticated, service_role;


-- ---------------------------------------------------------------------
-- Called by the server code when a member presses "Pay securely".
-- p_items: [{"product_id": "...", "quantity": 2}, ...]
-- Checks every product and the stock, holds the items, and returns the
-- order with prices from the database.
-- ---------------------------------------------------------------------
create or replace function public.shop_reserve_order(p_user uuid, p_email text, p_items jsonb, p_fulfilment text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_name text;
  v_line record;
  v_product public.shop_products%rowtype;
  v_available integer;
  v_items_pence integer := 0;
  v_delivery_pence integer := 0;
  v_order public.shop_orders%rowtype;
  v_lines jsonb := '[]'::jsonb;
begin
  if p_fulfilment not in ('delivery', 'collection') then
    raise exception 'Choose delivery or collection.';
  end if;
  select p.full_name into v_name from public.profiles p where p.id = p_user;
  if not found then
    raise exception 'Please log in to buy from the JobDrop Shop.';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Your basket is empty.';
  end if;
  if jsonb_array_length(p_items) > 30 then
    raise exception 'Please buy up to 30 different products at a time.';
  end if;

  -- Hold the products (in a fixed order, so two buyers can't block each other).
  perform 1 from public.shop_products sp
   where sp.id in (select (e ->> 'product_id')::uuid from jsonb_array_elements(p_items) e)
   order by sp.id
   for update;

  for v_line in
    select (e ->> 'product_id')::uuid as product_id, sum((e ->> 'quantity')::integer)::integer as quantity
      from jsonb_array_elements(p_items) e
     group by 1
  loop
    select * into v_product from public.shop_products sp where sp.id = v_line.product_id;
    if not found or not v_product.published then
      raise exception 'One of the products in your basket is no longer in the Shop. Remove it and try again.';
    end if;
    if v_line.quantity is null or v_line.quantity < 1 or v_line.quantity > 100 then
      raise exception 'Choose between 1 and 100 of "%".', v_product.title;
    end if;
    v_available := public.available_stock(v_product);
    if v_available = 0 then
      raise exception '"%" has just sold out. Remove it from your basket and try again.', v_product.title;
    end if;
    if v_line.quantity > v_available then
      raise exception 'Only % of "%" left. Lower the number in your basket and try again.', v_available, v_product.title;
    end if;
    if p_fulfilment = 'delivery' and v_product.delivery_price is null then
      raise exception '"%" can only be collected. Choose collection, or remove it from your basket.', v_product.title;
    end if;
    if p_fulfilment = 'collection' and not v_product.collection_available then
      raise exception '"%" can''t be collected. Choose delivery, or remove it from your basket.', v_product.title;
    end if;

    v_items_pence := v_items_pence + round(v_product.price * 100)::integer * v_line.quantity;
    if p_fulfilment = 'delivery' then
      v_delivery_pence := greatest(v_delivery_pence, round(v_product.delivery_price * 100)::integer);
    end if;
    v_lines := v_lines || jsonb_build_object(
      'product_id', v_product.id,
      'title', v_product.title,
      'photo', v_product.photos[1],
      'unit_pence', round(v_product.price * 100)::integer,
      'quantity', v_line.quantity
    );
  end loop;

  insert into public.shop_orders (user_id, buyer_name, buyer_email, fulfilment, items_pence, delivery_pence, total_pence)
  values (p_user, coalesce(v_name, ''), coalesce(p_email, ''), p_fulfilment, v_items_pence, v_delivery_pence, v_items_pence + v_delivery_pence)
  returning * into v_order;

  insert into public.shop_order_items (order_id, product_id, title, photo, unit_pence, quantity)
  select v_order.id, (l ->> 'product_id')::uuid, l ->> 'title', l ->> 'photo', (l ->> 'unit_pence')::integer, (l ->> 'quantity')::integer
    from jsonb_array_elements(v_lines) l;

  return jsonb_build_object(
    'order_id', v_order.id,
    'order_number', v_order.order_number,
    'items', v_lines,
    'delivery_pence', v_delivery_pence,
    'total_pence', v_order.total_pence
  );
end;
$$;

revoke all on function public.shop_reserve_order(uuid, text, jsonb, text) from public, anon, authenticated;
grant execute on function public.shop_reserve_order(uuid, text, jsonb, text) to service_role;


-- Called by the server code when Stripe confirms the payment. Safe to call more than once.
-- p_ship: {"name","line1","line2","city","postcode","country"} for deliveries.
create or replace function public.shop_record_payment(
  p_order uuid,
  p_session text,
  p_amount integer,
  p_payment_intent text,
  p_ship jsonb default null,
  p_email text default null,
  p_phone text default null
)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_order public.shop_orders%rowtype;
  v_item record;
begin
  select * into v_order from public.shop_orders o where o.id = p_order for update;
  if not found then
    return 'order_missing';
  end if;
  if v_order.stripe_session_id is distinct from p_session then
    raise exception 'This payment is not for this order.';
  end if;
  if v_order.paid_at is not null then
    return 'already_recorded';
  end if;
  if p_amount is distinct from v_order.total_pence then
    raise exception 'The amount paid does not match the order.';
  end if;

  update public.shop_orders
     set status = 'paid',
         paid_at = now(),
         cancelled_at = null,
         stripe_payment_intent = p_payment_intent,
         buyer_email = case when coalesce(p_email, '') <> '' then p_email else buyer_email end,
         phone = nullif(trim(coalesce(p_phone, '')), ''),
         ship_name = p_ship ->> 'name',
         ship_line1 = p_ship ->> 'line1',
         ship_line2 = nullif(p_ship ->> 'line2', ''),
         ship_city = p_ship ->> 'city',
         ship_postcode = p_ship ->> 'postcode',
         ship_country = p_ship ->> 'country'
   where id = v_order.id;

  -- The stock goes down only now, once the money has been taken.
  for v_item in select i.product_id, i.quantity from public.shop_order_items i where i.order_id = v_order.id and i.product_id is not null loop
    update public.shop_products set stock = greatest(0, stock - v_item.quantity) where id = v_item.product_id;
  end loop;
  return 'paid';
end;
$$;

revoke all on function public.shop_record_payment(uuid, text, integer, text, jsonb, text, text) from public, anon, authenticated;
grant execute on function public.shop_record_payment(uuid, text, integer, text, jsonb, text, text) to service_role;


-- Called by the server code when a member comes back from Stripe without paying:
-- frees the items they were holding. Only their own order, only while unpaid.
create or replace function public.shop_cancel_order(p_order uuid, p_user uuid)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_order public.shop_orders%rowtype;
begin
  select * into v_order from public.shop_orders o where o.id = p_order for update;
  if not found or v_order.user_id is distinct from p_user then
    return 'order_missing';
  end if;
  if v_order.status <> 'pending' then
    return v_order.status;
  end if;
  update public.shop_orders set status = 'cancelled', cancelled_at = now() where id = v_order.id;
  return 'cancelled';
end;
$$;

revoke all on function public.shop_cancel_order(uuid, uuid) from public, anon, authenticated;
grant execute on function public.shop_cancel_order(uuid, uuid) to service_role;


-- Admin Control → Shop orders: staff move a paid order along, and can put the
-- items back in stock when an order is cancelled or refunded. Refunding the
-- money itself is done in Stripe (Payments → the payment → Refund).
create or replace function public.shop_set_order_status(p_order uuid, p_status text, p_note text default null, p_restock boolean default false)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_order public.shop_orders%rowtype;
  v_item record;
begin
  if not public.is_admin() then
    raise exception 'Only JobDrop staff can change orders.' using errcode = '42501';
  end if;
  if p_status not in ('paid', 'dispatched', 'ready', 'completed', 'cancelled', 'refunded') then
    raise exception 'Unknown order status.';
  end if;
  select * into v_order from public.shop_orders o where o.id = p_order for update;
  if not found then
    raise exception 'This order was not found.';
  end if;
  if v_order.paid_at is null then
    raise exception 'This order was never paid for.';
  end if;

  update public.shop_orders
     set status = p_status,
         staff_note = case when p_note is null then staff_note else left(trim(p_note), 1000) end,
         dispatched_at = case when p_status in ('dispatched', 'ready') and dispatched_at is null then now() else dispatched_at end,
         completed_at = case when p_status = 'completed' then coalesce(completed_at, now()) else completed_at end,
         cancelled_at = case when p_status in ('cancelled', 'refunded') then coalesce(cancelled_at, now()) else null end
   where id = v_order.id;

  if coalesce(p_restock, false) and p_status in ('cancelled', 'refunded') and v_order.status not in ('cancelled', 'refunded') then
    for v_item in select i.product_id, i.quantity from public.shop_order_items i where i.order_id = v_order.id and i.product_id is not null loop
      update public.shop_products set stock = least(100000, stock + v_item.quantity) where id = v_item.product_id;
    end loop;
  end if;
end;
$$;

revoke all on function public.shop_set_order_status(uuid, text, text, boolean) from public, anon;
grant execute on function public.shop_set_order_status(uuid, text, text, boolean) to authenticated;


-- ---------------------------------------------------------------------
-- Photos: a public bucket (anyone can see product photos), up to 5 MB each,
-- JPG, PNG or WebP. Only staff can add or remove them, in a "products" folder.
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('shop', 'shop', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Staff can upload shop photos" on storage.objects;
create policy "Staff can upload shop photos" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'shop' and (storage.foldername(name))[1] = 'products' and (select public.is_admin()));

drop policy if exists "Staff can list shop photos" on storage.objects;
create policy "Staff can list shop photos" on storage.objects
  for select to authenticated
  using (bucket_id = 'shop' and (select public.is_admin()));

drop policy if exists "Staff can remove shop photos" on storage.objects;
create policy "Staff can remove shop photos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'shop' and (select public.is_admin()));
