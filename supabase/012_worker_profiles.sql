-- =====================================================================
-- JobDrop worker profiles (Quick Jobs → Find a worker, Settings → My worker profile)
--
-- Run this once in the Supabase SQL Editor, after 011_group_chats.sql.
-- It is safe to run again.
--
-- What it adds:
--   * worker_profiles: one per Worker account: a headline, "about me", up to 5
--     trades, their area, how far they travel, the days they usually work, a
--     profile photo and up to 8 photos of their work. Nothing is public until
--     the worker ticks "Show my profile"; then anyone can see it, even without
--     an account. Phone numbers and email addresses are never part of it.
--   * A public "worker-photos" picture bucket. Workers upload only into their
--     own folder; the worker or the JobDrop team can remove the files.
--   * The JobDrop team can hide any profile (it stays hidden until they show it again).
--   * worker_jobs_agreed(): how many quick jobs each shown worker has agreed on
--     JobDrop (accepted in Chat), for the profile pages.
--   * Direct messages: a "Message" button on a profile opens a chat (topic
--     'direct') between the member and the worker. Direct chats have no price
--     offers: they are for talking about work before a quick job is posted.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------
create table if not exists public.worker_profiles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  -- Copied from the account, and kept up to date when the account name changes.
  name text not null default '',
  headline text not null default '' check (char_length(headline) <= 80),
  about text not null default '' check (char_length(about) <= 1500),
  trades text[] not null default '{}' check (cardinality(trades) <= 5),
  area text not null default '' check (char_length(area) <= 60),
  -- How far they will travel for work, in miles; null if they didn't say.
  travel_miles integer check (travel_miles between 0 and 100),
  -- Days they usually work: Mon … Sun.
  days text[] not null default '{}' check (days <@ array['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']),
  -- Pictures in the "worker-photos" bucket, in the worker's own folder.
  photo_path text,
  work_photos text[] not null default '{}' check (cardinality(work_photos) <= 8),
  -- The worker's choice: show the profile to everyone.
  visible boolean not null default false,
  -- Set by the JobDrop team: the profile stays hidden whatever the worker chooses.
  hidden_by_admin boolean not null default false,
  member_since timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists worker_profiles_shown_idx on public.worker_profiles (updated_at desc) where visible and not hidden_by_admin;

alter table public.worker_profiles enable row level security;
revoke all on public.worker_profiles from anon, authenticated;
-- Changes go through save_worker_profile() and set_worker_profile_hidden() below.
grant select on public.worker_profiles to anon, authenticated;

drop policy if exists "Anyone can see shown worker profiles" on public.worker_profiles;
create policy "Anyone can see shown worker profiles" on public.worker_profiles
  for select to anon, authenticated
  using ((visible and not hidden_by_admin) or user_id = (select auth.uid()) or (select public.is_admin()));


-- Keep the name on profiles in step with the account name.
create or replace function public.worker_profiles_follow_name()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.full_name is distinct from old.full_name then
    update public.worker_profiles set name = new.full_name where user_id = new.id;
  end if;
  return new;
end;
$$;
revoke all on function public.worker_profiles_follow_name() from public, anon, authenticated;

drop trigger if exists worker_profiles_follow_name on public.profiles;
create trigger worker_profiles_follow_name
  after update of full_name on public.profiles
  for each row execute function public.worker_profiles_follow_name();


-- Settings → My worker profile → Save. Creates the profile the first time.
create or replace function public.save_worker_profile(
  p_headline text,
  p_about text,
  p_trades text[],
  p_area text,
  p_travel_miles integer,
  p_days text[],
  p_photo_path text,
  p_work_photos text[],
  p_visible boolean
)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_me public.profiles%rowtype;
  v_headline text := regexp_replace(trim(coalesce(p_headline, '')), '\s+', ' ', 'g');
  v_about text := trim(coalesce(p_about, ''));
  v_area text := regexp_replace(trim(coalesce(p_area, '')), '\s+', ' ', 'g');
  v_trades text[];
  v_days text[];
  v_photos text[] := coalesce(p_work_photos, '{}');
  v_photo text := nullif(trim(coalesce(p_photo_path, '')), '');
  v_folder text;
  v_path text;
begin
  select * into v_me from public.profiles p where p.id = v_uid;
  if not found then
    raise exception 'Please log in first.' using errcode = '42501';
  end if;
  if v_me.role <> 'worker' then
    raise exception 'Worker profiles are for Worker accounts.' using errcode = '42501';
  end if;
  v_folder := v_uid::text || '/';

  -- Trades: tidy, no blanks or repeats, keep the order chosen.
  select coalesce(array_agg(t order by first_seen), '{}') into v_trades
    from (
      select trim(x) as t, min(ord) as first_seen
        from unnest(coalesce(p_trades, '{}')) with ordinality as u(x, ord)
       where trim(x) <> ''
       group by trim(x)
    ) tidy;
  if cardinality(v_trades) > 5 then
    raise exception 'Choose up to 5 trades.';
  end if;
  if exists (select 1 from unnest(v_trades) t where char_length(t) > 40) then
    raise exception 'Trade names can be up to 40 characters.';
  end if;

  select coalesce(array_agg(d order by array_position(array['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], d)), '{}') into v_days
    from (select distinct trim(x) as d from unnest(coalesce(p_days, '{}')) x) tidy
   where d = any (array['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);

  if char_length(v_headline) > 80 then
    raise exception 'Keep the headline to 80 characters.';
  end if;
  if char_length(v_about) > 1500 then
    raise exception 'Keep "About me" to 1,500 characters.';
  end if;
  if char_length(v_area) > 60 then
    raise exception 'Keep your area to 60 characters.';
  end if;
  if p_travel_miles is not null and (p_travel_miles < 0 or p_travel_miles > 100) then
    raise exception 'Choose a travel distance of up to 100 miles.';
  end if;
  if cardinality(v_photos) > 8 then
    raise exception 'Add up to 8 photos of your work.';
  end if;
  if v_photo is not null and left(v_photo, char_length(v_folder)) <> v_folder then
    raise exception 'Please add your profile photo again.';
  end if;
  foreach v_path in array v_photos loop
    if v_path is null or left(v_path, char_length(v_folder)) <> v_folder then
      raise exception 'Please add your work photos again.';
    end if;
  end loop;
  if coalesce(p_visible, false) and (cardinality(v_trades) = 0 or v_area = '') then
    raise exception 'Choose at least one trade and enter your area before showing your profile.';
  end if;

  insert into public.worker_profiles as w (
    user_id, name, headline, about, trades, area, travel_miles, days, photo_path, work_photos, visible, member_since, updated_at
  )
  values (
    v_uid, v_me.full_name, v_headline, v_about, v_trades, v_area, p_travel_miles, v_days, v_photo, v_photos,
    coalesce(p_visible, false), v_me.created_at, now()
  )
  on conflict (user_id) do update
    set name = excluded.name,
        headline = excluded.headline,
        about = excluded.about,
        trades = excluded.trades,
        area = excluded.area,
        travel_miles = excluded.travel_miles,
        days = excluded.days,
        photo_path = excluded.photo_path,
        work_photos = excluded.work_photos,
        visible = excluded.visible,
        updated_at = now();
end;
$$;
revoke all on function public.save_worker_profile(text, text, text[], text, integer, text[], text, text[], boolean) from public, anon;
grant execute on function public.save_worker_profile(text, text, text[], text, integer, text[], text, text[], boolean) to authenticated;


-- JobDrop team: hide a profile (or show it again).
create or replace function public.set_worker_profile_hidden(p_user uuid, p_hidden boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only the JobDrop team can do this.' using errcode = '42501';
  end if;
  update public.worker_profiles set hidden_by_admin = coalesce(p_hidden, true) where user_id = p_user;
end;
$$;
revoke all on function public.set_worker_profile_hidden(uuid, boolean) from public, anon;
grant execute on function public.set_worker_profile_hidden(uuid, boolean) to authenticated;


-- How many quick jobs each shown worker has agreed on JobDrop (an offer accepted in Chat).
create or replace function public.worker_jobs_agreed()
returns table (user_id uuid, jobs integer)
language sql stable security definer set search_path = ''
as $$
  select c.worker_id, count(*)::integer
    from public.conversations c
    join public.worker_profiles w on w.user_id = c.worker_id
   where c.topic = 'job'
     and c.status = 'accepted'
     and w.visible and not w.hidden_by_admin
   group by c.worker_id;
$$;
revoke all on function public.worker_jobs_agreed() from public;
grant execute on function public.worker_jobs_agreed() to anon, authenticated;


-- ---------------------------------------------------------------------
-- Photos: a public bucket, so profile pictures show for visitors too
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('worker-photos', 'worker-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Workers can upload their own profile photos" on storage.objects;
create policy "Workers can upload their own profile photos" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'worker-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Anyone can view the photos through their public link without this. Listing and
-- removing files needs it too (Supabase checks both), so it covers the owner and admins.
drop policy if exists "Owner or admin can list profile photos" on storage.objects;
create policy "Owner or admin can list profile photos" on storage.objects
  for select to authenticated
  using (bucket_id = 'worker-photos' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_admin())));

drop policy if exists "Owner or admin can remove profile photos" on storage.objects;
create policy "Owner or admin can remove profile photos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'worker-photos' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_admin())));


-- ---------------------------------------------------------------------
-- Direct messages from a profile
--   topic 'direct': customer_id / customer_name = the member who wrote,
--                   worker_id / worker_name     = the worker.
-- ---------------------------------------------------------------------
alter table public.conversations drop constraint if exists conversations_topic_check;
alter table public.conversations add constraint conversations_topic_check check (topic in ('job', 'item', 'direct'));
-- One direct chat for each member and worker.
create unique index if not exists conversations_one_direct_chat
  on public.conversations (customer_id, worker_id) where topic = 'direct';


-- Profile → "Message". Returns the chat's id.
create or replace function public.contact_worker(p_worker uuid, p_note text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_me public.profiles%rowtype;
  v_worker public.worker_profiles%rowtype;
  v_conv public.conversations%rowtype;
  v_note text := trim(coalesce(p_note, ''));
begin
  select * into v_me from public.profiles p where p.id = v_uid;
  if not found then
    raise exception 'Log in to message this worker.' using errcode = '42501';
  end if;
  if v_note = '' then
    raise exception 'Write a message first.';
  end if;
  if char_length(v_note) > 2000 then
    raise exception 'Messages can be up to 2,000 characters.';
  end if;
  if p_worker = v_uid then
    raise exception 'This is your own profile.';
  end if;

  select * into v_worker from public.worker_profiles w where w.user_id = p_worker;
  if not found or not v_worker.visible or v_worker.hidden_by_admin then
    raise exception 'This worker''s profile is not available any more.';
  end if;

  select * into v_conv from public.conversations c
   where c.topic = 'direct' and c.customer_id = v_uid and c.worker_id = p_worker
   for update;
  if not found then
    -- Either of them may have written first in the other direction: use that chat.
    select * into v_conv from public.conversations c
     where c.topic = 'direct' and c.customer_id = p_worker and c.worker_id = v_uid
     for update;
  end if;

  if found then
    if v_conv.status <> 'open' then
      update public.conversations set status = 'open' where id = v_conv.id;
    end if;
  else
    insert into public.conversations (topic, job_title, customer_id, worker_id, customer_name, worker_name)
    values ('direct', 'Direct message', v_uid, p_worker, v_me.full_name, v_worker.name)
    returning * into v_conv;
  end if;

  perform public.chat_post(v_conv.id, v_uid, 'text', v_note, null, v_note);
  return v_conv.id;
end;
$$;
revoke all on function public.contact_worker(uuid, text) from public, anon;
grant execute on function public.contact_worker(uuid, text) to authenticated;


-- Chat → make an offer. Same as in 008_marketplace.sql, except that direct chats
-- have no offers (there is no job or item to agree a price for).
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
  if v_conv.topic = 'direct' then
    raise exception 'Price offers are for quick jobs and Marketplace items. Agree the details here, or post a quick job.';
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
