-- =====================================================================
-- JobDrop communication: picking up quick jobs, offers, Chat and Community
--
-- Run AFTER schema.sql, 002_front_page.sql and 003_staff.sql, once, in your
-- Supabase project:
--   Dashboard → SQL Editor → New query → paste this whole file → Run
-- It is safe to run again.
--
-- How a quick job is agreed:
--   1. The customer posts a quick job, with a price or "open to offers".
--   2. Workers click "Pick up job", at the customer's price or with their own
--      offer. Each one gets a private chat with the customer.
--   3. Offers go back and forth in the chat until one side accepts.
--   4. When an offer is accepted, that Worker has the job: it shows as Matched,
--      and the other Workers' chats are closed with a note that it was taken.
-- Phone numbers are never shared through the chat.
-- =====================================================================


-- ---------------------------------------------------------------------
-- Quick jobs: the customer's price (empty = open to offers) and who got the job
-- ---------------------------------------------------------------------
alter table public.service_requests add column if not exists price numeric(10, 2);
alter table public.service_requests add column if not exists accepted_worker_id uuid references public.profiles (id) on delete set null;
alter table public.service_requests add column if not exists accepted_price numeric(10, 2);

alter table public.service_requests drop constraint if exists service_requests_price_check;
alter table public.service_requests add constraint service_requests_price_check check (price is null or (price > 0 and price <= 100000));

-- The poster, their name, the status and who got the job always come from the database.
create or replace function public.service_requests_before_insert()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  new.poster_id := auth.uid();
  new.poster_name := (select p.full_name from public.profiles p where p.id = auth.uid());
  new.status := 'new';
  new.created_at := now();
  new.accepted_worker_id := null;
  new.accepted_price := null;
  return new;
end;
$$;

-- The status now follows the chats (picked up → Workers interested, offer
-- accepted → Matched), so nobody changes it by hand any more.
revoke update on public.service_requests from authenticated;
drop policy if exists "Poster or admin can change status" on public.service_requests;


-- ---------------------------------------------------------------------
-- Small helpers
-- ---------------------------------------------------------------------
-- 50 → "£50", 49.5 → "£49.50"
create or replace function public.format_price(p_amount numeric)
returns text
language sql immutable set search_path = ''
as $$
  select '£' || case
    when p_amount = trunc(p_amount) then to_char(p_amount, 'FM999G999G990')
    else to_char(p_amount, 'FM999G999G990D00')
  end;
$$;

create or replace function public.check_price(p_amount numeric)
returns void
language plpgsql immutable set search_path = ''
as $$
begin
  if p_amount is null or p_amount <= 0 then
    raise exception 'Enter a price above £0.';
  end if;
  if p_amount > 100000 then
    raise exception 'Enter a price of up to £100,000.';
  end if;
end;
$$;


-- ---------------------------------------------------------------------
-- Chats: one per Worker per quick job, between that Worker and the customer
-- ---------------------------------------------------------------------
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  request_id uuid references public.service_requests (id) on delete set null,
  -- e.g. "Cleaner · Bristol, BS7"; kept if the job is removed later.
  job_title text not null,
  customer_id uuid not null references public.profiles (id) on delete cascade,
  worker_id uuid not null references public.profiles (id) on delete cascade,
  customer_name text not null,
  worker_name text not null,
  -- open: being discussed; accepted: this Worker got the job;
  -- declined: the customer said no; withdrawn: the Worker pulled out;
  -- closed: the job went to someone else or was removed.
  status text not null default 'open' check (status in ('open', 'accepted', 'declined', 'withdrawn', 'closed')),
  -- The latest offer: how much, who made it, and whether it was answered.
  offer_amount numeric(10, 2),
  offer_by uuid,
  offer_state text check (offer_state in ('pending', 'accepted', 'declined')),
  last_message_at timestamptz not null default now(),
  last_sender_id uuid,
  last_preview text not null default '',
  customer_read_at timestamptz,
  worker_read_at timestamptz,
  created_at timestamptz not null default now(),
  unique (request_id, worker_id)
);

create index if not exists conversations_customer_idx on public.conversations (customer_id, last_message_at desc);
create index if not exists conversations_worker_idx on public.conversations (worker_id, last_message_at desc);

alter table public.conversations enable row level security;
revoke all on public.conversations from anon, authenticated;
grant select on public.conversations to authenticated;

drop policy if exists "Only the two people in a chat can see it" on public.conversations;
create policy "Only the two people in a chat can see it" on public.conversations
  for select to authenticated
  using ((select auth.uid()) in (customer_id, worker_id));


create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid references public.profiles (id) on delete set null,
  -- text: a message; offer: a price offer (amount); event: something that
  -- happened, e.g. "picked_up", "offer_accepted" (shown as a short note).
  kind text not null check (kind in ('text', 'offer', 'event')),
  body text not null default '' check (char_length(body) <= 2000),
  amount numeric(10, 2),
  created_at timestamptz not null default now()
);

create index if not exists messages_conversation_idx on public.messages (conversation_id, created_at);

alter table public.messages enable row level security;
revoke all on public.messages from anon, authenticated;
grant select on public.messages to authenticated;

drop policy if exists "Only the two people in a chat can read it" on public.messages;
create policy "Only the two people in a chat can read it" on public.messages
  for select to authenticated
  using (exists (
    select 1 from public.conversations c
    where c.id = conversation_id and (select auth.uid()) in (c.customer_id, c.worker_id)
  ));

-- Messages are only ever added through the functions below.

-- Adds a message and updates the chat's summary. Internal.
create or replace function public.chat_post(p_conversation uuid, p_sender uuid, p_kind text, p_body text, p_amount numeric, p_preview text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  -- clock_timestamp(), not now(): several messages written together keep their order.
  v_now timestamptz := clock_timestamp();
begin
  insert into public.messages (conversation_id, sender_id, kind, body, amount, created_at)
  values (p_conversation, p_sender, p_kind, coalesce(p_body, ''), p_amount, v_now);

  update public.conversations c
     set last_message_at = v_now,
         last_sender_id = p_sender,
         last_preview = left(coalesce(p_preview, ''), 140),
         customer_read_at = case when p_sender = c.customer_id then v_now else c.customer_read_at end,
         worker_read_at = case when p_sender = c.worker_id then v_now else c.worker_read_at end
   where c.id = p_conversation;
end;
$$;

revoke all on function public.chat_post(uuid, uuid, text, text, numeric, text) from public, anon, authenticated;


-- LocalBridge Dashboard → "Pick up job". Returns the chat's id.
create or replace function public.pick_up_job(p_request uuid, p_amount numeric default null, p_note text default null)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_me public.profiles%rowtype;
  v_request public.service_requests%rowtype;
  v_conv public.conversations%rowtype;
  v_amount numeric(10, 2) := round(p_amount, 2);
  v_note text := left(trim(coalesce(p_note, '')), 2000);
begin
  select * into v_me from public.profiles p where p.id = v_uid;
  if not found or v_me.role <> 'worker' then
    raise exception 'Only Worker accounts can pick up quick jobs.' using errcode = '42501';
  end if;

  select * into v_request from public.service_requests r where r.id = p_request for update;
  if not found then
    raise exception 'This job is no longer on the board.';
  end if;
  if v_request.poster_id = v_uid then
    raise exception 'You cannot pick up your own job.';
  end if;
  if v_request.status = 'matched' then
    raise exception 'This job has already been given to someone.';
  end if;
  if v_amount is not null then
    perform public.check_price(v_amount);
  end if;

  select * into v_conv from public.conversations c where c.request_id = p_request and c.worker_id = v_uid for update;
  if found and v_conv.status in ('open', 'accepted') then
    return v_conv.id; -- Already picked up: just open the chat.
  end if;

  if found then
    update public.conversations
       set status = 'open', offer_amount = null, offer_by = null, offer_state = null
     where id = v_conv.id;
  else
    insert into public.conversations (request_id, job_title, customer_id, worker_id, customer_name, worker_name)
    values (p_request, v_request.trade || ' · ' || v_request.location, v_request.poster_id, v_uid, v_request.poster_name, v_me.full_name)
    returning * into v_conv;
  end if;

  perform public.chat_post(v_conv.id, v_uid, 'event', 'picked_up', null, 'Picked up the job');
  if v_note <> '' then
    perform public.chat_post(v_conv.id, v_uid, 'text', v_note, null, v_note);
  end if;

  -- No price of their own: the Worker takes the job at the customer's price, if there is one.
  v_amount := coalesce(v_amount, v_request.price);
  if v_amount is not null then
    perform public.chat_post(v_conv.id, v_uid, 'offer', '', v_amount, 'Offer: ' || public.format_price(v_amount));
    update public.conversations set offer_amount = v_amount, offer_by = v_uid, offer_state = 'pending' where id = v_conv.id;
  end if;

  if v_request.status = 'new' then
    update public.service_requests set status = 'contacting' where id = p_request;
  end if;

  return v_conv.id;
end;
$$;

revoke all on function public.pick_up_job(uuid, numeric, text) from public, anon;
grant execute on function public.pick_up_job(uuid, numeric, text) to authenticated;


-- Chat → "Send offer": a new price from either side.
create or replace function public.make_offer(p_conversation uuid, p_amount numeric)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_conv public.conversations%rowtype;
  v_amount numeric(10, 2) := round(p_amount, 2);
begin
  select * into v_conv from public.conversations c where c.id = p_conversation for update;
  if not found or not coalesce(v_uid in (v_conv.customer_id, v_conv.worker_id), false) then
    raise exception 'This chat was not found.';
  end if;
  if v_conv.status <> 'open' then
    raise exception 'Offers can only be made while the job is still being discussed.';
  end if;
  perform public.check_price(v_amount);

  perform public.chat_post(v_conv.id, v_uid, 'offer', '', v_amount, 'Offer: ' || public.format_price(v_amount));
  update public.conversations set offer_amount = v_amount, offer_by = v_uid, offer_state = 'pending' where id = v_conv.id;
end;
$$;

revoke all on function public.make_offer(uuid, numeric) from public, anon;
grant execute on function public.make_offer(uuid, numeric) to authenticated;


-- Chat → "Accept" or "Decline" the other person's latest offer.
-- Accepting gives this Worker the job and closes the other Workers' chats.
create or replace function public.answer_offer(p_conversation uuid, p_accept boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_conv public.conversations%rowtype;
  v_request public.service_requests%rowtype;
  v_other uuid;
begin
  select * into v_conv from public.conversations c where c.id = p_conversation for update;
  if not found or not coalesce(v_uid in (v_conv.customer_id, v_conv.worker_id), false) then
    raise exception 'This chat was not found.';
  end if;
  if v_conv.status <> 'open' or v_conv.offer_state is distinct from 'pending' then
    raise exception 'There is no offer waiting for an answer.';
  end if;
  if v_conv.offer_by = v_uid then
    raise exception 'Wait for the other person to answer your offer.';
  end if;

  if not coalesce(p_accept, false) then
    update public.conversations set offer_state = 'declined' where id = v_conv.id;
    perform public.chat_post(v_conv.id, v_uid, 'event', 'offer_declined', v_conv.offer_amount,
      'Offer of ' || public.format_price(v_conv.offer_amount) || ' declined');
    return;
  end if;

  select * into v_request from public.service_requests r where r.id = v_conv.request_id for update;
  if not found then
    raise exception 'This job is no longer on the board.';
  end if;
  if v_request.status = 'matched' then
    raise exception 'This job has already been given to someone.';
  end if;

  update public.conversations set status = 'accepted', offer_state = 'accepted' where id = v_conv.id;
  update public.service_requests
     set status = 'matched', accepted_worker_id = v_conv.worker_id, accepted_price = v_conv.offer_amount
   where id = v_request.id;
  perform public.chat_post(v_conv.id, v_uid, 'event', 'offer_accepted', v_conv.offer_amount,
    'Agreed at ' || public.format_price(v_conv.offer_amount));

  -- Everyone else who picked up this job is told it has gone.
  for v_other in
    select c.id from public.conversations c
    where c.request_id = v_request.id and c.id <> v_conv.id and c.status = 'open'
    for update
  loop
    update public.conversations set status = 'closed' where id = v_other;
    perform public.chat_post(v_other, v_request.poster_id, 'event', 'job_taken', null, 'The job went to another Worker');
  end loop;
end;
$$;

revoke all on function public.answer_offer(uuid, boolean) from public, anon;
grant execute on function public.answer_offer(uuid, boolean) to authenticated;


-- Chat → the Worker withdraws, or the customer decides not to go ahead with this Worker.
create or replace function public.leave_job_chat(p_conversation uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_conv public.conversations%rowtype;
begin
  select * into v_conv from public.conversations c where c.id = p_conversation for update;
  if not found or not coalesce(v_uid in (v_conv.customer_id, v_conv.worker_id), false) then
    raise exception 'This chat was not found.';
  end if;
  if v_conv.status <> 'open' then
    raise exception 'This chat is already closed.';
  end if;

  if v_uid = v_conv.worker_id then
    update public.conversations set status = 'withdrawn' where id = v_conv.id;
    perform public.chat_post(v_conv.id, v_uid, 'event', 'withdrew', null, 'Withdrew from the job');
  else
    update public.conversations set status = 'declined' where id = v_conv.id;
    perform public.chat_post(v_conv.id, v_uid, 'event', 'turned_down', null, 'Chose not to go ahead');
  end if;

  -- Nobody left in the running: the job shows as New again.
  update public.service_requests r set status = 'new'
   where r.id = v_conv.request_id
     and r.status = 'contacting'
     and not exists (select 1 from public.conversations c where c.request_id = r.id and c.status = 'open');
end;
$$;

revoke all on function public.leave_job_chat(uuid) from public, anon;
grant execute on function public.leave_job_chat(uuid) to authenticated;


-- Chat → "Send".
create or replace function public.send_message(p_conversation uuid, p_body text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_conv public.conversations%rowtype;
  v_body text := trim(coalesce(p_body, ''));
begin
  if v_body = '' then
    raise exception 'Write a message first.';
  end if;
  if char_length(v_body) > 2000 then
    raise exception 'Messages can be up to 2,000 characters.';
  end if;

  select * into v_conv from public.conversations c where c.id = p_conversation;
  if not found or not coalesce(v_uid in (v_conv.customer_id, v_conv.worker_id), false) then
    raise exception 'This chat was not found.';
  end if;
  if v_conv.status not in ('open', 'accepted') then
    raise exception 'This chat is closed.';
  end if;

  perform public.chat_post(v_conv.id, v_uid, 'text', v_body, null, v_body);
end;
$$;

revoke all on function public.send_message(uuid, text) from public, anon;
grant execute on function public.send_message(uuid, text) to authenticated;


-- Opening a chat marks it as read for you.
create or replace function public.mark_chat_read(p_conversation uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  update public.conversations c
     set customer_read_at = case when c.customer_id = v_uid then clock_timestamp() else c.customer_read_at end,
         worker_read_at = case when c.worker_id = v_uid then clock_timestamp() else c.worker_read_at end
   where c.id = p_conversation and v_uid in (c.customer_id, c.worker_id);
end;
$$;

revoke all on function public.mark_chat_read(uuid) from public, anon;
grant execute on function public.mark_chat_read(uuid) to authenticated;


-- Removing a quick job closes its open chats, with a note to each Worker.
create or replace function public.service_requests_before_delete()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_conv uuid;
begin
  -- The whole account is being deleted: its chats go with it, so there is nobody to tell.
  if not exists (select 1 from public.profiles p where p.id = old.poster_id) then
    return old;
  end if;
  for v_conv in select c.id from public.conversations c where c.request_id = old.id and c.status = 'open' loop
    update public.conversations set status = 'closed' where id = v_conv;
    perform public.chat_post(v_conv, old.poster_id, 'event', 'job_removed', null, 'The job was removed');
  end loop;
  return old;
end;
$$;

drop trigger if exists service_requests_before_delete on public.service_requests;
create trigger service_requests_before_delete
  before delete on public.service_requests
  for each row execute function public.service_requests_before_delete();


-- New messages arrive straight away (Supabase Realtime).
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'conversations') then
      alter publication supabase_realtime add table public.conversations;
    end if;
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages') then
      alter publication supabase_realtime add table public.messages;
    end if;
  end if;
end;
$$;


-- ---------------------------------------------------------------------
-- Community: photos, memes and talk between members (logged-in only)
-- Posts appear straight away; authors and admins can remove them.
-- ---------------------------------------------------------------------
create table if not exists public.community_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  author_name text not null default '',
  author_role text not null default '',
  body text not null default '' check (char_length(body) <= 1000),
  -- A picture in the "community" storage bucket, in the author's own folder.
  image_path text,
  created_at timestamptz not null default now(),
  constraint community_posts_has_content check (char_length(trim(body)) > 0 or image_path is not null)
);

create index if not exists community_posts_created_idx on public.community_posts (created_at desc);

create table if not exists public.community_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts (id) on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  author_name text not null default '',
  author_role text not null default '',
  body text not null check (char_length(trim(body)) between 1 and 500),
  created_at timestamptz not null default now()
);

create index if not exists community_comments_post_idx on public.community_comments (post_id, created_at);

create table if not exists public.community_likes (
  post_id uuid not null references public.community_posts (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

-- The author and their name always come from the logged-in account.
create or replace function public.community_post_before_insert()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  new.author_id := auth.uid();
  select p.full_name, p.role into new.author_name, new.author_role from public.profiles p where p.id = auth.uid();
  new.author_name := coalesce(new.author_name, 'Member');
  new.author_role := coalesce(new.author_role, '');
  new.created_at := now();
  if new.image_path is not null and split_part(new.image_path, '/', 1) <> auth.uid()::text then
    raise exception 'Please add the picture again.';
  end if;
  return new;
end;
$$;

drop trigger if exists community_post_before_insert on public.community_posts;
create trigger community_post_before_insert
  before insert on public.community_posts
  for each row execute function public.community_post_before_insert();

create or replace function public.community_comment_before_insert()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  new.author_id := auth.uid();
  select p.full_name, p.role into new.author_name, new.author_role from public.profiles p where p.id = auth.uid();
  new.author_name := coalesce(new.author_name, 'Member');
  new.author_role := coalesce(new.author_role, '');
  new.created_at := now();
  return new;
end;
$$;

drop trigger if exists community_comment_before_insert on public.community_comments;
create trigger community_comment_before_insert
  before insert on public.community_comments
  for each row execute function public.community_comment_before_insert();

alter table public.community_posts enable row level security;
alter table public.community_comments enable row level security;
alter table public.community_likes enable row level security;

revoke all on public.community_posts from anon, authenticated;
revoke all on public.community_comments from anon, authenticated;
revoke all on public.community_likes from anon, authenticated;

grant select, delete on public.community_posts to authenticated;
grant insert (body, image_path) on public.community_posts to authenticated;
grant select, delete on public.community_comments to authenticated;
grant insert (post_id, body) on public.community_comments to authenticated;
grant select, delete on public.community_likes to authenticated;
grant insert (post_id) on public.community_likes to authenticated;

drop policy if exists "Members can see community posts" on public.community_posts;
create policy "Members can see community posts" on public.community_posts
  for select to authenticated using (true);

drop policy if exists "Members can post in the community" on public.community_posts;
create policy "Members can post in the community" on public.community_posts
  for insert to authenticated with check (author_id = (select auth.uid()));

drop policy if exists "Author or admin can remove community posts" on public.community_posts;
create policy "Author or admin can remove community posts" on public.community_posts
  for delete to authenticated using (author_id = (select auth.uid()) or public.is_admin());

drop policy if exists "Members can see comments" on public.community_comments;
create policy "Members can see comments" on public.community_comments
  for select to authenticated using (true);

drop policy if exists "Members can comment" on public.community_comments;
create policy "Members can comment" on public.community_comments
  for insert to authenticated with check (author_id = (select auth.uid()));

drop policy if exists "Author or admin can remove comments" on public.community_comments;
create policy "Author or admin can remove comments" on public.community_comments
  for delete to authenticated using (author_id = (select auth.uid()) or public.is_admin());

drop policy if exists "Members can see likes" on public.community_likes;
create policy "Members can see likes" on public.community_likes
  for select to authenticated using (true);

drop policy if exists "Members can like" on public.community_likes;
create policy "Members can like" on public.community_likes
  for insert to authenticated with check (user_id = (select auth.uid()));

drop policy if exists "Members can unlike" on public.community_likes;
create policy "Members can unlike" on public.community_likes
  for delete to authenticated using (user_id = (select auth.uid()));


-- Pictures: a private bucket (members only), up to 5 MB, images only.
-- Each member uploads into a folder named after their account id.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('community', 'community', false, 5242880, array['image/jpeg', 'image/png', 'image/gif', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Members can view community pictures" on storage.objects;
create policy "Members can view community pictures" on storage.objects
  for select to authenticated
  using (bucket_id = 'community');

drop policy if exists "Members can upload their own community pictures" on storage.objects;
create policy "Members can upload their own community pictures" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'community' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Owner or admin can remove community pictures" on storage.objects;
create policy "Owner or admin can remove community pictures" on storage.objects
  for delete to authenticated
  using (bucket_id = 'community' and ((storage.foldername(name))[1] = (select auth.uid())::text or public.is_admin()));
