-- =====================================================================
-- JobDrop: Marketplace items stay up until they sell (needs 008 first)
--
-- Run this once in the Supabase SQL Editor. It is safe to run again.
--
-- What it changes:
--   * The £1 listing fee now keeps an item on the Market until the seller
--     marks it as sold or removes it, instead of for 30 days. A paid item
--     has no end date (expires_at is null).
--   * Items already on the Market lose their end date too, so they stay up.
--   * Who can see an item, and its phone number, now counts "no end date"
--     as live. (contact_seller in 008 already treats it as live.)
--   * Quick Jobs and Job Adverts are not changed.
-- =====================================================================

-- Items already paid for stay up until they sell.
update public.marketplace_listings set expires_at = null where payment_status = 'paid' and expires_at is not null;


-- Everyone sees paid items that are still for sale; sellers also see their own
-- drafts and sold items; admins see all. Buyers keep seeing an item they are
-- chatting about, even after it has been sold.
drop policy if exists "Visitors can view live marketplace items" on public.marketplace_listings;
create policy "Visitors can view live marketplace items" on public.marketplace_listings
  for select to anon
  using (payment_status = 'paid' and (expires_at is null or expires_at > now()) and status = 'available');

drop policy if exists "Members can view live, own and chatted-about items" on public.marketplace_listings;
create policy "Members can view live, own and chatted-about items" on public.marketplace_listings
  for select to authenticated
  using (
    (payment_status = 'paid' and (expires_at is null or expires_at > now()) and status = 'available')
    or seller_id = (select auth.uid())
    or (select public.is_admin())
    or exists (
      select 1 from public.conversations c
      where c.listing_id = marketplace_listings.id and c.worker_id = (select auth.uid())
    )
  );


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
     and (m.expires_at is null or m.expires_at > now())
     and m.status = 'available';
  return nullif(trim(coalesce(v_phone, '')), '');
end;
$$;

revoke all on function public.listing_phone(uuid) from public, anon;
grant execute on function public.listing_phone(uuid) to authenticated;


-- Payments: a listing costs £1 and stays up until it sells (no end date).
-- (Same as in 008_marketplace.sql apart from the listing part.)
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
           expires_at = null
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
