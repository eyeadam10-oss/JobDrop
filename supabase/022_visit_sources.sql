-- =====================================================================
-- JobDrop: where visits come from
--
-- Run this once in the Supabase SQL Editor, after 002_front_page.sql and
-- 021_reset_visits.sql. It is safe to run again.
--
-- What it adds:
--   * site_visit_sources: for each day, how many visits came from each kind
--     of place: search (Google or another search engine), facebook,
--     instagram, tiktok, other (another website) or direct (no website
--     given: the address was typed, a bookmark, or an app like WhatsApp).
--     Only these totals are kept: never the address of the page a visitor
--     came from, and nothing personal.
--   * record_visit_from(source): counts a visit in the daily total (as
--     record_visit() does) and under where it came from. The site calls it
--     once per browser session; robots and the team's own devices are
--     skipped by the site before it calls.
--   * visit_sources(): the last 14 days of these totals, for
--     Admin Control → Staff → Visits (the JobDrop team only).
--   * reset_visits() now clears these totals too.
-- =====================================================================

create table if not exists public.site_visit_sources (
  day date not null,
  source text not null check (source in ('search', 'facebook', 'instagram', 'tiktok', 'other', 'direct')),
  visits integer not null default 0,
  primary key (day, source)
);

alter table public.site_visit_sources enable row level security;
revoke all on public.site_visit_sources from anon, authenticated;
-- No policies: only the functions below read or change this table.


-- Counts one visit: in the day's total and under where it came from.
create or replace function public.record_visit_from(p_source text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_source text := case
    when p_source in ('search', 'facebook', 'instagram', 'tiktok', 'other', 'direct') then p_source
    else 'other'
  end;
begin
  insert into public.site_visit_days (day, visits) values (current_date, 1)
  on conflict (day) do update set visits = public.site_visit_days.visits + 1;

  insert into public.site_visit_sources (day, source, visits) values (current_date, v_source, 1)
  on conflict (day, source) do update set visits = public.site_visit_sources.visits + 1;
end;
$$;
revoke all on function public.record_visit_from(text) from public;
grant execute on function public.record_visit_from(text) to anon, authenticated;


-- The last 14 days (today included), one row per day and source, for the team.
create or replace function public.visit_sources()
returns json
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only the JobDrop team can see where visits came from.' using errcode = 'P0001';
  end if;
  return (
    select coalesce(json_agg(json_build_object('day', s.day, 'source', s.source, 'visits', s.visits) order by s.day, s.source), '[]'::json)
    from public.site_visit_sources s
    where s.day > current_date - 14
  );
end;
$$;
revoke all on function public.visit_sources() from public, anon;
grant execute on function public.visit_sources() to authenticated;


-- Same as in 021_reset_visits.sql, and also clears where visits came from.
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
  -- The where clauses keep Supabase's "no delete without a where" safety check happy; they match every row.
  delete from public.site_visit_days where day is not null;
  delete from public.site_visit_sources where day is not null;
  return removed;
end;
$$;
revoke all on function public.reset_visits() from public, anon;
grant execute on function public.reset_visits() to authenticated;
