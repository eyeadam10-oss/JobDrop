-- =====================================================================
-- JobDrop: feedback about the website
--
-- Run this once in the Supabase SQL Editor. It is safe to run again.
--
-- What it adds:
--   * site_feedback: what people send with the Feedback button that sits
--     on every page. Anyone can send it, logged in or not. The server
--     (worker/index.ts, POST /api/feedback) checks each one, saves it here
--     through feedback_submit and emails it to the JobDrop team.
--   * Only the JobDrop team can read, update and remove it, in
--     Admin Control → Safety and feedback → Website feedback.
--   * Spam limits: at most 5 an hour from one internet connection and 60
--     an hour in total. The connection is kept only as a scrambled code,
--     forgotten after 30 days. Feedback is deleted after 2 years.
-- =====================================================================

create table if not exists public.site_feedback (
  id uuid primary key default gen_random_uuid(),
  -- Set when the sender was logged in; kept if their account is deleted, without the link.
  user_id uuid references public.profiles (id) on delete set null,
  -- idea: "An idea", problem: "Something isn't working", praise: "Something I like", other.
  kind text not null check (kind in ('idea', 'problem', 'praise', 'other')),
  message text not null check (char_length(message) between 5 and 2000),
  -- The page they were on, e.g. "Quick Jobs".
  page text not null default '' check (char_length(page) <= 80),
  -- new → read (seen by the team) → done (dealt with).
  status text not null default 'new' check (status in ('new', 'read', 'done')),
  -- The team's own notes; never shown to the sender.
  staff_note text not null default '' check (char_length(staff_note) <= 1000),
  -- A scrambled code for the sender's internet connection, for the spam limit. Cleared after 30 days.
  ip_hash text,
  -- When the team was emailed about it; null until then (the server tries again later).
  emailed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists site_feedback_created_at on public.site_feedback (created_at desc);
create index if not exists site_feedback_ip_hash on public.site_feedback (ip_hash, created_at) where ip_hash is not null;

alter table public.site_feedback enable row level security;

-- Nobody writes to the table directly: the server adds feedback through
-- feedback_submit, and the team changes it through feedback_update.
revoke all on public.site_feedback from anon, authenticated;
grant select, delete on public.site_feedback to authenticated;

drop policy if exists "JobDrop team can view website feedback" on public.site_feedback;
create policy "JobDrop team can view website feedback" on public.site_feedback
  for select to authenticated
  using ((select public.is_admin()));

drop policy if exists "JobDrop team can remove website feedback" on public.site_feedback;
create policy "JobDrop team can remove website feedback" on public.site_feedback
  for delete to authenticated
  using ((select public.is_admin()));


-- One piece of feedback as the server needs it: without the connection code,
-- with the sender's profile name if they were logged in.
create or replace function public.feedback_for_server(p_row public.site_feedback)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select (to_jsonb(p_row) - 'ip_hash')
         || jsonb_build_object('member_name', (select p.full_name from public.profiles p where p.id = p_row.user_id));
$$;
revoke all on function public.feedback_for_server(public.site_feedback) from public, anon, authenticated;
grant execute on function public.feedback_for_server(public.site_feedback) to service_role;


-- Saves feedback sent with the Feedback button. Only the server calls this.
create or replace function public.feedback_submit(
  p_kind text,
  p_message text,
  p_page text,
  p_user uuid,
  p_ip_hash text
)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_row public.site_feedback%rowtype;
begin
  -- Forget connection codes once they are no longer needed for the spam limit,
  -- and delete feedback after 2 years (as the Privacy Policy says).
  update public.site_feedback set ip_hash = null where ip_hash is not null and created_at < now() - interval '30 days';
  delete from public.site_feedback where created_at < now() - interval '2 years';

  if p_ip_hash is not null and (
    select count(*) from public.site_feedback where ip_hash = p_ip_hash and created_at > now() - interval '1 hour'
  ) >= 5 then
    raise exception 'Thank you, we have your feedback. You have sent a few already: please wait an hour before sending more.' using errcode = 'P0001';
  end if;

  if (select count(*) from public.site_feedback where created_at > now() - interval '1 hour') >= 60 then
    raise exception 'We are getting a lot of feedback right now. Please try again in an hour.' using errcode = 'P0001';
  end if;

  insert into public.site_feedback (user_id, kind, message, page, ip_hash)
  values (
    p_user,
    p_kind,
    trim(coalesce(p_message, '')),
    left(trim(coalesce(p_page, '')), 80),
    p_ip_hash
  )
  returning * into v_row;

  return public.feedback_for_server(v_row);
end;
$$;
revoke all on function public.feedback_submit(text, text, text, uuid, text) from public, anon, authenticated;
grant execute on function public.feedback_submit(text, text, text, uuid, text) to service_role;


-- Admin Control → Website feedback: seen or dealt with, and the team's notes.
create or replace function public.feedback_update(p_feedback uuid, p_status text, p_note text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only the JobDrop team can change feedback.' using errcode = 'P0001';
  end if;
  update public.site_feedback
     set status = p_status, staff_note = left(coalesce(p_note, ''), 1000), updated_at = now()
   where id = p_feedback;
  if not found then
    raise exception 'That feedback has been removed.' using errcode = 'P0001';
  end if;
end;
$$;
revoke all on function public.feedback_update(uuid, text, text) from public, anon;
grant execute on function public.feedback_update(uuid, text, text) to authenticated;


-- The server: feedback the team has not been emailed about yet (from the last day), and recording that it was.
create or replace function public.feedback_to_email()
returns setof jsonb
language sql security definer set search_path = ''
as $$
  select public.feedback_for_server(f)
    from public.site_feedback f
   where f.emailed_at is null and f.created_at > now() - interval '1 day'
   order by f.created_at
   limit 10;
$$;
revoke all on function public.feedback_to_email() from public, anon, authenticated;
grant execute on function public.feedback_to_email() to service_role;

create or replace function public.feedback_emailed(p_feedback uuid)
returns void
language sql security definer set search_path = ''
as $$
  update public.site_feedback set emailed_at = now() where id = p_feedback and emailed_at is null;
$$;
revoke all on function public.feedback_emailed(uuid) from public, anon, authenticated;
grant execute on function public.feedback_emailed(uuid) to service_role;
