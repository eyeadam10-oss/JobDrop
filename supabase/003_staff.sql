-- =====================================================================
-- JobDrop staff accounts: the team that uses Admin Control
--
-- Run AFTER schema.sql and 002_front_page.sql, once, in your Supabase project:
--   Dashboard → SQL Editor → New query → paste this whole file → Run
-- It is safe to run again.
--
-- How staff get access:
--   1. An admin creates an invite for a work email (Admin Control → Team).
--      The app shows a one-time code, valid for 7 days.
--   2. The team member opens <your site>/admin, chooses "I have an invite",
--      and creates their own password using that email and code.
--   Without a valid code for that exact email, no staff account can be created.
--
-- The very first admin (the owner) is set up once from the SQL Editor:
--   select public.create_owner_invite('you@yourcompany.com');
-- It shows a code; then use it at <your site>/admin → "I have an invite".
-- It only works while there is no admin yet.
-- =====================================================================


-- Staff is a third kind of account, next to customers and workers.
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('customer', 'worker', 'staff'));


-- ---------------------------------------------------------------------
-- Invites. Only a hash of each code is stored, never the code itself.
-- ---------------------------------------------------------------------
create table if not exists public.staff_invites (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email)),
  code_hash text not null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  used_at timestamptz,
  used_by uuid references public.profiles (id) on delete set null
);

alter table public.staff_invites enable row level security;
revoke all on public.staff_invites from anon, authenticated;
-- Admins can see invites (never the code hash) and withdraw unused ones.
grant select (id, email, created_by, created_at, expires_at, used_at, used_by) on public.staff_invites to authenticated;
grant delete on public.staff_invites to authenticated;

drop policy if exists "Admins see invites" on public.staff_invites;
create policy "Admins see invites" on public.staff_invites
  for select to authenticated
  using (public.is_admin());

drop policy if exists "Admins withdraw unused invites" on public.staff_invites;
create policy "Admins withdraw unused invites" on public.staff_invites
  for delete to authenticated
  using (public.is_admin() and used_at is null);


-- Codes look like 7F3A-91C2-B04E-11D0; spaces, dashes and letter case are ignored.
create or replace function public.staff_code_hash(p_code text)
returns text
language sql immutable set search_path = ''
as $$
  select encode(sha256(convert_to(upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')), 'UTF8')), 'hex');
$$;

-- Creates (or replaces) the invite for one email and returns its code. Internal: called by the two functions below.
create or replace function public.issue_staff_invite(p_email text, p_created_by uuid)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_email text := lower(trim(coalesce(p_email, '')));
  v_code text;
begin
  if v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'Enter a valid email address.';
  end if;
  if exists (select 1 from auth.users u where lower(u.email) = v_email) then
    raise exception 'This email already has a JobDrop account.';
  end if;

  v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8) || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));

  insert into public.staff_invites (email, code_hash, created_by)
  values (v_email, public.staff_code_hash(v_code), p_created_by)
  on conflict (email) do update
    set code_hash = excluded.code_hash,
        created_by = excluded.created_by,
        created_at = now(),
        expires_at = now() + interval '7 days',
        used_at = null,
        used_by = null;

  return substr(v_code, 1, 4) || '-' || substr(v_code, 5, 4) || '-' || substr(v_code, 9, 4) || '-' || substr(v_code, 13, 4);
end;
$$;

revoke all on function public.issue_staff_invite(text, uuid) from public, anon, authenticated;

-- Admin Control → Team → "Invite a team member".
create or replace function public.create_staff_invite(p_email text)
returns text
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can invite staff.' using errcode = '42501';
  end if;
  return public.issue_staff_invite(p_email, auth.uid());
end;
$$;

revoke all on function public.create_staff_invite(text) from public, anon;
grant execute on function public.create_staff_invite(text) to authenticated;

-- Owner set-up, run once from the SQL Editor. Nobody can call it from the website.
create or replace function public.create_owner_invite(p_email text)
returns text
language plpgsql security definer set search_path = ''
as $$
begin
  if exists (select 1 from public.profiles p where p.is_admin) then
    raise exception 'An admin already exists. Invite more staff from Admin Control → Team.';
  end if;
  return public.issue_staff_invite(p_email, null);
end;
$$;

revoke all on function public.create_owner_invite(text) from public, anon, authenticated;


-- ---------------------------------------------------------------------
-- Sign-up: staff accounts need a valid, unused, unexpired invite for that email.
-- Everyone else becomes a customer or worker, as before. Nobody can choose admin.
-- ---------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_requested text := new.raw_user_meta_data ->> 'role';
  v_invite uuid;
  v_role text;
begin
  if v_requested = 'staff' then
    select i.id into v_invite
    from public.staff_invites i
    where i.email = lower(new.email)
      and i.used_at is null
      and i.expires_at > now()
      and i.code_hash = public.staff_code_hash(new.raw_user_meta_data ->> 'invite_code')
    for update;
    if v_invite is null then
      raise exception 'invalid_staff_invite';
    end if;
    v_role := 'staff';
  elsif v_requested = 'worker' then
    v_role := 'worker';
  else
    v_role := 'customer';
  end if;

  insert into public.profiles (id, full_name, phone, role, is_admin)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data ->> 'phone', ''),
    v_role,
    v_role = 'staff'
  );

  if v_invite is not null then
    update public.staff_invites set used_at = now(), used_by = new.id where id = v_invite;
  end if;
  return new;
end;
$$;


-- ---------------------------------------------------------------------
-- Admin Control → Team: the people with admin access, with their emails.
-- ---------------------------------------------------------------------
create or replace function public.list_staff()
returns table (id uuid, full_name text, email text, role text, is_admin boolean, created_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can see the team.' using errcode = '42501';
  end if;
  return query
    select p.id, p.full_name, u.email::text, p.role, p.is_admin, p.created_at
    from public.profiles p
    join auth.users u on u.id = p.id
    where p.is_admin or p.role = 'staff'
    order by p.created_at;
end;
$$;

revoke all on function public.list_staff() from public, anon;
grant execute on function public.list_staff() to authenticated;

-- Turn someone's admin access on or off. You cannot change your own, so the team is never left without an admin by mistake.
create or replace function public.set_staff_access(p_user uuid, p_enabled boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can change staff access.' using errcode = '42501';
  end if;
  if p_user = auth.uid() then
    raise exception 'You cannot change your own admin access.';
  end if;
  update public.profiles set is_admin = p_enabled where id = p_user;
end;
$$;

revoke all on function public.set_staff_access(uuid, boolean) from public, anon;
grant execute on function public.set_staff_access(uuid, boolean) to authenticated;


-- ---------------------------------------------------------------------
-- Front page totals: the team is not counted as members.
-- (Same as in 002_front_page.sql, which now has this change too.)
-- ---------------------------------------------------------------------
create or replace function public.public_stats()
returns json
language sql stable security definer set search_path = ''
as $$
  select json_build_object(
    'members', (select count(*) from public.profiles where role in ('customer', 'worker')),
    'workers', (select count(*) from public.profiles where role = 'worker'),
    'customers', (select count(*) from public.profiles where role = 'customer'),
    'quick_jobs', (select count(*) from public.service_requests),
    'quick_jobs_matched', (select count(*) from public.service_requests where status = 'matched'),
    'job_adverts', (select count(*) from public.job_adverts),
    'applications', (select count(*) from public.job_applications),
    'visits', (select coalesce(sum(visits), 0) from public.site_visit_days),
    'reviews', (select count(*) from public.site_reviews where approved),
    'average_rating', (select round(avg(rating)::numeric, 1) from public.site_reviews where approved),
    'daily', (
      select json_agg(
        json_build_object('day', d.day::date, 'visits', coalesce(v.visits, 0), 'posts', coalesce(p.posts, 0))
        order by d.day
      )
      from generate_series(current_date - 13, current_date, interval '1 day') as d(day)
      left join public.site_visit_days v on v.day = d.day::date
      left join (
        select created_at::date as day, count(*) as posts
        from (
          select created_at from public.service_requests
          union all
          select created_at from public.job_adverts
        ) all_posts
        group by 1
      ) p on p.day = d.day::date
    ),
    'by_trade', (
      select coalesce(json_object_agg(trade, total), '{}'::json)
      from (select trade, count(*) as total from public.service_requests group by trade) t
    ),
    'rating_counts', (
      select coalesce(json_object_agg(rating, total), '{}'::json)
      from (select rating, count(*) as total from public.site_reviews where approved group by rating) r
    )
  );
$$;

revoke all on function public.public_stats() from public;
grant execute on function public.public_stats() to anon, authenticated;
