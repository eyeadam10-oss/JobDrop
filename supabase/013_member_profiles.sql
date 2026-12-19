-- =====================================================================
-- JobDrop profiles for every account (Communication → My profile)
--
-- Run this once in the Supabase SQL Editor, after 012_worker_profiles.sql.
-- It is safe to run again.
--
-- What it changes:
--   * worker_profiles becomes member_profiles: every account has one, made
--     automatically (existing accounts too). Until the member saves My profile,
--     it shows just their name, role and when they joined.
--   * Workers / job seekers: headline, "about me", trades, area, travel
--     distance, usual days, a profile photo and photos of their work.
--   * Customers / employers: a person or a business. A business adds its name
--     ("what it does" is the headline), and its logo and photos.
--   * Who can see a profile: every logged-in member. Workers and businesses can
--     also tick "Show my profile to everyone": then visitors can see it too, and
--     workers appear on Find a worker. A private customer's profile is never public.
--     Phone numbers and email addresses are never part of a profile.
--   * "Message" on a worker's or a business's profile opens a direct chat.
--   * The JobDrop team can hide any profile from everyone but its owner.
-- =====================================================================

-- ---------------------------------------------------------------------
-- The table: rename worker_profiles, or make it if 012 was never run
-- ---------------------------------------------------------------------
do $$
begin
  if to_regclass('public.worker_profiles') is not null and to_regclass('public.member_profiles') is null then
    alter table public.worker_profiles rename to member_profiles;
  end if;
end;
$$;

create table if not exists public.member_profiles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  name text not null default '',
  headline text not null default '' check (char_length(headline) <= 80),
  about text not null default '' check (char_length(about) <= 1500),
  trades text[] not null default '{}' check (cardinality(trades) <= 5),
  area text not null default '' check (char_length(area) <= 60),
  travel_miles integer check (travel_miles between 0 and 100),
  days text[] not null default '{}' check (days <@ array['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']),
  photo_path text,
  work_photos text[] not null default '{}' check (cardinality(work_photos) <= 8),
  visible boolean not null default false,
  hidden_by_admin boolean not null default false,
  member_since timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- The account's role, copied from the account (and kept in step).
alter table public.member_profiles add column if not exists role text not null default 'customer';
-- Customers / employers: hiring for a business, and its name.
alter table public.member_profiles add column if not exists is_business boolean not null default false;
alter table public.member_profiles add column if not exists business_name text not null default '';
-- Set the first time the member saves a finished profile.
alter table public.member_profiles add column if not exists completed_at timestamptz;

alter table public.member_profiles drop constraint if exists member_profiles_business_name_check;
alter table public.member_profiles add constraint member_profiles_business_name_check check (char_length(business_name) <= 80);
alter table public.member_profiles drop constraint if exists member_profiles_role_check;
alter table public.member_profiles add constraint member_profiles_role_check check (role in ('customer', 'worker', 'staff'));

drop index if exists public.worker_profiles_shown_idx;
create index if not exists member_profiles_public_idx on public.member_profiles (updated_at desc) where visible and not hidden_by_admin;

-- Every existing account gets a profile; names and roles come from the account.
insert into public.member_profiles (user_id, name, role, member_since)
select p.id, p.full_name, p.role, p.created_at from public.profiles p
on conflict (user_id) do nothing;

update public.member_profiles m
   set name = p.full_name, role = p.role
  from public.profiles p
 where p.id = m.user_id and (m.name is distinct from p.full_name or m.role is distinct from p.role);

-- Worker profiles saved before this change count as finished.
update public.member_profiles
   set completed_at = updated_at
 where completed_at is null and area <> '' and (trades <> '{}' or headline <> '' or about <> '');

-- Only workers and businesses can be public.
update public.member_profiles
   set visible = false
 where visible and not (role = 'worker' or (role = 'customer' and is_business));


-- ---------------------------------------------------------------------
-- Keep profiles in step with accounts
-- ---------------------------------------------------------------------
drop trigger if exists worker_profiles_follow_name on public.profiles;
drop function if exists public.worker_profiles_follow_name();

create or replace function public.member_profiles_follow_account()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.member_profiles (user_id, name, role, member_since)
    values (new.id, new.full_name, new.role, new.created_at)
    on conflict (user_id) do nothing;
  elsif new.full_name is distinct from old.full_name or new.role is distinct from old.role then
    update public.member_profiles set name = new.full_name, role = new.role where user_id = new.id;
  end if;
  return new;
end;
$$;
revoke all on function public.member_profiles_follow_account() from public, anon, authenticated;

drop trigger if exists member_profiles_follow_account on public.profiles;
create trigger member_profiles_follow_account
  after insert or update of full_name, role on public.profiles
  for each row execute function public.member_profiles_follow_account();


-- ---------------------------------------------------------------------
-- Who can see what
-- ---------------------------------------------------------------------
alter table public.member_profiles enable row level security;
revoke all on public.member_profiles from anon, authenticated;
-- Changes go through save_my_profile() and set_member_profile_hidden() below.
grant select on public.member_profiles to anon, authenticated;

drop policy if exists "Anyone can see shown worker profiles" on public.member_profiles;

drop policy if exists "Members can see profiles" on public.member_profiles;
create policy "Members can see profiles" on public.member_profiles
  for select to authenticated
  using (not hidden_by_admin or user_id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists "Visitors can see public profiles" on public.member_profiles;
create policy "Visitors can see public profiles" on public.member_profiles
  for select to anon
  using (visible and not hidden_by_admin and (role = 'worker' or (role = 'customer' and is_business)));


-- ---------------------------------------------------------------------
-- Functions the website calls
-- ---------------------------------------------------------------------
drop function if exists public.save_worker_profile(text, text, text[], text, integer, text[], text, text[], boolean);
drop function if exists public.set_worker_profile_hidden(uuid, boolean);
drop function if exists public.contact_worker(uuid, text);

-- Communication → My profile → Save.
create or replace function public.save_my_profile(
  p_headline text,
  p_about text,
  p_trades text[],
  p_area text,
  p_travel_miles integer,
  p_days text[],
  p_photo_path text,
  p_work_photos text[],
  p_visible boolean,
  p_is_business boolean,
  p_business_name text
)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_me public.profiles%rowtype;
  v_worker boolean;
  v_business boolean;
  v_headline text := regexp_replace(trim(coalesce(p_headline, '')), '\s+', ' ', 'g');
  v_about text := trim(coalesce(p_about, ''));
  v_area text := regexp_replace(trim(coalesce(p_area, '')), '\s+', ' ', 'g');
  v_business_name text := regexp_replace(trim(coalesce(p_business_name, '')), '\s+', ' ', 'g');
  v_trades text[] := '{}';
  v_days text[] := '{}';
  v_travel integer := null;
  v_photos text[] := coalesce(p_work_photos, '{}');
  v_photo text := nullif(trim(coalesce(p_photo_path, '')), '');
  v_visible boolean := coalesce(p_visible, false);
  v_folder text;
  v_path text;
begin
  select * into v_me from public.profiles p where p.id = v_uid;
  if not found then
    raise exception 'Please log in first.' using errcode = '42501';
  end if;
  v_worker := v_me.role = 'worker';
  v_business := v_me.role = 'customer' and coalesce(p_is_business, false);
  v_folder := v_uid::text || '/';

  if v_worker then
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
    if p_travel_miles is not null and (p_travel_miles < 0 or p_travel_miles > 100) then
      raise exception 'Choose a travel distance of up to 100 miles.';
    end if;
    v_travel := p_travel_miles;
  end if;

  if not v_business then
    v_business_name := '';
  end if;
  if char_length(v_business_name) > 80 then
    raise exception 'Keep the business name to 80 characters.';
  end if;
  if char_length(v_headline) > 80 then
    raise exception 'Keep the headline to 80 characters.';
  end if;
  if char_length(v_about) > 1500 then
    raise exception 'Keep "About" to 1,500 characters.';
  end if;
  if char_length(v_area) > 60 then
    raise exception 'Keep your area to 60 characters.';
  end if;
  if cardinality(v_photos) > 8 then
    raise exception 'Add up to 8 photos.';
  end if;
  if v_photo is not null and left(v_photo, char_length(v_folder)) <> v_folder then
    raise exception 'Please add your profile photo again.';
  end if;
  foreach v_path in array v_photos loop
    if v_path is null or left(v_path, char_length(v_folder)) <> v_folder then
      raise exception 'Please add your photos again.';
    end if;
  end loop;

  if v_business and v_business_name = '' then
    raise exception 'Enter your business name, or untick "I''m hiring for a business".';
  end if;
  -- Only workers and businesses can show their profile to everyone.
  if not (v_worker or v_business) then
    v_visible := false;
  end if;
  if v_visible and v_worker and (cardinality(v_trades) = 0 or v_area = '') then
    raise exception 'Choose at least one trade and enter your area before showing your profile to everyone.';
  end if;
  if v_visible and v_area = '' then
    raise exception 'Enter your area before showing your profile to everyone.';
  end if;

  insert into public.member_profiles as m (
    user_id, name, role, headline, about, trades, area, travel_miles, days, photo_path, work_photos, visible,
    is_business, business_name, member_since, completed_at, updated_at
  )
  values (
    v_uid, v_me.full_name, v_me.role, v_headline, v_about, v_trades, v_area, v_travel, v_days, v_photo, v_photos, v_visible,
    v_business, v_business_name, v_me.created_at, case when v_area <> '' then now() end, now()
  )
  on conflict (user_id) do update
    set name = excluded.name,
        role = excluded.role,
        headline = excluded.headline,
        about = excluded.about,
        trades = excluded.trades,
        area = excluded.area,
        travel_miles = excluded.travel_miles,
        days = excluded.days,
        photo_path = excluded.photo_path,
        work_photos = excluded.work_photos,
        visible = excluded.visible,
        is_business = excluded.is_business,
        business_name = excluded.business_name,
        -- A profile is finished once it has an area; it stays finished.
        completed_at = coalesce(m.completed_at, excluded.completed_at),
        updated_at = now();
end;
$$;
revoke all on function public.save_my_profile(text, text, text[], text, integer, text[], text, text[], boolean, boolean, text) from public, anon;
grant execute on function public.save_my_profile(text, text, text[], text, integer, text[], text, text[], boolean, boolean, text) to authenticated;


-- JobDrop team: hide a profile from everyone but its owner (or show it again).
create or replace function public.set_member_profile_hidden(p_user uuid, p_hidden boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only the JobDrop team can do this.' using errcode = '42501';
  end if;
  update public.member_profiles set hidden_by_admin = coalesce(p_hidden, true) where user_id = p_user;
end;
$$;
revoke all on function public.set_member_profile_hidden(uuid, boolean) from public, anon;
grant execute on function public.set_member_profile_hidden(uuid, boolean) to authenticated;


-- How many quick jobs each worker has agreed on JobDrop (an offer accepted in Chat).
create or replace function public.worker_jobs_agreed()
returns table (user_id uuid, jobs integer)
language sql stable security definer set search_path = ''
as $$
  select c.worker_id, count(*)::integer
    from public.conversations c
    join public.member_profiles m on m.user_id = c.worker_id
   where c.topic = 'job'
     and c.status = 'accepted'
     and m.role = 'worker'
     and not m.hidden_by_admin
   group by c.worker_id;
$$;
revoke all on function public.worker_jobs_agreed() from public;
grant execute on function public.worker_jobs_agreed() to anon, authenticated;


-- A worker's or a business's profile → "Message". Returns the chat's id.
--   topic 'direct': customer_id / customer_name = the member who wrote first,
--                   worker_id / worker_name     = the member they wrote to.
create or replace function public.contact_member(p_member uuid, p_note text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_me public.profiles%rowtype;
  v_them public.member_profiles%rowtype;
  v_conv public.conversations%rowtype;
  v_note text := trim(coalesce(p_note, ''));
begin
  select * into v_me from public.profiles p where p.id = v_uid;
  if not found then
    raise exception 'Log in to send a message.' using errcode = '42501';
  end if;
  if v_note = '' then
    raise exception 'Write a message first.';
  end if;
  if char_length(v_note) > 2000 then
    raise exception 'Messages can be up to 2,000 characters.';
  end if;
  if p_member = v_uid then
    raise exception 'This is your own profile.';
  end if;

  select * into v_them from public.member_profiles m where m.user_id = p_member;
  if not found or v_them.hidden_by_admin then
    raise exception 'This profile is not available any more.';
  end if;
  if not (v_them.role = 'worker' or (v_them.role = 'customer' and v_them.is_business)) then
    raise exception 'You can message workers and businesses from their profile. Reply to this member in a chat about their quick job or item instead.';
  end if;

  select * into v_conv from public.conversations c
   where c.topic = 'direct' and c.customer_id = v_uid and c.worker_id = p_member
   for update;
  if not found then
    -- They may have written first: use that chat.
    select * into v_conv from public.conversations c
     where c.topic = 'direct' and c.customer_id = p_member and c.worker_id = v_uid
     for update;
  end if;

  if found then
    if v_conv.status <> 'open' then
      update public.conversations set status = 'open' where id = v_conv.id;
    end if;
  else
    insert into public.conversations (topic, job_title, customer_id, worker_id, customer_name, worker_name)
    -- A business is named by its business name in the chat list.
    values ('direct', 'Direct message', v_uid, p_member, v_me.full_name,
            case when v_them.is_business and v_them.business_name <> '' then v_them.business_name else v_them.name end)
    returning * into v_conv;
  end if;

  perform public.chat_post(v_conv.id, v_uid, 'text', v_note, null, v_note);
  return v_conv.id;
end;
$$;
revoke all on function public.contact_member(uuid, text) from public, anon;
grant execute on function public.contact_member(uuid, text) to authenticated;
