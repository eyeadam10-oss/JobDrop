-- =====================================================================
-- JobDrop Build: ready-made products, personal prices and orders.
-- Run AFTER 016_jobdrop_build.sql, once, in the Supabase SQL Editor.
-- It is safe to run again.
--
-- How it works:
--   1. The JobDrop team adds ready-made products (a rota tool, an HR tool,
--      a spreadsheet…) in Admin Control → JobDrop Build → Ready-made
--      products, each with a price. A product can include a file (e.g. a
--      spreadsheet) that buyers download straight after paying.
--   2. A logged-in member presses "Buy" on a product. The server
--      (worker/index.ts, POST /api/build-checkout) calls build_order_start:
--      the price comes from here, never from the browser. They pay by card
--      on Stripe's page.
--   3. Someone who wants changes messages the team. The team makes them a
--      personal price (a "personal offer") in Admin Control → Requests and
--      sends them its link. They pay it by card the same way.
--   4. When Stripe confirms the payment, the server calls build_order_paid.
--      The buyer sees the order (and any download) in JobDrop Build →
--      My purchases; the team sees it in Admin Control → Orders.
-- =====================================================================


-- ---------------------------------------------------------------------
-- Spreadsheets join the list of things people can ask JobDrop to build.
-- ---------------------------------------------------------------------
alter table public.build_requests drop constraint if exists build_requests_needs_check;
alter table public.build_requests add constraint build_requests_needs_check
  check (needs <@ array['website', 'hr', 'rota', 'inventory', 'booking', 'shop', 'spreadsheet', 'other'] and cardinality(needs) <= 8);


-- ---------------------------------------------------------------------
-- Ready-made products. Anyone can see the ones that are shown; only the
-- JobDrop team can add, change and remove them.
-- ---------------------------------------------------------------------
create table if not exists public.build_products (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 3 and 80),
  -- One line shown on the product's card.
  summary text not null default '' check (char_length(summary) <= 160),
  description text not null check (char_length(trim(description)) between 20 and 4000),
  category text not null check (category in ('website', 'hr', 'rota', 'inventory', 'booking', 'shop', 'spreadsheet', 'other')),
  -- £1 to £100,000.
  price_pence integer not null check (price_pence between 100 and 10000000),
  -- "What's included", one point each.
  includes text[] not null default '{}' check (cardinality(includes) <= 12),
  -- Paths in the public "build" storage bucket. The first is the cover photo.
  photos text[] not null default '{}' check (cardinality(photos) <= 6),
  -- A file buyers download after paying: a path in the private "build-downloads" bucket.
  download_path text,
  download_name text check (char_length(download_name) <= 120),
  -- Hidden products stay in Admin Control but not on the Ready-made page.
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint build_products_download_complete check ((download_path is null) = (download_name is null))
);

create index if not exists build_products_published_idx on public.build_products (published);

create or replace function public.build_products_before_write()
returns trigger
language plpgsql set search_path = ''
as $$
declare
  v_text text;
begin
  foreach v_text in array coalesce(new.photos, '{}') loop
    if v_text not like 'products/%' or v_text like '%..%' then
      raise exception 'Please add the photos again.';
    end if;
  end loop;
  foreach v_text in array coalesce(new.includes, '{}') loop
    if char_length(v_text) > 200 then
      raise exception 'Each "What''s included" point can be up to 200 characters.';
    end if;
  end loop;
  if new.download_path is not null and (new.download_path not like 'files/%' or new.download_path like '%..%') then
    raise exception 'Please add the download file again.';
  end if;
  new.updated_at := now();
  if tg_op = 'INSERT' then
    new.created_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists build_products_before_write on public.build_products;
create trigger build_products_before_write
  before insert or update on public.build_products
  for each row execute function public.build_products_before_write();

alter table public.build_products enable row level security;
revoke all on public.build_products from anon, authenticated;
grant select on public.build_products to anon, authenticated;
grant insert, update, delete on public.build_products to authenticated;

drop policy if exists "Everyone can view ready-made products" on public.build_products;
create policy "Everyone can view ready-made products" on public.build_products
  for select to anon, authenticated
  using (published or (select public.is_admin()));

drop policy if exists "JobDrop team can add ready-made products" on public.build_products;
create policy "JobDrop team can add ready-made products" on public.build_products
  for insert to authenticated
  with check ((select public.is_admin()));

drop policy if exists "JobDrop team can edit ready-made products" on public.build_products;
create policy "JobDrop team can edit ready-made products" on public.build_products
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "JobDrop team can remove ready-made products" on public.build_products;
create policy "JobDrop team can remove ready-made products" on public.build_products
  for delete to authenticated
  using ((select public.is_admin()));


-- A request can be about one of the ready-made products ("I'd like this, with changes").
alter table public.build_requests add column if not exists product_id uuid references public.build_products (id) on delete set null;


-- ---------------------------------------------------------------------
-- Personal offers: a price the team sets for one person, e.g. a product
-- with changes they asked for. Only the team can see the table; the
-- person sees their offer through its link (build_offer_view below).
-- ---------------------------------------------------------------------
create table if not exists public.build_offers (
  id uuid primary key default gen_random_uuid(),
  request_id uuid references public.build_requests (id) on delete set null,
  product_id uuid references public.build_products (id) on delete set null,
  title text not null check (char_length(trim(title)) between 3 and 80),
  -- What the price includes and what was changed. Shown to the person.
  details text not null default '' check (char_length(details) <= 2000),
  price_pence integer not null check (price_pence between 100 and 10000000),
  -- open: can be paid · paid · withdrawn: the team took it back
  status text not null default 'open' check (status in ('open', 'paid', 'withdrawn')),
  expires_at timestamptz not null default (now() + interval '30 days'),
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

create index if not exists build_offers_request_idx on public.build_offers (request_id);

alter table public.build_offers enable row level security;
revoke all on public.build_offers from anon, authenticated;
grant select, insert, update, delete on public.build_offers to authenticated;

drop policy if exists "JobDrop team can view personal offers" on public.build_offers;
create policy "JobDrop team can view personal offers" on public.build_offers
  for select to authenticated
  using ((select public.is_admin()));

drop policy if exists "JobDrop team can make personal offers" on public.build_offers;
create policy "JobDrop team can make personal offers" on public.build_offers
  for insert to authenticated
  with check ((select public.is_admin()) and status = 'open' and paid_at is null);

drop policy if exists "JobDrop team can change personal offers" on public.build_offers;
create policy "JobDrop team can change personal offers" on public.build_offers
  for update to authenticated
  using ((select public.is_admin()) and status <> 'paid')
  with check ((select public.is_admin()) and status <> 'paid');

drop policy if exists "JobDrop team can remove personal offers" on public.build_offers;
create policy "JobDrop team can remove personal offers" on public.build_offers
  for delete to authenticated
  using ((select public.is_admin()) and status <> 'paid');


-- What the person with an offer's link sees. Never who it is for.
create or replace function public.build_offer_view(p_offer uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'id', o.id,
    'title', o.title,
    'details', o.details,
    'price_pence', o.price_pence,
    'status', case when o.status = 'open' and o.expires_at < now() then 'expired' else o.status end,
    'expires_at', o.expires_at,
    'product', case when p.id is null then null else jsonb_build_object(
      'id', p.id,
      'title', p.title,
      'category', p.category,
      'photos', p.photos,
      'download_name', p.download_name,
      'published', p.published
    ) end
  )
  from public.build_offers o
  left join public.build_products p on p.id = o.product_id
  where o.id = p_offer;
$$;
revoke all on function public.build_offer_view(uuid) from public;
grant execute on function public.build_offer_view(uuid) to anon, authenticated;


-- ---------------------------------------------------------------------
-- Orders. Buyers can read their own; the team can read all. Nobody
-- writes them directly: only the functions below (and the server) do.
-- Kept when an account is deleted (sales records), without the link.
-- ---------------------------------------------------------------------
create table if not exists public.build_orders (
  id uuid primary key default gen_random_uuid(),
  -- The number buyers see, e.g. Order B-5001.
  order_number bigint generated always as identity (start with 5001),
  user_id uuid references public.profiles (id) on delete set null,
  product_id uuid references public.build_products (id) on delete set null,
  offer_id uuid references public.build_offers (id) on delete set null,
  -- Kept as they were when the order was made, even if the product changes.
  title text not null,
  photo text,
  amount_pence integer not null check (amount_pence > 0),
  download_path text,
  download_name text,
  -- When the buyer agreed that their download could start straight away (which ends the
  -- 14-day right to cancel for digital content).
  download_consent_at timestamptz,
  buyer_name text not null default '',
  buyer_email text not null default '',
  phone text,
  -- pending: waiting for payment · paid: new, to set up · in_progress: being set up ·
  -- done · cancelled · refunded
  status text not null default 'pending' check (status in ('pending', 'paid', 'in_progress', 'done', 'cancelled', 'refunded')),
  stripe_session_id text unique,
  stripe_payment_intent text,
  -- For the team only.
  staff_note text not null default '' check (char_length(staff_note) <= 1000),
  -- When the team was emailed about it.
  emailed_at timestamptz,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  updated_at timestamptz not null default now()
);

create index if not exists build_orders_user_idx on public.build_orders (user_id);
create index if not exists build_orders_status_idx on public.build_orders (status, created_at);

alter table public.build_orders enable row level security;
revoke all on public.build_orders from anon, authenticated;
grant select on public.build_orders to authenticated;

drop policy if exists "Buyers see their own JobDrop Build orders, the team sees all" on public.build_orders;
create policy "Buyers see their own JobDrop Build orders, the team sees all" on public.build_orders
  for select to authenticated
  using ((user_id = (select auth.uid()) and status <> 'pending') or (select public.is_admin()));


-- The server, when a member presses Buy (a product) or Pay (a personal offer).
-- Checks it can be bought and returns the order with the price from here.
create or replace function public.build_order_start(p_user uuid, p_email text, p_product uuid, p_offer uuid, p_download_consent boolean)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_name text;
  v_product public.build_products%rowtype;
  v_offer public.build_offers%rowtype;
  v_title text;
  v_photo text;
  v_amount integer;
  v_download_path text;
  v_download_name text;
  v_order public.build_orders%rowtype;
begin
  -- Unpaid orders from people who left Stripe's page are no longer needed.
  delete from public.build_orders where status = 'pending' and created_at < now() - interval '2 days';

  select p.full_name into v_name from public.profiles p where p.id = p_user;
  if not found then
    raise exception 'Please log in to buy from JobDrop Build.' using errcode = 'P0001';
  end if;
  if (p_product is null) = (p_offer is null) then
    raise exception 'Choose a product to buy.' using errcode = 'P0001';
  end if;

  if p_offer is not null then
    select * into v_offer from public.build_offers o where o.id = p_offer;
    if not found or v_offer.status = 'withdrawn' then
      raise exception 'This offer is no longer available. Please message the JobDrop team.' using errcode = 'P0001';
    end if;
    if v_offer.status = 'paid' then
      raise exception 'This offer has already been paid for. Thank you!' using errcode = 'P0001';
    end if;
    if v_offer.expires_at < now() then
      raise exception 'This offer has ended. Please message the JobDrop team for a new one.' using errcode = 'P0001';
    end if;
    v_title := v_offer.title;
    v_amount := v_offer.price_pence;
    if v_offer.product_id is not null then
      select * into v_product from public.build_products p where p.id = v_offer.product_id;
    end if;
  else
    select * into v_product from public.build_products p where p.id = p_product;
    if not found or not v_product.published then
      raise exception 'This product is no longer available. Please message the JobDrop team.' using errcode = 'P0001';
    end if;
    v_title := v_product.title;
    v_amount := v_product.price_pence;
  end if;

  if v_product.id is not null then
    v_photo := v_product.photos[1];
    v_download_path := v_product.download_path;
    v_download_name := v_product.download_name;
  end if;
  if v_download_path is not null and not coalesce(p_download_consent, false) then
    raise exception 'Please tick the box to agree that your download can start straight away.' using errcode = 'P0001';
  end if;

  insert into public.build_orders (
    user_id, product_id, offer_id, title, photo, amount_pence, download_path, download_name, download_consent_at, buyer_name, buyer_email
  )
  values (
    p_user, v_product.id, v_offer.id, v_title, v_photo, v_amount, v_download_path, v_download_name,
    case when v_download_path is not null then now() end, coalesce(v_name, ''), coalesce(p_email, '')
  )
  returning * into v_order;

  return jsonb_build_object(
    'order_id', v_order.id,
    'order_number', v_order.order_number,
    'title', v_order.title,
    'photo', v_order.photo,
    'amount_pence', v_order.amount_pence,
    'product_id', v_order.product_id,
    'offer_id', v_order.offer_id
  );
end;
$$;
revoke all on function public.build_order_start(uuid, text, uuid, uuid, boolean) from public, anon, authenticated;
grant execute on function public.build_order_start(uuid, text, uuid, uuid, boolean) to service_role;


-- The server, when Stripe confirms the payment. Safe to call more than once.
create or replace function public.build_order_paid(
  p_order uuid,
  p_session text,
  p_amount integer,
  p_payment_intent text,
  p_email text default null,
  p_phone text default null
)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_order public.build_orders%rowtype;
  v_status text;
begin
  select * into v_order from public.build_orders o where o.id = p_order for update;
  if not found then
    return jsonb_build_object('status', 'order_missing');
  end if;
  if v_order.stripe_session_id is distinct from p_session then
    raise exception 'This payment is not for this order.';
  end if;
  if v_order.paid_at is not null then
    v_status := 'already_recorded';
  else
    if p_amount is distinct from v_order.amount_pence then
      raise exception 'The amount paid does not match the order.';
    end if;
    update public.build_orders
       set status = 'paid',
           paid_at = now(),
           updated_at = now(),
           stripe_payment_intent = p_payment_intent,
           buyer_email = case when coalesce(p_email, '') <> '' then p_email else buyer_email end,
           phone = nullif(trim(coalesce(p_phone, '')), '')
     where id = v_order.id
     returning * into v_order;
    if v_order.offer_id is not null then
      update public.build_offers set status = 'paid', paid_at = now() where id = v_order.offer_id;
    end if;
    v_status := 'paid';
  end if;
  return jsonb_build_object(
    'status', v_status,
    'order_id', v_order.id,
    'order_number', v_order.order_number,
    'title', v_order.title,
    'amount_pence', v_order.amount_pence,
    'download_name', v_order.download_name,
    'buyer_name', v_order.buyer_name,
    'buyer_email', v_order.buyer_email,
    'phone', v_order.phone,
    'is_offer', v_order.offer_id is not null,
    'emailed', v_order.emailed_at is not null
  );
end;
$$;
revoke all on function public.build_order_paid(uuid, text, integer, text, text, text) from public, anon, authenticated;
grant execute on function public.build_order_paid(uuid, text, integer, text, text, text) to service_role;

create or replace function public.build_order_emailed(p_order uuid)
returns void
language sql security definer set search_path = ''
as $$
  update public.build_orders set emailed_at = now() where id = p_order and emailed_at is null;
$$;
revoke all on function public.build_order_emailed(uuid) from public, anon, authenticated;
grant execute on function public.build_order_emailed(uuid) to service_role;


-- Admin Control → Orders: where an order is up to, and the team's notes.
-- Refunding the money itself is done in Stripe (Payments → the payment → Refund).
create or replace function public.build_order_update(p_order uuid, p_status text, p_note text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only the JobDrop team can change orders.' using errcode = 'P0001';
  end if;
  if p_status not in ('paid', 'in_progress', 'done', 'cancelled', 'refunded') then
    raise exception 'Unknown order status.' using errcode = 'P0001';
  end if;
  update public.build_orders
     set status = p_status, staff_note = left(trim(coalesce(p_note, '')), 1000), updated_at = now()
   where id = p_order and paid_at is not null;
  if not found then
    raise exception 'That order was not found.' using errcode = 'P0001';
  end if;
end;
$$;
revoke all on function public.build_order_update(uuid, text, text) from public, anon;
grant execute on function public.build_order_update(uuid, text, text) to authenticated;


-- ---------------------------------------------------------------------
-- build_request_submit, now with the product a request is about.
-- (p_product has a default, so the server works before and after the update.)
-- ---------------------------------------------------------------------
drop function if exists public.build_request_submit(text, text, text, text, text, text[], text, uuid, text);

create or replace function public.build_request_submit(
  p_name text,
  p_business text,
  p_email text,
  p_phone text,
  p_website text,
  p_needs text[],
  p_message text,
  p_user uuid,
  p_ip_hash text,
  p_product uuid default null
)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_email text := lower(trim(coalesce(p_email, '')));
  v_product uuid;
  v_row public.build_requests%rowtype;
begin
  update public.build_requests set ip_hash = null where ip_hash is not null and created_at < now() - interval '30 days';

  if p_ip_hash is not null and (
    select count(*) from public.build_requests where ip_hash = p_ip_hash and created_at > now() - interval '1 hour'
  ) >= 3 then
    raise exception 'You have sent a few messages already. Please wait an hour, or email jobdrop.work@gmail.com.' using errcode = 'P0001';
  end if;

  if (select count(*) from public.build_requests where lower(email) = v_email and created_at > now() - interval '1 day') >= 3 then
    raise exception 'We already have your messages from today and will be in touch. You can also email jobdrop.work@gmail.com.' using errcode = 'P0001';
  end if;

  if (select count(*) from public.build_requests where created_at > now() - interval '1 hour') >= 30 then
    raise exception 'We are getting a lot of messages right now. Please try again in an hour, or email jobdrop.work@gmail.com.' using errcode = 'P0001';
  end if;

  -- Only a product that is on show can be named.
  select p.id into v_product from public.build_products p where p.id = p_product and p.published;

  insert into public.build_requests (user_id, name, business, email, phone, website, needs, message, ip_hash, product_id)
  values (
    p_user,
    trim(coalesce(p_name, '')),
    trim(coalesce(p_business, '')),
    v_email,
    trim(coalesce(p_phone, '')),
    trim(coalesce(p_website, '')),
    coalesce(p_needs, '{}'),
    trim(coalesce(p_message, '')),
    p_ip_hash,
    v_product
  )
  returning * into v_row;

  return (to_jsonb(v_row) - 'ip_hash') || jsonb_build_object(
    'product_title', (select p.title from public.build_products p where p.id = v_product)
  );
end;
$$;
revoke all on function public.build_request_submit(text, text, text, text, text, text[], text, uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.build_request_submit(text, text, text, text, text, text[], text, uuid, text, uuid) to service_role;

-- The 5-minute email run also needs the product's name.
drop function if exists public.build_requests_to_email();
create or replace function public.build_requests_to_email()
returns setof jsonb
language sql security definer set search_path = ''
as $$
  select (to_jsonb(r) - 'ip_hash') || jsonb_build_object('product_title', p.title)
    from public.build_requests r
    left join public.build_products p on p.id = r.product_id
   where r.emailed_at is null and r.created_at > now() - interval '1 day'
   order by r.created_at
   limit 10;
$$;
revoke all on function public.build_requests_to_email() from public, anon, authenticated;
grant execute on function public.build_requests_to_email() to service_role;


-- ---------------------------------------------------------------------
-- Storage. Product photos: a public bucket (anyone can see them), up to
-- 5 MB, JPG, PNG or WebP. Downloads: a private bucket, up to 20 MB, that
-- only the team and people who paid for that file can open.
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('build', 'build', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'build-downloads',
  'build-downloads',
  false,
  20971520,
  array[
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-excel.sheet.macroEnabled.12',
    'application/vnd.ms-excel',
    'application/vnd.oasis.opendocument.spreadsheet',
    'text/csv',
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/zip'
  ]
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "JobDrop team can upload Build photos" on storage.objects;
create policy "JobDrop team can upload Build photos" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'build' and (storage.foldername(name))[1] = 'products' and (select public.is_admin()));

drop policy if exists "JobDrop team can list Build photos" on storage.objects;
create policy "JobDrop team can list Build photos" on storage.objects
  for select to authenticated
  using (bucket_id = 'build' and (select public.is_admin()));

drop policy if exists "JobDrop team can remove Build photos" on storage.objects;
create policy "JobDrop team can remove Build photos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'build' and (select public.is_admin()));

drop policy if exists "JobDrop team can upload Build downloads" on storage.objects;
create policy "JobDrop team can upload Build downloads" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'build-downloads' and (storage.foldername(name))[1] = 'files' and (select public.is_admin()));

drop policy if exists "Buyers and the JobDrop team can open Build downloads" on storage.objects;
create policy "Buyers and the JobDrop team can open Build downloads" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'build-downloads'
    and (
      (select public.is_admin())
      or exists (
        select 1 from public.build_orders o
         where o.user_id = (select auth.uid())
           and o.download_path = storage.objects.name
           and o.paid_at is not null
           and o.status <> 'refunded'
      )
    )
  );

drop policy if exists "JobDrop team can remove Build downloads" on storage.objects;
create policy "JobDrop team can remove Build downloads" on storage.objects
  for delete to authenticated
  using (bucket_id = 'build-downloads' and (select public.is_admin()));
