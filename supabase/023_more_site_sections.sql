-- =====================================================================
-- JobDrop: a Show/Hide switch for every part of the site
--
-- Run this once in the Supabase SQL Editor, after 020_site_sections.sql.
-- It is safe to run again: it never changes a switch the team has set.
--
-- What it adds:
--   * Five more switches in Admin Control → Staff → Site sections, beside
--     Quick Jobs and JobDrop Build. They all start Shown:
--       jobs       Job Adverts (the dashboard and Advertise a Job)
--       market     Marketplace (the Market and Sell an item)
--       shop       JobDrop Shop (the Shop and the Basket)
--       chat       Chat
--       community  Community (posts and group chats)
--   * hidden_since: when a part was hidden, so paid job adverts get their
--     time back. When Job Adverts is shown again, every paid advert that
--     was still live when it was hidden ends that much later (hidden for
--     3 days = ends 3 days later).
--   * set_site_section now returns how many adverts got time back (0 for
--     everything else).
-- =====================================================================

alter table public.site_sections drop constraint if exists site_sections_id_check;
alter table public.site_sections add constraint site_sections_id_check
  check (id in ('quick', 'build', 'jobs', 'market', 'shop', 'chat', 'community'));

alter table public.site_sections add column if not exists hidden_since timestamptz;

-- The new switches start Shown: these parts are already open to everyone.
insert into public.site_sections (id, visible)
values ('jobs', true), ('market', true), ('shop', true), ('chat', true), ('community', true)
on conflict (id) do nothing;

-- Parts hidden before this file was run: hidden since their last change.
update public.site_sections
   set hidden_since = updated_at
 where not visible and hidden_since is null;


-- The team shows a part of the site to everyone, or hides it again.
-- Returns how many job adverts got the hidden time added to their end date.
drop function if exists public.set_site_section(text, boolean);
create function public.set_site_section(p_section text, p_visible boolean)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_section public.site_sections%rowtype;
  v_extended integer := 0;
begin
  if not public.is_admin() then
    raise exception 'Only the JobDrop team can show or hide parts of the site.' using errcode = 'P0001';
  end if;
  if p_visible is null then
    raise exception 'Choose whether to show or hide it.' using errcode = 'P0001';
  end if;

  select * into v_section from public.site_sections where id = p_section for update;
  if not found then
    raise exception 'That part of the site does not exist.' using errcode = 'P0001';
  end if;

  -- Already the way the team wants it: nothing changes (and no advert gets time twice).
  if v_section.visible = p_visible then
    return 0;
  end if;

  if not p_visible then
    update public.site_sections
       set visible = false, hidden_since = now(), updated_at = now(), updated_by = auth.uid()
     where id = p_section;
    return 0;
  end if;

  -- Shown again. Paid job adverts that were live when Job Adverts was hidden get the hidden time back.
  if p_section = 'jobs' and v_section.hidden_since is not null then
    update public.job_adverts
       set expires_at = expires_at + (now() - v_section.hidden_since)
     where payment_status = 'paid'
       and expires_at > v_section.hidden_since;
    get diagnostics v_extended = row_count;
  end if;

  update public.site_sections
     set visible = true, hidden_since = null, updated_at = now(), updated_by = auth.uid()
   where id = p_section;
  return v_extended;
end;
$$;
revoke all on function public.set_site_section(text, boolean) from public, anon;
grant execute on function public.set_site_section(text, boolean) to authenticated;
