-- =====================================================================
-- JobDrop database setup
--
-- Run once in your Supabase project:
--   Dashboard → SQL Editor → New query → paste this whole file → Run
--
-- It creates the tables, the security rules (row level security) that
-- decide who can see and change what, and the automatic steps
-- (triggers) the app relies on. It is safe to run again.
--
-- Then run, in order:
--   002_front_page.sql     visit counter, public stats, site reviews
--   003_staff.sql          staff accounts and invites for Admin Control
--   004_communication.sql  picking up quick jobs, offers, Chat, Community
--   005_email_codes.sql    staff skip email codes; totals count verified members
--   006_delete_account.sql members can delete their own account
--   007_payments.sql       paid posting (Stripe), editing posts, CV uploads
--   008_marketplace.sql    Marketplace: buying and selling work items
--   009_shop.sql           JobDrop Shop: products, basket orders, Shop orders
--   010_notifications.sql  email notifications (chat, applications, reminders)
--   011_group_chats.sql    Community group chats (needs 004 first)
--   012_worker_profiles.sql Worker profiles, Find a worker and direct messages (needs 004 and 008 first)
--   013_member_profiles.sql A profile for every account, workers and businesses (needs 012 first)
--   014_free_quick_jobs.sql Quick Jobs are free to post (needs 007 first)
--   015_delete_chats.sql   Delete a chat from your own list (needs 004 first)
--   016_jobdrop_build.sql  JobDrop Build: requests for websites and business tools
--   017_build_products.sql JobDrop Build: ready-made products, personal prices and orders (needs 016 first)
--   018_feedback.sql       Feedback about the website, from the Feedback button on every page
--   019_market_until_sold.sql Marketplace items stay up until they sell (needs 008 first; run it again after 008)
--   020_site_sections.sql  Switches to show or hide Quick Jobs and JobDrop Build (both start hidden)
--   021_reset_visits.sql   Lets the team reset the visit count (Admin Control → Staff → Visits)
--   022_visit_sources.sql  Where visits come from (search, Facebook, Instagram, TikTok, other, direct); run after 021
--   023_more_site_sections.sql  Switches for Job Adverts, Marketplace, the Shop, Chat and Community; run after 020
--   024_posting_fees.sql   Switch the Job Advert and Marketplace fees off (free posting) and on again
--   025_posting_prices_and_bundles.sql  Prices the team can change, sales and bundles; run after 024 (Admin Control → Payments → Posting fees)
-- If you run this file again later, run 004_communication.sql again after
-- it too: 004 changes some of the rules set here. Likewise, run
-- 005_email_codes.sql again after re-running 002 or 003, run
-- 007_payments.sql again after re-running this file, 004 or 005, and run
-- 008_marketplace.sql again after re-running 004 or 007. 009_shop.sql
-- needs 008 to have been run first. Run 010_notifications.sql again after
-- re-running this file (it resets who may change which profile details).
-- Run 012_worker_profiles.sql again after re-running 004 or 008 (they reset
-- the chat topics and price offers that 012 changes), and run
-- 013_member_profiles.sql again after re-running 012. Run 014_free_quick_jobs.sql
-- again after re-running this file, 004 or 007 (they reset how new quick jobs start).
-- =====================================================================


-- ---------------------------------------------------------------------
-- Profiles: one per account, created automatically at sign-up
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  phone text not null default '',
  role text not null check (role in ('customer', 'worker')),
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

-- Helpers used by the security rules below.
create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((select p.is_admin from public.profiles p where p.id = auth.uid()), false);
$$;

create or replace function public.my_role()
returns text
language sql stable security definer set search_path = ''
as $$
  select p.role from public.profiles p where p.id = auth.uid();
$$;

-- Copy the name, phone and role given at sign-up into a new profile.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, phone, role)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data ->> 'phone', ''),
    case when new.raw_user_meta_data ->> 'role' = 'worker' then 'worker' else 'customer' end
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
-- People may change their own name and phone, never their role or admin flag.
grant update (full_name, phone) on public.profiles to authenticated;

drop policy if exists "Read own profile, admins read all" on public.profiles;
create policy "Read own profile, admins read all" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or public.is_admin());

drop policy if exists "Update own profile" on public.profiles;
create policy "Update own profile" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));


-- ---------------------------------------------------------------------
-- LocalBridge quick jobs: posted by customers, visible to everyone
-- ---------------------------------------------------------------------
create table if not exists public.service_requests (
  id uuid primary key default gen_random_uuid(),
  poster_id uuid not null references public.profiles (id) on delete cascade,
  poster_name text not null,
  trade text not null,
  location text not null,
  details text not null,
  timing text not null,
  timing_date text,
  channels text[] not null default '{}',
  status text not null default 'new' check (status in ('new', 'contacting', 'matched')),
  created_at timestamptz not null default now()
);

-- The poster and their name always come from the logged-in account.
create or replace function public.service_requests_before_insert()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  new.poster_id := auth.uid();
  new.poster_name := (select p.full_name from public.profiles p where p.id = auth.uid());
  new.status := 'new';
  new.created_at := now();
  return new;
end;
$$;

drop trigger if exists service_requests_before_insert on public.service_requests;
create trigger service_requests_before_insert
  before insert on public.service_requests
  for each row execute function public.service_requests_before_insert();

alter table public.service_requests enable row level security;
revoke all on public.service_requests from anon, authenticated;
grant select on public.service_requests to anon, authenticated;
grant insert, delete on public.service_requests to authenticated;
grant update (status) on public.service_requests to authenticated;

drop policy if exists "Anyone can view quick jobs" on public.service_requests;
create policy "Anyone can view quick jobs" on public.service_requests
  for select to anon, authenticated
  using (true);

drop policy if exists "Customers can post quick jobs" on public.service_requests;
create policy "Customers can post quick jobs" on public.service_requests
  for insert to authenticated
  with check (public.my_role() = 'customer');

drop policy if exists "Poster or admin can change status" on public.service_requests;
create policy "Poster or admin can change status" on public.service_requests
  for update to authenticated
  using (poster_id = (select auth.uid()) or public.is_admin())
  with check (poster_id = (select auth.uid()) or public.is_admin());

drop policy if exists "Poster or admin can remove quick jobs" on public.service_requests;
create policy "Poster or admin can remove quick jobs" on public.service_requests
  for delete to authenticated
  using (poster_id = (select auth.uid()) or public.is_admin());


-- ---------------------------------------------------------------------
-- JobAlert adverts: posted by employers, visible to everyone
-- ---------------------------------------------------------------------
create table if not exists public.job_adverts (
  id uuid primary key default gen_random_uuid(),
  poster_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  employer text not null,
  location text not null,
  job_type text not null check (job_type in ('Full-time', 'Part-time', 'Temporary', 'Apprenticeship')),
  pay text,
  description text not null,
  require_cv boolean not null default false,
  require_cover_letter boolean not null default false,
  application_count integer not null default 0,
  created_at timestamptz not null default now()
);

create or replace function public.job_adverts_before_insert()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  new.poster_id := auth.uid();
  new.application_count := 0;
  new.created_at := now();
  return new;
end;
$$;

drop trigger if exists job_adverts_before_insert on public.job_adverts;
create trigger job_adverts_before_insert
  before insert on public.job_adverts
  for each row execute function public.job_adverts_before_insert();

alter table public.job_adverts enable row level security;
revoke all on public.job_adverts from anon, authenticated;
grant select on public.job_adverts to anon, authenticated;
grant insert, delete on public.job_adverts to authenticated;

drop policy if exists "Anyone can view job adverts" on public.job_adverts;
create policy "Anyone can view job adverts" on public.job_adverts
  for select to anon, authenticated
  using (true);

drop policy if exists "Employers can post job adverts" on public.job_adverts;
create policy "Employers can post job adverts" on public.job_adverts
  for insert to authenticated
  with check (public.my_role() = 'customer');

drop policy if exists "Poster or admin can remove job adverts" on public.job_adverts;
create policy "Poster or admin can remove job adverts" on public.job_adverts
  for delete to authenticated
  using (poster_id = (select auth.uid()) or public.is_admin());


-- ---------------------------------------------------------------------
-- Job applications: private to the applicant, the employer and admins
-- ---------------------------------------------------------------------
create table if not exists public.job_applications (
  id uuid primary key default gen_random_uuid(),
  advert_id uuid not null references public.job_adverts (id) on delete cascade,
  applicant_id uuid not null references public.profiles (id) on delete cascade,
  advert_title text not null,
  applicant_name text not null,
  contact text not null,
  cv_file_name text,
  cv_summary text,
  cover_letter text,
  cover_file_name text,
  created_at timestamptz not null default now()
);

create or replace function public.job_applications_before_insert()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  new.applicant_id := auth.uid();
  new.created_at := now();
  return new;
end;
$$;

drop trigger if exists job_applications_before_insert on public.job_applications;
create trigger job_applications_before_insert
  before insert on public.job_applications
  for each row execute function public.job_applications_before_insert();

-- Keep the advert's application count up to date.
create or replace function public.job_applications_after_insert()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update public.job_adverts set application_count = application_count + 1 where id = new.advert_id;
  return null;
end;
$$;

drop trigger if exists job_applications_after_insert on public.job_applications;
create trigger job_applications_after_insert
  after insert on public.job_applications
  for each row execute function public.job_applications_after_insert();

alter table public.job_applications enable row level security;
revoke all on public.job_applications from anon, authenticated;
grant select, insert on public.job_applications to authenticated;

drop policy if exists "Applicant, employer or admin can view applications" on public.job_applications;
create policy "Applicant, employer or admin can view applications" on public.job_applications
  for select to authenticated
  using (
    applicant_id = (select auth.uid())
    or public.is_admin()
    or exists (select 1 from public.job_adverts a where a.id = advert_id and a.poster_id = (select auth.uid()))
  );

drop policy if exists "Job seekers can apply" on public.job_applications;
create policy "Job seekers can apply" on public.job_applications
  for insert to authenticated
  with check (public.my_role() = 'worker');


-- ---------------------------------------------------------------------
-- Worker availability ("Available Local Pros Today"): logged-in users only
-- ---------------------------------------------------------------------
create table if not exists public.worker_availability (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  trade text not null,
  area text not null,
  days text[] not null default '{}',
  created_at timestamptz not null default now()
);

create or replace function public.worker_availability_before_insert()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  new.user_id := auth.uid();
  new.created_at := now();
  return new;
end;
$$;

drop trigger if exists worker_availability_before_insert on public.worker_availability;
create trigger worker_availability_before_insert
  before insert on public.worker_availability
  for each row execute function public.worker_availability_before_insert();

alter table public.worker_availability enable row level security;
revoke all on public.worker_availability from anon, authenticated;
grant select, insert, delete on public.worker_availability to authenticated;

drop policy if exists "Logged-in users can view availability" on public.worker_availability;
create policy "Logged-in users can view availability" on public.worker_availability
  for select to authenticated
  using (true);

drop policy if exists "Workers can add availability" on public.worker_availability;
create policy "Workers can add availability" on public.worker_availability
  for insert to authenticated
  with check (public.my_role() = 'worker');

drop policy if exists "Owner or admin can remove availability" on public.worker_availability;
create policy "Owner or admin can remove availability" on public.worker_availability
  for delete to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());


-- ---------------------------------------------------------------------
-- Reports / complaints: anyone logged in can send; admins review
-- ---------------------------------------------------------------------
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  target text not null check (target in ('worker', 'customer')),
  target_name text not null,
  reason text not null,
  details text not null,
  status text not null default 'Open' check (status in ('Open', 'Investigating', 'Resolved')),
  created_at timestamptz not null default now()
);

create or replace function public.reports_before_insert()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  new.reporter_id := auth.uid();
  new.status := 'Open';
  new.created_at := now();
  return new;
end;
$$;

drop trigger if exists reports_before_insert on public.reports;
create trigger reports_before_insert
  before insert on public.reports
  for each row execute function public.reports_before_insert();

alter table public.reports enable row level security;
revoke all on public.reports from anon, authenticated;
grant select, insert on public.reports to authenticated;
grant update (status) on public.reports to authenticated;

drop policy if exists "Reporter or admin can view reports" on public.reports;
create policy "Reporter or admin can view reports" on public.reports
  for select to authenticated
  using (reporter_id = (select auth.uid()) or public.is_admin());

drop policy if exists "Logged-in users can send reports" on public.reports;
create policy "Logged-in users can send reports" on public.reports
  for insert to authenticated
  with check (true);

drop policy if exists "Admins can update reports" on public.reports;
create policy "Admins can update reports" on public.reports
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());


-- ---------------------------------------------------------------------
-- Reviews: moderated by admins
-- ---------------------------------------------------------------------
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles (id) on delete cascade,
  subject_type text not null check (subject_type in ('worker', 'customer')),
  subject_name text not null,
  rating integer not null check (rating between 1 and 5),
  comment text not null,
  created_at timestamptz not null default now()
);

create or replace function public.reviews_before_insert()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  new.author_id := auth.uid();
  new.created_at := now();
  return new;
end;
$$;

drop trigger if exists reviews_before_insert on public.reviews;
create trigger reviews_before_insert
  before insert on public.reviews
  for each row execute function public.reviews_before_insert();

alter table public.reviews enable row level security;
revoke all on public.reviews from anon, authenticated;
grant select, insert, delete on public.reviews to authenticated;

drop policy if exists "Admins can view reviews" on public.reviews;
create policy "Admins can view reviews" on public.reviews
  for select to authenticated
  using (public.is_admin());

drop policy if exists "Logged-in users can write reviews" on public.reviews;
create policy "Logged-in users can write reviews" on public.reviews
  for insert to authenticated
  with check (true);

drop policy if exists "Admins can remove reviews" on public.reviews;
create policy "Admins can remove reviews" on public.reviews
  for delete to authenticated
  using (public.is_admin());


-- =====================================================================
-- Making someone an admin
-- Staff accounts are created with invites: see 003_staff.sql. The owner runs
--   select public.create_owner_invite('you@yourcompany.com');
-- once, then uses the code at <site>/admin -> "I have an invite". After that,
-- invite the team from Admin Control -> Team.
--
-- To give an existing member account admin access instead, run:
--   update public.profiles set is_admin = true
--   where id = (select id from auth.users where email = 'you@example.com');
-- =====================================================================
