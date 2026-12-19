-- =====================================================================
-- JobDrop email notifications
--
-- Run this once in the Supabase SQL Editor, after 009_shop.sql.
-- It is safe to run again.
--
-- What it adds:
--   * Three on/off choices on each account (Settings → Email notifications),
--     all switched on to start with.
--   * email_outbox: the emails waiting to be sent. Only the website's server
--     code (with the secret key) can read or change it. Every 5 minutes the
--     server asks for the emails that are due (email_claim), sends them through
--     Resend, then says which were sent (email_mark_sent) or failed
--     (email_mark_failed, tried again later, up to 5 times).
--   * Chat: a new message or offer queues one email for the other person.
--     More messages in the same chat don't send more emails: the next one only
--     goes after they have opened the chat. Nothing is sent if they read it
--     within 2 minutes. Emails never contain the message itself.
--   * Job applications: one email to the employer, at most one an hour for
--     each advert, saying how many new applications there are.
--   * Reminders: one email about 2 days before a paid quick job, job advert or
--     Marketplace item comes off JobDrop. Paying again in those last days
--     (see worker/index.ts) adds the time on after the current end date.
--   * Records of sent emails are deleted after 90 days.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Each member's choices
-- ---------------------------------------------------------------------
alter table public.profiles add column if not exists email_messages boolean not null default true;
alter table public.profiles add column if not exists email_applications boolean not null default true;
alter table public.profiles add column if not exists email_reminders boolean not null default true;

-- Members can switch their own emails on and off (the "Update own profile" rule
-- already limits them to their own account).
grant update (email_messages, email_applications, email_reminders) on public.profiles to authenticated;


-- ---------------------------------------------------------------------
-- The emails waiting to be sent
-- ---------------------------------------------------------------------
create table if not exists public.email_outbox (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  -- message: about a chat (ref_id = the chat)
  -- application: about a job advert (ref_id = the advert)
  -- reminder: a post is ending (ref_id = the post, ref_key = "quick|advert|listing:<end time>")
  kind text not null check (kind in ('message', 'application', 'reminder')),
  ref_id uuid not null,
  ref_key text not null default '',
  created_at timestamptz not null default now(),
  -- Set while the server is sending it, so two runs never send the same email.
  claimed_at timestamptz,
  attempts integer not null default 0,
  sent_at timestamptz,
  -- Set when it no longer needs sending, e.g. the chat was read or the email is switched off.
  skipped_at timestamptz,
  note text
);

-- Only one email waits for each chat or advert: later messages and applications join it.
create unique index if not exists email_outbox_one_waiting
  on public.email_outbox (user_id, kind, ref_id)
  where sent_at is null and skipped_at is null and kind in ('message', 'application');
-- One reminder for each end date: paying again gives a new end date, and a new reminder.
create unique index if not exists email_outbox_one_reminder
  on public.email_outbox (user_id, ref_id, ref_key)
  where kind = 'reminder';
create index if not exists email_outbox_waiting_idx
  on public.email_outbox (created_at)
  where sent_at is null and skipped_at is null;
create index if not exists email_outbox_sent_idx
  on public.email_outbox (user_id, kind, ref_id, sent_at);

alter table public.email_outbox enable row level security;
revoke all on public.email_outbox from anon, authenticated;
-- No rules on purpose: members can't see it at all. The functions below run as
-- the database owner and are only open to the server's secret key.


-- ---------------------------------------------------------------------
-- New chat message → one email for the other person in the chat
-- ---------------------------------------------------------------------
create or replace function public.messages_queue_email()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_to uuid;
begin
  select case
           when new.sender_id = c.customer_id then c.worker_id
           when new.sender_id = c.worker_id then c.customer_id
         end
    into v_to
    from public.conversations c
   where c.id = new.conversation_id;

  if v_to is not null then
    insert into public.email_outbox (user_id, kind, ref_id)
    values (v_to, 'message', new.conversation_id)
    on conflict do nothing;
  end if;
  return new;
exception when others then
  -- An email problem must never stop the message itself from being sent.
  return new;
end;
$$;
revoke all on function public.messages_queue_email() from public, anon, authenticated;

drop trigger if exists messages_queue_email on public.messages;
create trigger messages_queue_email
  after insert on public.messages
  for each row execute function public.messages_queue_email();


-- ---------------------------------------------------------------------
-- New job application → one email for the employer
-- ---------------------------------------------------------------------
create or replace function public.job_applications_queue_email()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.email_outbox (user_id, kind, ref_id)
  select a.poster_id, 'application', a.id
    from public.job_adverts a
   where a.id = new.advert_id
     and a.poster_id <> new.applicant_id
  on conflict do nothing;
  return new;
exception when others then
  -- An email problem must never stop the application itself.
  return new;
end;
$$;
revoke all on function public.job_applications_queue_email() from public, anon, authenticated;

drop trigger if exists job_applications_queue_email on public.job_applications;
create trigger job_applications_queue_email
  after insert on public.job_applications
  for each row execute function public.job_applications_queue_email();


-- ---------------------------------------------------------------------
-- Posts ending in the next 2 days → one reminder each
-- ---------------------------------------------------------------------
create or replace function public.email_queue_reminders()
returns void
language sql security definer set search_path = ''
as $$
  insert into public.email_outbox (user_id, kind, ref_id, ref_key)
  select r.poster_id, 'reminder', r.id, 'quick:' || floor(extract(epoch from r.expires_at))::bigint
    from public.service_requests r
   where r.payment_status = 'paid'
     and r.status <> 'matched'
     and r.expires_at > now() + interval '1 hour'
     and r.expires_at <= now() + interval '2 days'
  union all
  select a.poster_id, 'reminder', a.id, 'advert:' || floor(extract(epoch from a.expires_at))::bigint
    from public.job_adverts a
   where a.payment_status = 'paid'
     and a.expires_at > now() + interval '1 hour'
     and a.expires_at <= now() + interval '2 days'
  union all
  select l.seller_id, 'reminder', l.id, 'listing:' || floor(extract(epoch from l.expires_at))::bigint
    from public.marketplace_listings l
   where l.payment_status = 'paid'
     and l.status = 'available'
     and l.expires_at > now() + interval '1 hour'
     and l.expires_at <= now() + interval '2 days'
  on conflict do nothing;
$$;
revoke all on function public.email_queue_reminders() from public, anon, authenticated;


-- ---------------------------------------------------------------------
-- For the server: the emails due now, with what to write in them
-- ---------------------------------------------------------------------
-- Returns a list of { id, kind, email, name, data }. Emails that no longer need
-- sending are marked as skipped here and left out.
create or replace function public.email_claim(p_limit integer default 25)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  r public.email_outbox%rowtype;
  v_out jsonb := '[]'::jsonb;
  v_count integer := 0;
  v_email text;
  v_name text;
  v_wants boolean;
  v_skip text;
  v_data jsonb;
  v_conv public.conversations%rowtype;
  v_read timestamptz;
  v_unread integer;
  v_offer boolean;
  v_title text;
  v_owner uuid;
  v_since timestamptz;
  v_post_kind text;
  v_expires timestamptz;
  v_ok boolean;
begin
  delete from public.email_outbox o where coalesce(o.sent_at, o.skipped_at) < now() - interval '90 days';
  perform public.email_queue_reminders();

  for r in
    select * from public.email_outbox o
     where o.sent_at is null
       and o.skipped_at is null
       and (o.claimed_at is null or o.claimed_at < now() - interval '15 minutes')
       -- A short wait, so someone who is chatting right now doesn't get an email.
       and o.created_at <= now() - interval '2 minutes'
     order by o.created_at
     limit 200
     for update skip locked
  loop
    exit when v_count >= greatest(1, least(coalesce(p_limit, 25), 50));
    v_skip := null;
    v_data := null;

    select u.email, p.full_name,
           case r.kind when 'message' then p.email_messages when 'application' then p.email_applications else p.email_reminders end
      into v_email, v_name, v_wants
      from public.profiles p
      join auth.users u on u.id = p.id
     where p.id = r.user_id;

    if coalesce(v_email, '') = '' then
      v_skip := 'No email address.';
    elsif not coalesce(v_wants, true) then
      v_skip := 'Switched off in Settings.';
    elsif r.attempts >= 5 then
      v_skip := 'Gave up after 5 tries.';

    elsif r.kind = 'message' then
      select * into v_conv from public.conversations c where c.id = r.ref_id;
      if not found or r.user_id not in (v_conv.customer_id, v_conv.worker_id) then
        v_skip := 'The chat was removed.';
      else
        v_read := case when r.user_id = v_conv.customer_id then v_conv.customer_read_at else v_conv.worker_read_at end;
        select count(*), coalesce(bool_or(m.kind = 'offer'), false)
          into v_unread, v_offer
          from public.messages m
         where m.conversation_id = v_conv.id
           and m.sender_id is distinct from r.user_id
           and m.created_at > coalesce(v_read, '-infinity'::timestamptz);
        if v_unread = 0 then
          v_skip := 'Already read.';
        elsif exists (
          select 1 from public.email_outbox s
           where s.user_id = r.user_id and s.kind = 'message' and s.ref_id = r.ref_id
             and s.sent_at > coalesce(v_read, '-infinity'::timestamptz)
        ) then
          v_skip := 'Already emailed about this chat since it was last opened.';
        else
          v_data := jsonb_build_object(
            'chat', v_conv.id,
            'topic', v_conv.topic,
            'title', v_conv.job_title,
            'from', case when r.user_id = v_conv.customer_id then v_conv.worker_name else v_conv.customer_name end,
            'count', v_unread,
            'offer', v_offer
          );
        end if;
      end if;

    elsif r.kind = 'application' then
      -- At most one email an hour for each advert: wait, don't skip.
      continue when exists (
        select 1 from public.email_outbox s
         where s.user_id = r.user_id and s.kind = 'application' and s.ref_id = r.ref_id
           and s.sent_at > now() - interval '1 hour'
      );
      select a.title, a.poster_id into v_title, v_owner from public.job_adverts a where a.id = r.ref_id;
      if not found or v_owner <> r.user_id then
        v_skip := 'The advert was removed.';
      else
        select max(s.sent_at) into v_since
          from public.email_outbox s
         where s.user_id = r.user_id and s.kind = 'application' and s.ref_id = r.ref_id;
        select count(*) into v_unread
          from public.job_applications j
         where j.advert_id = r.ref_id
           and j.created_at > coalesce(v_since, '-infinity'::timestamptz);
        if v_unread = 0 then
          v_skip := 'The applications were removed.';
        else
          v_data := jsonb_build_object('advert', r.ref_id, 'title', v_title, 'count', v_unread);
        end if;
      end if;

    else -- reminder
      v_post_kind := split_part(r.ref_key, ':', 1);
      -- Cleared first: a post that is gone leaves them empty.
      v_title := null;
      v_owner := null;
      v_expires := null;
      v_ok := false;
      if v_post_kind = 'quick' then
        select x.trade || ' · ' || x.location, x.poster_id, x.expires_at,
               x.payment_status = 'paid' and x.status <> 'matched'
          into v_title, v_owner, v_expires, v_ok
          from public.service_requests x where x.id = r.ref_id;
      elsif v_post_kind = 'advert' then
        select x.title, x.poster_id, x.expires_at, x.payment_status = 'paid'
          into v_title, v_owner, v_expires, v_ok
          from public.job_adverts x where x.id = r.ref_id;
      elsif v_post_kind = 'listing' then
        select x.title, x.seller_id, x.expires_at, x.payment_status = 'paid' and x.status = 'available'
          into v_title, v_owner, v_expires, v_ok
          from public.marketplace_listings x where x.id = r.ref_id;
      end if;

      if v_owner is null or v_owner <> r.user_id then
        v_skip := 'The post was removed.';
      elsif not coalesce(v_ok, false) then
        v_skip := 'The post no longer needs a reminder (taken, sold or unpaid).';
      elsif v_expires is null
         or floor(extract(epoch from v_expires))::bigint::text <> split_part(r.ref_key, ':', 2) then
        v_skip := 'The post was paid for again.';
      elsif v_expires <= now() + interval '15 minutes' then
        v_skip := 'Too late: the post has (almost) ended.';
      else
        v_data := jsonb_build_object('post', r.ref_id, 'post_kind', v_post_kind, 'title', v_title, 'expires_at', v_expires);
      end if;
    end if;

    if v_skip is not null then
      update public.email_outbox set skipped_at = now(), note = v_skip where id = r.id;
    else
      update public.email_outbox set claimed_at = now(), attempts = attempts + 1 where id = r.id;
      v_out := v_out || jsonb_build_array(jsonb_build_object(
        'id', r.id, 'kind', r.kind, 'email', v_email, 'name', v_name, 'data', v_data
      ));
      v_count := v_count + 1;
    end if;
  end loop;

  return v_out;
end;
$$;
revoke all on function public.email_claim(integer) from public, anon, authenticated;
grant execute on function public.email_claim(integer) to service_role;


-- The server sent these.
create or replace function public.email_mark_sent(p_ids uuid[])
returns void
language sql security definer set search_path = ''
as $$
  update public.email_outbox
     set sent_at = now(), claimed_at = null, note = null
   where id = any (p_ids) and sent_at is null;
$$;
revoke all on function public.email_mark_sent(uuid[]) from public, anon, authenticated;
grant execute on function public.email_mark_sent(uuid[]) to service_role;


-- The server couldn't send these: they are tried again on a later run.
create or replace function public.email_mark_failed(p_ids uuid[], p_note text default null)
returns void
language sql security definer set search_path = ''
as $$
  update public.email_outbox
     set claimed_at = null, note = left(coalesce(p_note, ''), 300)
   where id = any (p_ids) and sent_at is null;
$$;
revoke all on function public.email_mark_failed(uuid[], text) from public, anon, authenticated;
grant execute on function public.email_mark_failed(uuid[], text) to service_role;
