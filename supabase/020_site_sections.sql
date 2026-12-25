-- =====================================================================
-- JobDrop: switch whole parts of the site on and off
--
-- Run this once in the Supabase SQL Editor. It is safe to run again: it
-- never changes a switch the team has already set.
--
-- What it adds:
--   * site_sections: one switch per part of the site that can be hidden.
--       quick  Quick Jobs (the dashboard, Post a Quick Job, My Quick Jobs)
--              and Find a worker
--       build  JobDrop Build (What we build, Ready-made, Message the team)
--     When a switch is off, only the JobDrop team sees that part; everyone
--     else sees the site without it. Both start off.
--   * Anyone can read the switches (the site needs them to draw its menu).
--   * Only the JobDrop team can change them, in
--     Admin Control → Staff → Site sections (set_site_section).
-- =====================================================================

create table if not exists public.site_sections (
  id text primary key check (id in ('quick', 'build')),
  visible boolean not null default true,
  updated_at timestamptz not null default now(),
  -- The team member who last changed it; kept without the link if their account is deleted.
  updated_by uuid references public.profiles (id) on delete set null
);

-- Both parts start hidden, until JobDrop has customers for them.
insert into public.site_sections (id, visible) values ('quick', false), ('build', false)
on conflict (id) do nothing;

alter table public.site_sections enable row level security;

-- Everyone reads; nobody writes directly (the team uses set_site_section).
revoke all on public.site_sections from anon, authenticated;
grant select on public.site_sections to anon, authenticated;

drop policy if exists "Anyone can see which parts of the site are shown" on public.site_sections;
create policy "Anyone can see which parts of the site are shown" on public.site_sections
  for select to anon, authenticated
  using (true);


-- The team shows a part of the site to everyone, or hides it again.
create or replace function public.set_site_section(p_section text, p_visible boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only the JobDrop team can show or hide parts of the site.' using errcode = 'P0001';
  end if;
  if p_visible is null then
    raise exception 'Choose whether to show or hide it.' using errcode = 'P0001';
  end if;
  update public.site_sections
     set visible = p_visible, updated_at = now(), updated_by = auth.uid()
   where id = p_section;
  if not found then
    raise exception 'That part of the site does not exist.' using errcode = 'P0001';
  end if;
end;
$$;
revoke all on function public.set_site_section(text, boolean) from public, anon;
grant execute on function public.set_site_section(text, boolean) to authenticated;
