-- =====================================================================
-- JobDrop posting fees: one switch for charging to post
--
-- Run AFTER schema.sql, 002, 003 and 004, once, in your Supabase project:
--   Dashboard → SQL Editor → New query → paste this whole file → Run
-- It is safe to run again, and it never changes settings you already saved.
--
-- Payments start OFF: posting a quick job (LocalBridge) or a job advert
-- (JobAlert) is free. Admins turn them on or off in Admin Control → Payments.
-- =====================================================================

create table if not exists public.site_settings (
  -- Exactly one row.
  id boolean primary key default true check (id),
  payments_enabled boolean not null default false,
  quick_job_fee numeric(10, 2) not null default 0 check (quick_job_fee >= 0 and quick_job_fee <= 1000),
  job_advert_fee numeric(10, 2) not null default 0 check (job_advert_fee >= 0 and job_advert_fee <= 1000),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id) on delete set null
);

insert into public.site_settings (id) values (true) on conflict (id) do nothing;

create or replace function public.site_settings_before_update()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  new.id := true;
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end;
$$;

drop trigger if exists site_settings_before_update on public.site_settings;
create trigger site_settings_before_update
  before update on public.site_settings
  for each row execute function public.site_settings_before_update();

alter table public.site_settings enable row level security;
revoke all on public.site_settings from anon, authenticated;
-- Everyone can see whether posting costs money, so the forms can show the fee.
grant select on public.site_settings to anon, authenticated;
grant update (payments_enabled, quick_job_fee, job_advert_fee) on public.site_settings to authenticated;

drop policy if exists "Site settings are public" on public.site_settings;
create policy "Site settings are public" on public.site_settings
  for select to anon, authenticated
  using (true);

drop policy if exists "Admins change site settings" on public.site_settings;
create policy "Admins change site settings" on public.site_settings
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());
