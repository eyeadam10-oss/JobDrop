-- =====================================================================
-- JobDrop Marketplace: members buy and sell work vehicles (vans, pickups,
-- lorries, tractors, trailers, plant; not ordinary cars), tools, workwear and
-- other work equipment. Run AFTER 007_payments.sql, once, in Supabase:
--   Dashboard → SQL Editor → New query → paste this whole file → Run
-- It is safe to run again.
--
-- How it works:
--   1. A member fills in Marketplace → Sell, with 1 to 6 photos. The item is
--      saved as a private draft.
--   2. It goes live when its £1 listing fee is paid (Stripe), for 30 days.
--      The website's server code records the payment with
--      record_post_payment() below; nobody else can.
--   3. Buyers message the seller (contact_seller), and can make offers in the
--      same Chat used for Quick Jobs. Sellers may choose to show their phone
--      number to logged-in members (listing_phone).
--   4. The sale itself (payment, collection) is arranged between the two
--      members; JobDrop does not take part in it.
--   5. The seller marks the item as Sold, or it ends after 30 days and can be
--      put back up for another £1.
-- =====================================================================


-- ---------------------------------------------------------------------
-- Listings
-- ---------------------------------------------------------------------
create table if not exists public.marketplace_listings (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  seller_name text not null default '',
  -- vehicles: work vehicles · tools · workwear: workwear and PPE ·
  -- equipment: equipment and materials · other: other work items
  category text not null check (category in ('vehicles', 'tools', 'workwear', 'equipment', 'other')),
  -- Only for vehicles.
  vehicle_type text check (vehicle_type in ('van', 'pickup', 'tipper', 'lorry', 'tractor', 'plant', 'trailer', 'other_vehicle')),
  title text not null check (char_length(trim(title)) between 3 and 80),
  description text not null check (char_length(trim(description)) between 20 and 3000),
  condition text not null check (condition in ('new', 'like_new', 'good', 'fair', 'spares')),
  price numeric(10, 2) not null check (price > 0 and price <= 1000000),
  location text not null check (char_length(trim(location)) between 2 and 80),
  vehicle_year integer check (vehicle_year between 1900 and 2100),
  -- Free text, e.g. "85,000 miles" or "2,300 hours".
  vehicle_mileage text check (char_length(vehicle_mileage) <= 40),
  -- Paths in the "marketplace" storage bucket, in the seller's own folder. The first is the cover photo.
  photos text[] not null default '{}' check (cardinality(photos) between 1 and 6),
  -- Logged-in members may see the seller's phone number (from their account).
  show_phone boolean not null default false,
  status text not null default 'available' check (status in ('available', 'sold')),
  sold_at timestamptz,
  payment_status text not null default 'draft' check (payment_status in ('draft', 'paid')),
  paid_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  -- Vehicles need a vehicle type; other items must not have one.
  constraint marketplace_listings_vehicle_needs_type check ((category = 'vehicles') = (vehicle_type is not null))
);

create index if not exists marketplace_listings_live_idx on public.marketplace_listings (payment_status, expires_at);
create index if not exists marketplace_listings_seller_idx on public.marketplace_listings (seller_id);


-- ---------------------------------------------------------------------
-- Chats about items. They use the same conversations as Quick Jobs:
--   topic 'item', listing_id = the item,
--   customer_id / customer_name = the seller,
--   worker_id / worker_name     = the buyer.
-- (Added here, before the listing rules below, because they look at listing_id.)
-- ---------------------------------------------------------------------
alter table public.conversations add column if not exists topic text not null default 'job';
alter table public.conversations drop constraint if exists conversations_topic_check;
alter table public.conversations add constraint conversations_topic_check check (topic in ('job', 'item'));
alter table public.conversations add column if not exists listing_id uuid references public.marketplace_listings (id) on delete set null;

create unique index if not exists conversations_listing_buyer_key on public.conversations (listing_id, worker_id);


-- Photo paths must be in the logged-in member's own folder.
create or replace function public.marketplace_check_photos(p_photos text[])
returns void
language plpgsql stable set search_path = ''
as $$
declare
  v_path text;
begin
  foreach v_path in array coalesce(p_photos, '{}') loop
    if v_path not like (auth.uid()::text || '/%') or v_path like '%..%' then
      raise exception 'Please add your photos again.';
    end if;
  end loop;
end;
$$;

-- The seller, their name, the status and the payment always come from the database.
create or replace function public.marketplace_listings_before_insert()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  new.seller_id := auth.uid();
  new.seller_name := coalesce((select p.full_name from public.profiles p where p.id = auth.uid()), 'Member');
  new.status := 'available';
  new.sold_at := null;
  new.payment_status := 'draft';
  new.paid_at := null;
  new.expires_at := null;
  new.created_at := now();
  perform public.marketplace_check_photos(new.photos);
  return new;
end;
$$;

drop trigger if exists marketplace_listings_before_insert on public.marketplace_listings;
create trigger marketplace_listings_before_insert
  before insert on public.marketplace_listings
  for each row execute function public.marketplace_listings_before_insert();

-- Marking an item as sold closes the chats still being discussed, with a note
-- to each buyer. A chat where a price was already agreed stays open.
create or replace function public.marketplace_listings_before_update()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_conv uuid;
begin
  if new.photos is distinct from old.photos then
    perform public.marketplace_check_photos(new.photos);
  end if;

  if new.status is distinct from old.status then
    if new.status = 'sold' then
      new.sold_at := now();
      for v_conv in select c.id from public.conversations c where c.listing_id = old.id and c.status = 'open' loop
        update public.conversations set status = 'closed' where id = v_conv;
        perform public.chat_post(v_conv, old.seller_id, 'event', 'item_sold', null, 'The item has been sold');
      end loop;
    else
      new.sold_at := null;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists marketplace_listings_before_update on public.marketplace_listings;
create trigger marketplace_listings_before_update
  before update on public.marketplace_listings
  for each row execute function public.marketplace_listings_before_update();


alter table public.marketplace_listings enable row level security;
revoke all on public.marketplace_listings from anon, authenticated;
grant select on public.marketplace_listings to anon, authenticated;
grant delete on public.marketplace_listings to authenticated;
-- Members may only fill in what a listing says; everything else is set by the database.
grant insert (category, vehicle_type, title, description, condition, price, location, vehicle_year, vehicle_mileage, photos, show_phone)
  on public.marketplace_listings to authenticated;
grant update (category, vehicle_type, title, description, condition, price, location, vehicle_year, vehicle_mileage, photos, show_phone, status)
  on public.marketplace_listings to authenticated;

-- Everyone sees live items that are still for sale; sellers also see their own
-- drafts, ended and sold items; admins see all. Buyers keep seeing an item they
-- are chatting about, even after it has been sold or has ended.
drop policy if exists "Visitors can view live marketplace items" on public.marketplace_listings;
create policy "Visitors can view live marketplace items" on public.marketplace_listings
  for select to anon
  using (payment_status = 'paid' and expires_at > now() and status = 'available');

drop policy if exists "Members can view live, own and chatted-about items" on public.marketplace_listings;
create policy "Members can view live, own and chatted-about items" on public.marketplace_listings
  for select to authenticated
  using (
    (payment_status = 'paid' and expires_at > now() and status = 'available')
    or seller_id = (select auth.uid())
    or (select public.is_admin())
    or exists (
      select 1 from public.conversations c
      where c.listing_id = marketplace_listings.id and c.worker_id = (select auth.uid())
    )
  );

drop policy if exists "Members can list items" on public.marketplace_listings;
create policy "Members can list items" on public.marketplace_listings
  for insert to authenticated
  with check (seller_id = (select auth.uid()));

drop policy if exists "Seller can edit items" on public.marketplace_listings;
create policy "Seller can edit items" on public.marketplace_listings
  for update to authenticated
  using (seller_id = (select auth.uid()))
  with check (seller_id = (select auth.uid()));

drop policy if exists "Seller or admin can remove items" on public.marketplace_listings;
create policy "Seller or admin can remove items" on public.marketplace_listings
  for delete to authenticated
  using (seller_id = (select auth.uid()) or (select public.is_admin()));


-- ---------------------------------------------------------------------
-- Chat functions for items
-- ---------------------------------------------------------------------

-- Market → "Message seller". Returns the chat's id.
create or replace function public.contact_seller(p_listing uuid, p_note text default null)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_me public.profiles%rowtype;
  v_item public.marketplace_listings%rowtype;
  v_conv public.conversations%rowtype;
  v_note text := left(trim(coalesce(p_note, '')), 2000);
begin
  select * into v_me from public.profiles p where p.id = v_uid;
  if not found then
    raise exception 'Log in to message the seller.' using errcode = '42501';
  end if;

  select * into v_item from public.marketplace_listings m where m.id = p_listing;
  if not found or v_item.payment_status <> 'paid' or v_item.expires_at <= now() then
    raise exception 'This item is no longer on the Market.';
  end if;
  if v_item.status = 'sold' then
    raise exception 'This item has already been sold.';
  end if;
  if v_item.seller_id = v_uid then
    raise exception 'This is your own item.';
  end if;

  select * into v_conv from public.conversations c where c.listing_id = p_listing and c.worker_id = v_uid for update;
  if found and v_conv.status in ('open', 'accepted') then
    -- Already talking about it: just add the message, if there is one.
    if v_note <> '' then
      perform public.chat_post(v_conv.id, v_uid, 'text', v_note, null, v_note);
    end if;
    return v_conv.id;
  end if;

  if found then
    update public.conversations
       set status = 'open', offer_amount = null, offer_by = null, offer_state = null
     where id = v_conv.id;
  else
    insert into public.conversations (topic, listing_id, job_title, customer_id, worker_id, customer_name, worker_name)
    values ('item', p_listing, v_item.title || ' · ' || public.format_price(v_item.price), v_item.seller_id, v_uid, v_item.seller_name, v_me.full_name)
    returning * into v_conv;
  end if;

  perform public.chat_post(v_conv.id, v_uid, 'event', 'enquired', null, 'Asked about the item');
  if v_note <> '' then
    perform public.chat_post(v_conv.id, v_uid, 'text', v_note, null, v_note);
  end if;
  return v_conv.id;
end;
$$;

revoke all on function public.contact_seller(uuid, text) from public, anon;
grant execute on function public.contact_seller(uuid, text) to authenticated;


-- Chat → "Accept" or "Decline" the other person's latest offer.
-- Quick jobs: accepting gives this Worker the job and closes the other Workers' chats.
-- Items: accepting agrees the price in this chat; the seller marks the item as sold
-- when the sale is done. (Same as in 004_communication.sql apart from the item part.)
create or replace function public.answer_offer(p_conversation uuid, p_accept boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_conv public.conversations%rowtype;
  v_request public.service_requests%rowtype;
  v_other uuid;
begin
  select * into v_conv from public.conversations c where c.id = p_conversation for update;
  if not found or not coalesce(v_uid in (v_conv.customer_id, v_conv.worker_id), false) then
    raise exception 'This chat was not found.';
  end if;
  if v_conv.status <> 'open' or v_conv.offer_state is distinct from 'pending' then
    raise exception 'There is no offer waiting for an answer.';
  end if;
  if v_conv.offer_by = v_uid then
    raise exception 'Wait for the other person to answer your offer.';
  end if;

  if not coalesce(p_accept, false) then
    update public.conversations set offer_state = 'declined' where id = v_conv.id;
    perform public.chat_post(v_conv.id, v_uid, 'event', 'offer_declined', v_conv.offer_amount,
      'Offer of ' || public.format_price(v_conv.offer_amount) || ' declined');
    return;
  end if;

  if v_conv.topic = 'item' then
    update public.conversations set status = 'accepted', offer_state = 'accepted' where id = v_conv.id;
    perform public.chat_post(v_conv.id, v_uid, 'event', 'offer_accepted', v_conv.offer_amount,
      'Agreed at ' || public.format_price(v_conv.offer_amount));
    return;
  end if;

  select * into v_request from public.service_requests r where r.id = v_conv.request_id for update;
  if not found then
    raise exception 'This job is no longer on the board.';
  end if;
  if v_request.status = 'matched' then
    raise exception 'This job has already been given to someone.';
  end if;

  update public.conversations set status = 'accepted', offer_state = 'accepted' where id = v_conv.id;
  update public.service_requests
     set status = 'matched', accepted_worker_id = v_conv.worker_id, accepted_price = v_conv.offer_amount
   where id = v_request.id;
  perform public.chat_post(v_conv.id, v_uid, 'event', 'offer_accepted', v_conv.offer_amount,
    'Agreed at ' || public.format_price(v_conv.offer_amount));

  -- Everyone else who picked up this job is told it has gone.
  for v_other in
    select c.id from public.conversations c
    where c.request_id = v_request.id and c.id <> v_conv.id and c.status = 'open'
    for update
  loop
    update public.conversations set status = 'closed' where id = v_other;
    perform public.chat_post(v_other, v_request.poster_id, 'event', 'job_taken', null, 'The job went to another Worker');
  end loop;
end;
$$;

revoke all on function public.answer_offer(uuid, boolean) from public, anon;
grant execute on function public.answer_offer(uuid, boolean) to authenticated;


-- Chat → make an offer. Items can cost up to £1,000,000 (lorries, plant), quick jobs up to
-- £100,000. (Same as in 004_communication.sql apart from the item limit and wording.)
create or replace function public.make_offer(p_conversation uuid, p_amount numeric)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_conv public.conversations%rowtype;
  v_amount numeric(10, 2) := round(p_amount, 2);
begin
  select * into v_conv from public.conversations c where c.id = p_conversation for update;
  if not found or not coalesce(v_uid in (v_conv.customer_id, v_conv.worker_id), false) then
    raise exception 'This chat was not found.';
  end if;
  if v_conv.status <> 'open' then
    raise exception 'Offers can only be made while the chat is still open.';
  end if;
  if v_conv.topic = 'item' then
    if v_amount is null or v_amount <= 0 then
      raise exception 'Enter a price above £0.';
    end if;
    if v_amount > 1000000 then
      raise exception 'Enter a price of up to £1,000,000.';
    end if;
  else
    perform public.check_price(v_amount);
  end if;

  perform public.chat_post(v_conv.id, v_uid, 'offer', '', v_amount, 'Offer: ' || public.format_price(v_amount));
  update public.conversations set offer_amount = v_amount, offer_by = v_uid, offer_state = 'pending' where id = v_conv.id;
end;
$$;

revoke all on function public.make_offer(uuid, numeric) from public, anon;
grant execute on function public.make_offer(uuid, numeric) to authenticated;


-- Chat → leave. Quick jobs: the Worker withdraws, or the customer doesn't go ahead.
-- Items: the buyer is no longer interested, or the seller won't sell to them.
-- (Same as in 004_communication.sql apart from the item wording.)
create or replace function public.leave_job_chat(p_conversation uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_conv public.conversations%rowtype;
  v_item boolean;
begin
  select * into v_conv from public.conversations c where c.id = p_conversation for update;
  if not found or not coalesce(v_uid in (v_conv.customer_id, v_conv.worker_id), false) then
    raise exception 'This chat was not found.';
  end if;
  if v_conv.status <> 'open' then
    raise exception 'This chat is already closed.';
  end if;
  v_item := v_conv.topic = 'item';

  if v_uid = v_conv.worker_id then
    update public.conversations set status = 'withdrawn' where id = v_conv.id;
    perform public.chat_post(v_conv.id, v_uid, 'event', 'withdrew', null,
      case when v_item then 'No longer interested' else 'Withdrew from the job' end);
  else
    update public.conversations set status = 'declined' where id = v_conv.id;
    perform public.chat_post(v_conv.id, v_uid, 'event', 'turned_down', null, 'Chose not to go ahead');
  end if;

  -- Nobody left in the running: the job shows as New again.
  if not v_item then
    update public.service_requests r set status = 'new'
     where r.id = v_conv.request_id
       and r.status = 'contacting'
       and not exists (select 1 from public.conversations c where c.request_id = r.id and c.status = 'open');
  end if;
end;
$$;

revoke all on function public.leave_job_chat(uuid) from public, anon;
grant execute on function public.leave_job_chat(uuid) to authenticated;


-- Removing an item closes its open chats, with a note to each buyer.
create or replace function public.marketplace_listings_before_delete()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_conv uuid;
begin
  -- The whole account is being deleted: its chats go with it, so there is nobody to tell.
  if not exists (select 1 from public.profiles p where p.id = old.seller_id) then
    return old;
  end if;
  for v_conv in select c.id from public.conversations c where c.listing_id = old.id and c.status = 'open' loop
    update public.conversations set status = 'closed' where id = v_conv;
    perform public.chat_post(v_conv, old.seller_id, 'event', 'listing_removed', null, 'The item was removed');
  end loop;
  return old;
end;
$$;

drop trigger if exists marketplace_listings_before_delete on public.marketplace_listings;
create trigger marketplace_listings_before_delete
  before delete on public.marketplace_listings
  for each row execute function public.marketplace_listings_before_delete();


-- Market → "Show phone number": only for logged-in members, only while the item is
-- for sale, and only if the seller chose to show it. Returns null otherwise.
create or replace function public.listing_phone(p_listing uuid)
returns text
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_phone text;
begin
  if auth.uid() is null then
    raise exception 'Log in to see the seller''s phone number.' using errcode = '42501';
  end if;
  select p.phone into v_phone
    from public.marketplace_listings m
    join public.profiles p on p.id = m.seller_id
   where m.id = p_listing
     and m.show_phone
     and m.payment_status = 'paid'
     and m.expires_at > now()
     and m.status = 'available';
  return nullif(trim(coalesce(v_phone, '')), '');
end;
$$;

revoke all on function public.listing_phone(uuid) from public, anon;
grant execute on function public.listing_phone(uuid) to authenticated;


-- ---------------------------------------------------------------------
-- Photos: a public bucket (anyone can see the photos of items for sale),
-- up to 5 MB each, JPG, PNG or WebP. Each member uploads into a folder named
-- after their account id; the website shrinks photos before uploading them.
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('marketplace', 'marketplace', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Members can upload their own marketplace photos" on storage.objects;
create policy "Members can upload their own marketplace photos" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'marketplace' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Anyone can view the photos through their public link without this. Listing and
-- removing files needs it too (Supabase checks both), so it covers the owner and admins.
drop policy if exists "Owner or admin can list marketplace photos" on storage.objects;
create policy "Owner or admin can list marketplace photos" on storage.objects
  for select to authenticated
  using (bucket_id = 'marketplace' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_admin())));

drop policy if exists "Owner or admin can remove marketplace photos" on storage.objects;
create policy "Owner or admin can remove marketplace photos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'marketplace' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_admin())));


-- ---------------------------------------------------------------------
-- Payments: listings cost £1 for 30 days.
-- (Same as in 007_payments.sql apart from the listing part.)
-- ---------------------------------------------------------------------
alter table public.post_payments drop constraint if exists post_payments_kind_check;
alter table public.post_payments add constraint post_payments_kind_check check (kind in ('quick', 'advert', 'listing'));

create or replace function public.record_post_payment(
  p_session text,
  p_kind text,
  p_post uuid,
  p_user uuid,
  p_amount integer,
  p_payment_intent text default null
)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_payment uuid;
begin
  if p_kind not in ('quick', 'advert', 'listing') then
    raise exception 'Unknown kind of post: %', p_kind;
  end if;

  insert into public.post_payments (stripe_session_id, stripe_payment_intent, kind, post_id, user_id, amount_pence)
  values (p_session, p_payment_intent, p_kind, p_post, p_user, p_amount)
  on conflict (stripe_session_id) do nothing
  returning id into v_payment;

  if v_payment is null then
    return 'already_recorded';
  end if;

  if p_kind = 'quick' then
    update public.service_requests
       set payment_status = 'paid',
           paid_at = now(),
           expires_at = greatest(coalesce(expires_at, now()), now()) + interval '14 days'
     where id = p_post;
  elsif p_kind = 'advert' then
    update public.job_adverts
       set payment_status = 'paid',
           paid_at = now(),
           expires_at = greatest(coalesce(expires_at, now()), now()) + interval '30 days'
     where id = p_post;
  else
    update public.marketplace_listings
       set payment_status = 'paid',
           paid_at = now(),
           expires_at = greatest(coalesce(expires_at, now()), now()) + interval '30 days'
     where id = p_post;
  end if;

  if not found then
    return 'post_missing';
  end if;
  return 'published';
end;
$$;

revoke all on function public.record_post_payment(text, text, uuid, uuid, integer, text) from public, anon, authenticated;
grant execute on function public.record_post_payment(text, text, uuid, uuid, integer, text) to service_role;
