-- =====================================================================
-- JobDrop: let the team reset the visit count back to 0
--
-- Run this once in the Supabase SQL Editor, after 002_front_page.sql.
-- It is safe to run again.
--
-- What it adds:
--   * reset_visits(): deletes every daily visit total in site_visit_days,
--     so the front page's visits total and its "Visits per day" chart start
--     again from 0. It returns how many visits were removed.
--     Only the JobDrop team can run it, from
--     Admin Control → Staff → Visits.
-- =====================================================================

create or replace function public.reset_visits()
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  removed integer;
begin
  if not public.is_admin() then
    raise exception 'Only the JobDrop team can reset the visit count.' using errcode = 'P0001';
  end if;

  select coalesce(sum(visits), 0) into removed from public.site_visit_days;
  -- The where clause keeps Supabase's "no delete without a where" safety check happy; it matches every day.
  delete from public.site_visit_days where day is not null;
  return removed;
end;
$$;
revoke all on function public.reset_visits() from public, anon;
grant execute on function public.reset_visits() to authenticated;
