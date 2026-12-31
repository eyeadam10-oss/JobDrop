-- =====================================================================
-- JobDrop: switch the Job Advert and Marketplace fees on and off
--
-- Run this once in the Supabase SQL Editor, after 023_more_site_sections.sql.
-- It is safe to run again: it never changes a switch the team has set.
--
-- What it adds:
--   * posting_fees: one switch per paid kind of post.
--       advert   Job Adverts (£5 for 30 days)
--       listing  Marketplace items (£1, until it sells)
--     Both start OFF: posting is free.
--   * While a fee is off, a new advert or item goes live straight away,
--     just as quick jobs do since 014_free_quick_jobs.sql (an advert for 30
--     days, an item until it sells). To keep out spam, each account can then
--     post up to 10 adverts and 10 items a day.
--   * publish_free_post(): My Adverts / My Listings → publish an old draft,
--     post an ended advert again, or keep an advert up for another 30 days in
--     its last 3 days, for free, while that fee is off.
--   * While a fee is on, everything works as before: a new post is a draft
--     until its fee is paid with Stripe (worker/index.ts).
--   * Anyone can read the switches (the site shows the right price). Only
--     the JobDrop team can change them, in
--     Admin Control → Staff → Posting fees (set_posting_fee).
--
-- payment_status = 'paid' still means "published": the dashboards, the
-- Market and the front page counts go by it, so free posts are marked 'paid'
-- (with no row in post_payments).
-- =====================================================================

create table if not exists public.posting_fees (
  kind text primary key check (kind in ('advert', 'listing')),
  charged boolean not null default true,
  updated_at timestamptz not null default now(),
  -- The team member who last changed it; kept without the link if their account is deleted.
  updated_by uuid references public.profiles (id) on delete set null
);

-- Both start free.
insert into public.posting_fees (kind, charged) values ('advert', false), ('listing', false)
on conflict (kind) do nothing;

alter table public.posting_fees enable row level security;

-- Everyone reads; nobody writes directly (the team uses set_posting_fee).
revoke all on public.posting_fees from anon, authenticated;
grant select on public.posting_fees to anon, authenticated;

drop policy if exists "Anyone can see which posts cost money" on public.posting_fees;
create policy "Anyone can see which posts cost money" on public.posting_fees
  for select to anon, authenticated
  using (true);


-- Whether posting this kind costs money right now. Unknown kinds (or a missing row) are charged, as before this file.
create or replace function public.posting_fee_charged(p_kind text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((select f.charged from public.posting_fees f where f.kind = p_kind), true);
$$;
revoke all on function public.posting_fee_charged(text) from public;
grant execute on function public.posting_fee_charged(text) to anon, authenticated, service_role;


-- The team turns a fee on or off.
create or replace function public.set_posting_fee(p_kind text, p_charged boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only the JobDrop team can change posting fees.' using errcode = 'P0001';
  end if;
  if p_charged is null then
    raise exception 'Choose whether to charge for it.' using errcode = 'P0001';
  end if;
  update public.posting_fees
     set charged = p_charged, updated_at = now(), updated_by = auth.uid()
   where kind = p_kind;
  if not found then
    raise exception 'That kind of post does not exist.' using errcode = 'P0001';
  end if;
end;
$$;
revoke all on function public.set_posting_fee(text, boolean) from public, anon;
grant execute on function public.set_posting_fee(text, boolean) to authenticated;


-- New job adverts: a draft while the fee is on; live straight away for 30 days while it is off.
-- (Same as in 007_payments.sql apart from the free part.)
create or replace function public.job_adverts_before_insert()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  new.poster_id := auth.uid();
  new.application_count := 0;
  new.created_at := now();
  if public.posting_fee_charged('advert') then
    new.payment_status := 'draft';
    new.paid_at := null;
    new.expires_at := null;
  else
    if (select count(*) from public.job_adverts a
         where a.poster_id = auth.uid() and a.created_at > now() - interval '1 day') >= 10 then
      raise exception 'You can post up to 10 job adverts a day. Please try again tomorrow.';
    end if;
    new.payment_status := 'paid';
    new.paid_at := now();
    new.expires_at := now() + interval '30 days';
  end if;
  return new;
end;
$$;


-- New Marketplace items: a draft while the fee is on; live straight away, until it sells, while it is off.
-- (Same as in 008_marketplace.sql apart from the free part.)
create or replace function public.marketplace_listings_before_insert()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  new.seller_id := auth.uid();
  new.seller_name := coalesce((select p.full_name from public.profiles p where p.id = auth.uid()), 'Member');
  new.status := 'available';
  new.sold_at := null;
  new.created_at := now();
  if public.posting_fee_charged('listing') then
    new.payment_status := 'draft';
    new.paid_at := null;
    new.expires_at := null;
  else
    if (select count(*) from public.marketplace_listings m
         where m.seller_id = auth.uid() and m.created_at > now() - interval '1 day') >= 10 then
      raise exception 'You can list up to 10 items a day. Please try again tomorrow.';
    end if;
    new.payment_status := 'paid';
    new.paid_at := now();
    new.expires_at := null;
  end if;
  perform public.marketplace_check_photos(new.photos);
  return new;
end;
$$;


-- My Adverts / My Listings → "Publish", "Post again" or "Keep it up", for free while that fee is off.
-- Returns the post's new end date (null for a Marketplace item: it stays up until it sells).
create or replace function public.publish_free_post(p_kind text, p_post uuid)
returns timestamptz
language plpgsql security definer set search_path = ''
as $$
declare
  v_advert public.job_adverts%rowtype;
  v_item public.marketplace_listings%rowtype;
  v_ends timestamptz;
begin
  if p_kind not in ('advert', 'listing') then
    raise exception 'That kind of post does not exist.';
  end if;
  if public.posting_fee_charged(p_kind) then
    raise exception 'Posting this costs money again now. Please use the Pay button instead.';
  end if;

  if p_kind = 'advert' then
    select * into v_advert from public.job_adverts a where a.id = p_post for update;
    if not found or v_advert.poster_id is distinct from auth.uid() then
      raise exception 'Only the person who posted this advert can do this.' using errcode = '42501';
    end if;
    if v_advert.payment_status = 'paid' and v_advert.expires_at > now() + interval '3 days' then
      raise exception 'This advert is already live. You can keep it up for longer in its last 3 days.';
    end if;
    update public.job_adverts
       set payment_status = 'paid',
           paid_at = now(),
           expires_at = greatest(coalesce(expires_at, now()), now()) + interval '30 days'
     where id = p_post
    returning expires_at into v_ends;
    return v_ends;
  end if;

  select * into v_item from public.marketplace_listings m where m.id = p_post for update;
  if not found or v_item.seller_id is distinct from auth.uid() then
    raise exception 'Only the seller can do this.' using errcode = '42501';
  end if;
  if v_item.status = 'sold' then
    raise exception 'This item is marked as sold. Mark it as available again first.';
  end if;
  if v_item.payment_status = 'paid' and (v_item.expires_at is null or v_item.expires_at > now()) then
    raise exception 'This item is already on the Market. It stays there until it sells or you remove it.';
  end if;
  update public.marketplace_listings
     set payment_status = 'paid', paid_at = now(), expires_at = null
   where id = p_post;
  return null;
end;
$$;
revoke all on function public.publish_free_post(text, uuid) from public, anon;
grant execute on function public.publish_free_post(text, uuid) to authenticated;
