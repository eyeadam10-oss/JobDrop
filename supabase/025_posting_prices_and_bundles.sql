-- =====================================================================
-- JobDrop: posting fees the team can change, sales and bundles
--
-- Run this once in the Supabase SQL Editor, after 024_posting_fees.sql.
-- It is safe to run again: it never changes a price, sale or bundle the team has already set, and
-- never touches anyone's bundle posts.
--
-- What it adds:
--   * posting_prices: what a Job Advert (starts at £5) and a Marketplace
--     item (starts at £1) cost, and an optional sale price with an
--     optional end date. Anyone can read them (the site shows them); only
--     the team changes them, in Admin Control → Payments → Posting fees
--     (set_posting_price). JobDrop's server reads the price from here
--     when someone pays, so the page can never set its own price.
--   * posting_bundles: packs of posts paid for together, e.g. 10
--     Marketplace items for £5. Anyone can read the ones on offer; the
--     team adds, changes, hides and removes them (save_posting_bundle,
--     remove_posting_bundle).
--   * posting_credits: how many bundle posts each member has left, per
--     kind of post. They never run out. Members read their own; nobody
--     writes to it directly.
--   * bundle_purchases: every bundle paid for, recorded by the server
--     once Stripe confirms the payment (record_bundle_payment).
--   * posting_credit_uses: every post published with a bundle post
--     (publish_with_bundle), so a refund can count what was used.
--   * admin_bundle_purchases: the bundles sold, for Admin Control.
-- Quick Jobs stay free and are not part of this. While the team has
-- switched a fee off (024_posting_fees.sql), posting that kind is free:
-- the site then shows no price and sells no bundles for it.
-- =====================================================================


-- ---------------------------------------------------------------------
-- Prices and sales
-- ---------------------------------------------------------------------

create table if not exists public.posting_prices (
  kind text primary key check (kind in ('advert', 'listing')),
  -- Stripe can't take less than 30p.
  price_pence integer not null check (price_pence between 30 and 100000),
  sale_pence integer check (sale_pence is null or sale_pence >= 30),
  -- No end date: the sale lasts until the team stops it.
  sale_ends_at timestamptz,
  updated_at timestamptz not null default now(),
  -- The team member who last changed it; kept without the link if their account is deleted.
  updated_by uuid references public.profiles (id) on delete set null,
  constraint posting_prices_sale_lower check (sale_pence is null or sale_pence < price_pence)
);

-- Today's prices: £5 for a Job Advert, £1 for a Marketplace item.
insert into public.posting_prices (kind, price_pence) values ('advert', 500), ('listing', 100)
on conflict (kind) do nothing;

alter table public.posting_prices enable row level security;

revoke all on public.posting_prices from anon, authenticated;
grant select on public.posting_prices to anon, authenticated;

drop policy if exists "Anyone can see the posting fees" on public.posting_prices;
create policy "Anyone can see the posting fees" on public.posting_prices
  for select to anon, authenticated
  using (true);


-- The team changes a price, and starts, changes or stops a sale (p_sale_pence null = no sale).
create or replace function public.set_posting_price(
  p_kind text,
  p_price_pence integer,
  p_sale_pence integer default null,
  p_sale_ends_at timestamptz default null
)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only the JobDrop team can change the posting fees.' using errcode = 'P0001';
  end if;
  if p_kind is null or p_kind not in ('advert', 'listing') then
    raise exception 'Choose Job Adverts or Marketplace items.' using errcode = 'P0001';
  end if;
  if p_price_pence is null or p_price_pence < 30 or p_price_pence > 100000 then
    raise exception 'Enter a price between 30p and £1,000.' using errcode = 'P0001';
  end if;
  if p_sale_pence is not null and (p_sale_pence < 30 or p_sale_pence >= p_price_pence) then
    raise exception 'A sale price must be at least 30p and lower than the normal price.' using errcode = 'P0001';
  end if;
  if p_sale_pence is not null and p_sale_ends_at is not null and p_sale_ends_at <= now() then
    raise exception 'Choose an end date for the sale that is still to come.' using errcode = 'P0001';
  end if;

  update public.posting_prices
     set price_pence = p_price_pence,
         sale_pence = p_sale_pence,
         sale_ends_at = case when p_sale_pence is null then null else p_sale_ends_at end,
         updated_at = now(),
         updated_by = auth.uid()
   where kind = p_kind;
  if not found then
    raise exception 'That posting fee is not set up. Run supabase/024_posting_fees.sql again.' using errcode = 'P0001';
  end if;
end;
$$;
revoke all on function public.set_posting_price(text, integer, integer, timestamptz) from public, anon;
grant execute on function public.set_posting_price(text, integer, integer, timestamptz) to authenticated;


-- ---------------------------------------------------------------------
-- Bundles on offer
-- ---------------------------------------------------------------------

create table if not exists public.posting_bundles (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('advert', 'listing')),
  posts integer not null check (posts between 2 and 500),
  price_pence integer not null check (price_pence between 30 and 1000000),
  -- Hidden bundles can't be bought; bundles already bought keep working.
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.posting_bundles enable row level security;

revoke all on public.posting_bundles from anon, authenticated;
grant select on public.posting_bundles to anon, authenticated;

drop policy if exists "Anyone can see the bundles on offer" on public.posting_bundles;
create policy "Anyone can see the bundles on offer" on public.posting_bundles
  for select to anon, authenticated
  using (active or public.is_admin());


-- The team adds a bundle (p_id null) or changes one. Returns its id.
-- A change only affects bundles bought from now on.
create or replace function public.save_posting_bundle(
  p_id uuid,
  p_kind text,
  p_posts integer,
  p_price_pence integer,
  p_active boolean default true
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not public.is_admin() then
    raise exception 'Only the JobDrop team can change the bundles.' using errcode = 'P0001';
  end if;
  if p_kind is null or p_kind not in ('advert', 'listing') then
    raise exception 'Choose Job Adverts or Marketplace items.' using errcode = 'P0001';
  end if;
  if p_posts is null or p_posts < 2 or p_posts > 500 then
    raise exception 'A bundle needs between 2 and 500 posts.' using errcode = 'P0001';
  end if;
  if p_price_pence is null or p_price_pence < 30 or p_price_pence > 1000000 then
    raise exception 'Enter a bundle price between 30p and £10,000.' using errcode = 'P0001';
  end if;

  if p_id is null then
    insert into public.posting_bundles (kind, posts, price_pence, active)
    values (p_kind, p_posts, p_price_pence, coalesce(p_active, true))
    returning id into v_id;
  else
    update public.posting_bundles
       set kind = p_kind, posts = p_posts, price_pence = p_price_pence, active = coalesce(p_active, true), updated_at = now()
     where id = p_id
    returning id into v_id;
    if v_id is null then
      raise exception 'That bundle was not found. It may have been removed.' using errcode = 'P0001';
    end if;
  end if;
  return v_id;
end;
$$;
revoke all on function public.save_posting_bundle(uuid, text, integer, integer, boolean) from public, anon;
grant execute on function public.save_posting_bundle(uuid, text, integer, integer, boolean) to authenticated;


-- The team takes a bundle off the site for good. Members who bought it keep their posts.
create or replace function public.remove_posting_bundle(p_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only the JobDrop team can change the bundles.' using errcode = 'P0001';
  end if;
  delete from public.posting_bundles where id = p_id;
end;
$$;
revoke all on function public.remove_posting_bundle(uuid) from public, anon;
grant execute on function public.remove_posting_bundle(uuid) to authenticated;


-- ---------------------------------------------------------------------
-- Bundle posts members have left, and what they bought
-- ---------------------------------------------------------------------

create table if not exists public.posting_credits (
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('advert', 'listing')),
  credits integer not null default 0 check (credits >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, kind)
);

alter table public.posting_credits enable row level security;

revoke all on public.posting_credits from anon, authenticated;
grant select on public.posting_credits to authenticated;

drop policy if exists "Members see their own bundle posts" on public.posting_credits;
create policy "Members see their own bundle posts" on public.posting_credits
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin());


create table if not exists public.bundle_purchases (
  id uuid primary key default gen_random_uuid(),
  stripe_session_id text not null unique,
  stripe_payment_intent text,
  -- Kept (without the link) if the member deletes their account, as a record of the payment.
  user_id uuid references public.profiles (id) on delete set null,
  bundle_id uuid references public.posting_bundles (id) on delete set null,
  kind text not null check (kind in ('advert', 'listing')),
  posts integer not null check (posts > 0),
  amount_pence integer not null,
  currency text not null default 'gbp',
  created_at timestamptz not null default now()
);
create index if not exists bundle_purchases_user_idx on public.bundle_purchases (user_id);

alter table public.bundle_purchases enable row level security;

revoke all on public.bundle_purchases from anon, authenticated;
grant select on public.bundle_purchases to authenticated;

drop policy if exists "Members see the bundles they bought" on public.bundle_purchases;
create policy "Members see the bundles they bought" on public.bundle_purchases
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin());


create table if not exists public.posting_credit_uses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('advert', 'listing')),
  post_id uuid not null,
  created_at timestamptz not null default now()
);
create index if not exists posting_credit_uses_user_idx on public.posting_credit_uses (user_id);

alter table public.posting_credit_uses enable row level security;

revoke all on public.posting_credit_uses from anon, authenticated;
grant select on public.posting_credit_uses to authenticated;

drop policy if exists "Members see the bundle posts they used" on public.posting_credit_uses;
create policy "Members see the bundle posts they used" on public.posting_credit_uses
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin());


-- Called only by JobDrop's server, after Stripe confirms a bundle payment:
-- records it and adds the posts to the member's account. Safe to call more
-- than once for the same payment. Returns {status, credits}: credited,
-- already_recorded, or account_missing (the account was deleted meanwhile).
create or replace function public.record_bundle_payment(
  p_session text,
  p_user uuid,
  p_bundle uuid,
  p_kind text,
  p_posts integer,
  p_amount integer,
  p_payment_intent text default null
)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid;
  v_purchase uuid;
  v_credits integer;
begin
  if p_kind is null or p_kind not in ('advert', 'listing') then
    raise exception 'Unknown kind of bundle: %', p_kind;
  end if;
  if p_posts is null or p_posts < 1 then
    raise exception 'A bundle needs at least one post.';
  end if;

  select id into v_user from public.profiles where id = p_user;

  insert into public.bundle_purchases (stripe_session_id, stripe_payment_intent, user_id, bundle_id, kind, posts, amount_pence)
  values (p_session, p_payment_intent, v_user, (select b.id from public.posting_bundles b where b.id = p_bundle), p_kind, p_posts, p_amount)
  on conflict (stripe_session_id) do nothing
  returning id into v_purchase;

  if v_purchase is null then
    select c.credits into v_credits from public.posting_credits c where c.user_id = v_user and c.kind = p_kind;
    return jsonb_build_object('status', 'already_recorded', 'credits', coalesce(v_credits, 0));
  end if;
  if v_user is null then
    return jsonb_build_object('status', 'account_missing', 'credits', 0);
  end if;

  insert into public.posting_credits as c (user_id, kind, credits)
  values (v_user, p_kind, p_posts)
  on conflict (user_id, kind) do update set credits = c.credits + excluded.credits, updated_at = now()
  returning c.credits into v_credits;

  return jsonb_build_object('status', 'credited', 'credits', v_credits);
end;
$$;
revoke all on function public.record_bundle_payment(text, uuid, uuid, text, integer, integer, text) from public, anon, authenticated;
grant execute on function public.record_bundle_payment(text, uuid, uuid, text, integer, integer, text) to service_role;


-- A member publishes one of their own drafts with a bundle post instead of
-- paying: the same as paying the fee (a Job Advert goes live for 30 days, or
-- 30 more days in its last 3 days; a Marketplace item stays up until it
-- sells). Returns how many bundle posts of that kind they have left.
create or replace function public.publish_with_bundle(p_kind text, p_post uuid)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_credits integer;
  v_owner uuid;
  v_paid text;
  v_expires timestamptz;
  v_status text;
begin
  if v_user is null then
    raise exception 'Please log in again to use your bundle.' using errcode = 'P0001';
  end if;
  if p_kind is null or p_kind not in ('advert', 'listing') then
    raise exception 'Bundles are for Job Adverts and Marketplace items.' using errcode = 'P0001';
  end if;

  select c.credits into v_credits from public.posting_credits c where c.user_id = v_user and c.kind = p_kind for update;
  if coalesce(v_credits, 0) < 1 then
    raise exception 'Your bundle has no posts left. Buy another bundle, or pay for this one on its own.' using errcode = 'P0001';
  end if;

  if p_kind = 'advert' then
    select a.poster_id, a.payment_status, a.expires_at into v_owner, v_paid, v_expires
      from public.job_adverts a where a.id = p_post for update;
    if v_owner is null or v_owner <> v_user then
      raise exception 'That advert was not found. It may have been removed.' using errcode = 'P0001';
    end if;
    if v_paid = 'paid' and v_expires > now() + interval '3 days' then
      raise exception 'This advert is already live. You can keep it up for longer in its last 3 days.' using errcode = 'P0001';
    end if;
    update public.job_adverts
       set payment_status = 'paid',
           paid_at = now(),
           expires_at = greatest(coalesce(expires_at, now()), now()) + interval '30 days'
     where id = p_post;
  else
    select l.seller_id, l.payment_status, l.expires_at, l.status into v_owner, v_paid, v_expires, v_status
      from public.marketplace_listings l where l.id = p_post for update;
    if v_owner is null or v_owner <> v_user then
      raise exception 'That item was not found. It may have been removed.' using errcode = 'P0001';
    end if;
    if v_status = 'sold' then
      raise exception 'This item is marked as sold. Mark it as available again first.' using errcode = 'P0001';
    end if;
    if v_paid = 'paid' and (v_expires is null or v_expires > now()) then
      raise exception 'This item is already on the Market. It stays there until it sells or you remove it.' using errcode = 'P0001';
    end if;
    update public.marketplace_listings
       set payment_status = 'paid',
           paid_at = now(),
           expires_at = null
     where id = p_post;
  end if;

  update public.posting_credits c
     set credits = c.credits - 1, updated_at = now()
   where c.user_id = v_user and c.kind = p_kind
  returning c.credits into v_credits;

  insert into public.posting_credit_uses (user_id, kind, post_id) values (v_user, p_kind, p_post);
  return v_credits;
end;
$$;
revoke all on function public.publish_with_bundle(text, uuid) from public, anon;
grant execute on function public.publish_with_bundle(text, uuid) to authenticated;


-- Admin Control: the bundles sold, newest first, with how many posts each buyer has left of that kind.
-- Anyone else gets nothing back.
create or replace function public.admin_bundle_purchases()
returns table (
  id uuid,
  created_at timestamptz,
  kind text,
  posts integer,
  amount_pence integer,
  user_id uuid,
  member_name text,
  credits_left integer
)
language sql stable security definer set search_path = ''
as $$
  select bp.id, bp.created_at, bp.kind, bp.posts, bp.amount_pence, bp.user_id,
         coalesce(p.full_name, 'Deleted account'), coalesce(c.credits, 0)
    from public.bundle_purchases bp
    left join public.profiles p on p.id = bp.user_id
    left join public.posting_credits c on c.user_id = bp.user_id and c.kind = bp.kind
   where public.is_admin()
   order by bp.created_at desc
   limit 200;
$$;
revoke all on function public.admin_bundle_purchases() from public, anon;
grant execute on function public.admin_bundle_purchases() to authenticated;
