-- =====================================================================
-- JobDrop: JobDrop Build requests (websites and business tools)
--
-- Run this once in the Supabase SQL Editor. It is safe to run again.
--
-- What it adds:
--   * build_requests: messages sent from the JobDrop Build page by anyone
--     (no account needed) saying what they would like built. The server
--     (worker/index.ts, POST /api/build-request) checks each one, saves it
--     here through build_request_submit and emails it to the JobDrop team.
--   * Only the JobDrop team can read, update and remove them, in
--     Admin Control → JobDrop Build → Requests.
--   * Spam limits: at most 3 requests an hour from one internet connection,
--     3 a day from one email address, and 30 an hour in total. The
--     connection is kept only as a scrambled code, forgotten after 30 days.
-- =====================================================================

create table if not exists public.build_requests (
  id uuid primary key default gen_random_uuid(),
  -- Set when the sender was logged in; kept if their account is deleted, without the link.
  user_id uuid references public.profiles (id) on delete set null,
  name text not null check (char_length(name) between 1 and 80),
  business text not null default '' check (char_length(business) <= 120),
  email text not null check (char_length(email) between 3 and 254 and email like '%_@_%._%'),
  phone text not null default '' check (char_length(phone) <= 40),
  website text not null default '' check (char_length(website) <= 200),
  -- What they would like: any of these.
  needs text[] not null default '{}'
    check (needs <@ array['website', 'hr', 'rota', 'inventory', 'booking', 'shop', 'other'] and cardinality(needs) <= 7),
  message text not null check (char_length(message) between 10 and 4000),
  -- new → contacted (asked for more details) → quoted → in_progress → done; or declined.
  status text not null default 'new' check (status in ('new', 'contacted', 'quoted', 'in_progress', 'done', 'declined')),
  -- The team's own notes; never shown to the sender.
  staff_note text not null default '' check (char_length(staff_note) <= 2000),
  -- A scrambled code for the sender's internet connection, for the spam limit. Cleared after 30 days.
  ip_hash text,
  -- When the team was emailed about it; null until then (the server tries again later).
  emailed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists build_requests_created_at on public.build_requests (created_at desc);
create index if not exists build_requests_ip_hash on public.build_requests (ip_hash, created_at) where ip_hash is not null;

alter table public.build_requests enable row level security;

-- Nobody writes to the table directly: the server adds requests through
-- build_request_submit, and the team changes them through build_request_update.
revoke all on public.build_requests from anon, authenticated;
grant select, delete on public.build_requests to authenticated;

drop policy if exists "JobDrop team can view build requests" on public.build_requests;
create policy "JobDrop team can view build requests" on public.build_requests
  for select to authenticated
  using ((select public.is_admin()));

drop policy if exists "JobDrop team can remove build requests" on public.build_requests;
create policy "JobDrop team can remove build requests" on public.build_requests
  for delete to authenticated
  using ((select public.is_admin()));


-- Saves a request sent from the JobDrop Build page. Only the server calls this.
create or replace function public.build_request_submit(
  p_name text,
  p_business text,
  p_email text,
  p_phone text,
  p_website text,
  p_needs text[],
  p_message text,
  p_user uuid,
  p_ip_hash text
)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_email text := lower(trim(coalesce(p_email, '')));
  v_row public.build_requests%rowtype;
begin
  -- Forget connection codes once they are no longer needed for the spam limit.
  update public.build_requests set ip_hash = null where ip_hash is not null and created_at < now() - interval '30 days';

  if p_ip_hash is not null and (
    select count(*) from public.build_requests where ip_hash = p_ip_hash and created_at > now() - interval '1 hour'
  ) >= 3 then
    raise exception 'You have sent a few messages already. Please wait an hour, or email jobdrop.work@gmail.com.' using errcode = 'P0001';
  end if;

  if (select count(*) from public.build_requests where lower(email) = v_email and created_at > now() - interval '1 day') >= 3 then
    raise exception 'We already have your messages from today and will be in touch. You can also email jobdrop.work@gmail.com.' using errcode = 'P0001';
  end if;

  if (select count(*) from public.build_requests where created_at > now() - interval '1 hour') >= 30 then
    raise exception 'We are getting a lot of messages right now. Please try again in an hour, or email jobdrop.work@gmail.com.' using errcode = 'P0001';
  end if;

  insert into public.build_requests (user_id, name, business, email, phone, website, needs, message, ip_hash)
  values (
    p_user,
    trim(coalesce(p_name, '')),
    trim(coalesce(p_business, '')),
    v_email,
    trim(coalesce(p_phone, '')),
    trim(coalesce(p_website, '')),
    coalesce(p_needs, '{}'),
    trim(coalesce(p_message, '')),
    p_ip_hash
  )
  returning * into v_row;

  return to_jsonb(v_row) - 'ip_hash';
end;
$$;
revoke all on function public.build_request_submit(text, text, text, text, text, text[], text, uuid, text) from public, anon, authenticated;
grant execute on function public.build_request_submit(text, text, text, text, text, text[], text, uuid, text) to service_role;


-- Admin Control → Requests: where a request is up to, and the team's notes.
create or replace function public.build_request_update(p_request uuid, p_status text, p_note text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only the JobDrop team can change build requests.' using errcode = 'P0001';
  end if;
  update public.build_requests
     set status = p_status, staff_note = left(coalesce(p_note, ''), 2000), updated_at = now()
   where id = p_request;
  if not found then
    raise exception 'That request has been removed.' using errcode = 'P0001';
  end if;
end;
$$;
revoke all on function public.build_request_update(uuid, text, text) from public, anon;
grant execute on function public.build_request_update(uuid, text, text) to authenticated;


-- The server: requests the team has not been emailed about yet (from the last day), and recording that it was.
create or replace function public.build_requests_to_email()
returns setof public.build_requests
language sql security definer set search_path = ''
as $$
  select * from public.build_requests
   where emailed_at is null and created_at > now() - interval '1 day'
   order by created_at
   limit 10;
$$;
revoke all on function public.build_requests_to_email() from public, anon, authenticated;
grant execute on function public.build_requests_to_email() to service_role;

create or replace function public.build_request_emailed(p_request uuid)
returns void
language sql security definer set search_path = ''
as $$
  update public.build_requests set emailed_at = now() where id = p_request and emailed_at is null;
$$;
revoke all on function public.build_request_emailed(uuid) from public, anon, authenticated;
grant execute on function public.build_request_emailed(uuid) to service_role;
