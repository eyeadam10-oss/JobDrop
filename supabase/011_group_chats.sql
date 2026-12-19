-- =====================================================================
-- JobDrop group chats (Communication → Community → Group chats)
--
-- Run this once in the Supabase SQL Editor, after 010_notifications.sql.
-- It is safe to run again.
--
-- What it adds:
--   * chat_groups: JobDrop rooms (made by the JobDrop team) and open groups
--     that members start (up to 3 each). Every logged-in member can see every
--     group and read its messages.
--   * chat_group_members: who has joined which group, and when they last read
--     it, for the unread counts. Only members of a group can write in it.
--   * chat_group_messages: text (up to 1000 characters) and/or a photo in the
--     existing "community" picture bucket, in the sender's own folder.
--   * Removing: senders remove their own messages; the person who started a
--     group can remove messages in it, change it, delete it and remove (ban)
--     people from it; the JobDrop team can do all of that in any group.
--   * No emails for group chats: only unread counts on the website.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------
create table if not exists public.chat_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 3 and 60),
  description text not null default '' check (char_length(description) <= 300),
  -- official: a JobDrop room, run by the JobDrop team; member: started by a member.
  kind text not null default 'member' check (kind in ('official', 'member')),
  -- Kept (as empty) if the person who started it deletes their account.
  created_by uuid references public.profiles (id) on delete set null,
  created_by_name text not null default '',
  member_count integer not null default 0,
  last_message_at timestamptz,
  last_preview text not null default '',
  created_at timestamptz not null default now()
);
-- No two groups with the same name (ignoring capitals and spaces at the ends).
create unique index if not exists chat_groups_name_key on public.chat_groups (lower(trim(name)));

create table if not exists public.chat_group_members (
  group_id uuid not null references public.chat_groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  last_read_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index if not exists chat_group_members_user_idx on public.chat_group_members (user_id);

-- People removed from a group can't join it again.
create table if not exists public.chat_group_bans (
  group_id uuid not null references public.chat_groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  banned_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create table if not exists public.chat_group_messages (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.chat_groups (id) on delete cascade,
  sender_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  sender_name text not null default '',
  sender_role text not null default '',
  body text not null default '' check (char_length(body) <= 1000),
  -- A photo in the "community" storage bucket, in the sender's own folder.
  image_path text,
  created_at timestamptz not null default now(),
  constraint chat_group_messages_has_content check (char_length(trim(body)) > 0 or image_path is not null)
);
create index if not exists chat_group_messages_group_idx on public.chat_group_messages (group_id, created_at desc);
create index if not exists chat_group_messages_sender_idx on public.chat_group_messages (sender_id, created_at desc);


-- ---------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------
-- True for the JobDrop team, and for the person who started a member group.
create or replace function public.can_manage_chat_group(p_group uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.is_admin()
      or exists (
        select 1 from public.chat_groups g
         where g.id = p_group and g.kind = 'member' and g.created_by = auth.uid()
      );
$$;
revoke all on function public.can_manage_chat_group(uuid) from public, anon;
grant execute on function public.can_manage_chat_group(uuid) to authenticated;


-- ---------------------------------------------------------------------
-- Messages: who sent it always comes from the logged-in account
-- ---------------------------------------------------------------------
create or replace function public.chat_group_message_before_insert()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if not exists (select 1 from public.chat_group_members m where m.group_id = new.group_id and m.user_id = v_uid) then
    raise exception 'Join this group to send messages.';
  end if;
  -- A simple guard against flooding a group.
  if (select count(*) from public.chat_group_messages x
       where x.sender_id = v_uid and x.created_at > clock_timestamp() - interval '1 minute') >= 15 then
    raise exception 'You are sending messages very quickly. Please wait a moment.';
  end if;
  if new.image_path is not null and split_part(new.image_path, '/', 1) <> v_uid::text then
    raise exception 'Please add the photo again.';
  end if;

  new.sender_id := v_uid;
  select p.full_name, p.role into new.sender_name, new.sender_role from public.profiles p where p.id = v_uid;
  new.sender_name := coalesce(new.sender_name, 'Member');
  new.sender_role := coalesce(new.sender_role, '');
  new.body := trim(coalesce(new.body, ''));
  -- clock_timestamp(), not now(): messages sent close together keep their order.
  new.created_at := clock_timestamp();
  return new;
end;
$$;
revoke all on function public.chat_group_message_before_insert() from public, anon, authenticated;

drop trigger if exists chat_group_message_before_insert on public.chat_group_messages;
create trigger chat_group_message_before_insert
  before insert on public.chat_group_messages
  for each row execute function public.chat_group_message_before_insert();

-- The group list shows the latest message; the sender has read up to their own message.
create or replace function public.chat_group_message_after_insert()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update public.chat_groups g
     set last_message_at = new.created_at,
         last_preview = left(
           new.sender_name || ': ' || case when new.body <> '' then new.body else 'sent a photo' end,
           140
         )
   where g.id = new.group_id;
  update public.chat_group_members m
     set last_read_at = greatest(m.last_read_at, new.created_at)
   where m.group_id = new.group_id and m.user_id = new.sender_id;
  return new;
end;
$$;
revoke all on function public.chat_group_message_after_insert() from public, anon, authenticated;

drop trigger if exists chat_group_message_after_insert on public.chat_group_messages;
create trigger chat_group_message_after_insert
  after insert on public.chat_group_messages
  for each row execute function public.chat_group_message_after_insert();

-- Keep each group's member count up to date.
create or replace function public.chat_group_members_count()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.chat_groups set member_count = member_count + 1 where id = new.group_id;
    return new;
  end if;
  update public.chat_groups set member_count = greatest(0, member_count - 1) where id = old.group_id;
  return old;
end;
$$;
revoke all on function public.chat_group_members_count() from public, anon, authenticated;

drop trigger if exists chat_group_members_count on public.chat_group_members;
create trigger chat_group_members_count
  after insert or delete on public.chat_group_members
  for each row execute function public.chat_group_members_count();


-- ---------------------------------------------------------------------
-- Who can see and do what
-- ---------------------------------------------------------------------
alter table public.chat_groups enable row level security;
alter table public.chat_group_members enable row level security;
alter table public.chat_group_bans enable row level security;
alter table public.chat_group_messages enable row level security;

revoke all on public.chat_groups from anon, authenticated;
revoke all on public.chat_group_members from anon, authenticated;
revoke all on public.chat_group_bans from anon, authenticated;
revoke all on public.chat_group_messages from anon, authenticated;

-- Groups and memberships change only through the functions below.
grant select on public.chat_groups to authenticated;
grant select on public.chat_group_members to authenticated;
grant select, delete on public.chat_group_messages to authenticated;
grant insert (group_id, body, image_path) on public.chat_group_messages to authenticated;

drop policy if exists "Members can see groups" on public.chat_groups;
create policy "Members can see groups" on public.chat_groups
  for select to authenticated using (true);

-- Who is in which group stays private: members see only their own memberships.
drop policy if exists "Members see their own memberships" on public.chat_group_members;
create policy "Members see their own memberships" on public.chat_group_members
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "Members can read group messages" on public.chat_group_messages;
create policy "Members can read group messages" on public.chat_group_messages
  for select to authenticated using (true);

drop policy if exists "Group members can send messages" on public.chat_group_messages;
create policy "Group members can send messages" on public.chat_group_messages
  for insert to authenticated with check (sender_id = (select auth.uid()));

drop policy if exists "Sender, group starter or admin can remove messages" on public.chat_group_messages;
create policy "Sender, group starter or admin can remove messages" on public.chat_group_messages
  for delete to authenticated using (sender_id = (select auth.uid()) or public.can_manage_chat_group(group_id));


-- ---------------------------------------------------------------------
-- Functions the website calls
-- ---------------------------------------------------------------------
-- Start a group (or, for the JobDrop team, a JobDrop room). Returns its id.
create or replace function public.create_chat_group(p_name text, p_description text default '', p_official boolean default false)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_me public.profiles%rowtype;
  v_name text := regexp_replace(trim(coalesce(p_name, '')), '\s+', ' ', 'g');
  v_description text := trim(coalesce(p_description, ''));
  v_id uuid;
begin
  select * into v_me from public.profiles p where p.id = v_uid;
  if not found then
    raise exception 'Please log in first.' using errcode = '42501';
  end if;
  if char_length(v_name) < 3 or char_length(v_name) > 60 then
    raise exception 'Give the group a name of 3 to 60 characters.';
  end if;
  if char_length(v_description) > 300 then
    raise exception 'Keep the description to 300 characters.';
  end if;
  if coalesce(p_official, false) and not v_me.is_admin then
    raise exception 'Only the JobDrop team can make JobDrop rooms.' using errcode = '42501';
  end if;
  if not coalesce(p_official, false)
     and (select count(*) from public.chat_groups g where g.created_by = v_uid and g.kind = 'member') >= 3 then
    raise exception 'You can run up to 3 groups. Delete one of yours to start another.';
  end if;
  if exists (select 1 from public.chat_groups g where lower(trim(g.name)) = lower(v_name)) then
    raise exception 'There is already a group called "%". Join it, or choose another name.', v_name;
  end if;

  insert into public.chat_groups (name, description, kind, created_by, created_by_name)
  values (
    v_name,
    v_description,
    case when coalesce(p_official, false) then 'official' else 'member' end,
    v_uid,
    case when coalesce(p_official, false) then 'JobDrop' else v_me.full_name end
  )
  returning id into v_id;

  insert into public.chat_group_members (group_id, user_id) values (v_id, v_uid);
  return v_id;
end;
$$;
revoke all on function public.create_chat_group(text, text, boolean) from public, anon;
grant execute on function public.create_chat_group(text, text, boolean) to authenticated;


-- Change a group's name or description.
create or replace function public.update_chat_group(p_group uuid, p_name text, p_description text default '')
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_name text := regexp_replace(trim(coalesce(p_name, '')), '\s+', ' ', 'g');
  v_description text := trim(coalesce(p_description, ''));
begin
  if not public.can_manage_chat_group(p_group) then
    raise exception 'Only the person who started this group, or the JobDrop team, can change it.' using errcode = '42501';
  end if;
  if char_length(v_name) < 3 or char_length(v_name) > 60 then
    raise exception 'Give the group a name of 3 to 60 characters.';
  end if;
  if char_length(v_description) > 300 then
    raise exception 'Keep the description to 300 characters.';
  end if;
  if exists (select 1 from public.chat_groups g where lower(trim(g.name)) = lower(v_name) and g.id <> p_group) then
    raise exception 'There is already a group called "%". Choose another name.', v_name;
  end if;
  update public.chat_groups set name = v_name, description = v_description where id = p_group;
end;
$$;
revoke all on function public.update_chat_group(uuid, text, text) from public, anon;
grant execute on function public.update_chat_group(uuid, text, text) to authenticated;


-- Delete a group and all its messages. Returns the photos in it, so the website
-- can remove the files it is allowed to (the JobDrop team can remove them all).
create or replace function public.delete_chat_group(p_group uuid)
returns text[]
language plpgsql security definer set search_path = ''
as $$
declare
  v_photos text[];
begin
  if not public.can_manage_chat_group(p_group) then
    raise exception 'Only the person who started this group, or the JobDrop team, can delete it.' using errcode = '42501';
  end if;
  select coalesce(array_agg(m.image_path), '{}') into v_photos
    from public.chat_group_messages m
   where m.group_id = p_group and m.image_path is not null;
  delete from public.chat_groups where id = p_group;
  return v_photos;
end;
$$;
revoke all on function public.delete_chat_group(uuid) from public, anon;
grant execute on function public.delete_chat_group(uuid) to authenticated;


-- Join a group. Messages from before joining don't count as unread.
create or replace function public.join_chat_group(p_group uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Please log in first.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.chat_groups g where g.id = p_group) then
    raise exception 'This group no longer exists.';
  end if;
  if exists (select 1 from public.chat_group_bans b where b.group_id = p_group and b.user_id = v_uid) then
    raise exception 'You were removed from this group, so you can''t join it again.';
  end if;
  insert into public.chat_group_members (group_id, user_id)
  values (p_group, v_uid)
  on conflict (group_id, user_id) do nothing;
end;
$$;
revoke all on function public.join_chat_group(uuid) from public, anon;
grant execute on function public.join_chat_group(uuid) to authenticated;


-- Leave a group.
create or replace function public.leave_chat_group(p_group uuid)
returns void
language sql security definer set search_path = ''
as $$
  delete from public.chat_group_members m where m.group_id = p_group and m.user_id = auth.uid();
$$;
revoke all on function public.leave_chat_group(uuid) from public, anon;
grant execute on function public.leave_chat_group(uuid) to authenticated;


-- Remove someone from a group for good (they can't join it again).
create or replace function public.ban_from_chat_group(p_group uuid, p_user uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.can_manage_chat_group(p_group) then
    raise exception 'Only the person who started this group, or the JobDrop team, can remove people from it.' using errcode = '42501';
  end if;
  if p_user = auth.uid() then
    raise exception 'You can''t remove yourself. Use Leave instead.';
  end if;
  if exists (select 1 from public.profiles p where p.id = p_user and p.is_admin) then
    raise exception 'Members of the JobDrop team can''t be removed from groups.';
  end if;
  delete from public.chat_group_members m where m.group_id = p_group and m.user_id = p_user;
  insert into public.chat_group_bans (group_id, user_id, banned_by)
  values (p_group, p_user, auth.uid())
  on conflict (group_id, user_id) do nothing;
end;
$$;
revoke all on function public.ban_from_chat_group(uuid, uuid) from public, anon;
grant execute on function public.ban_from_chat_group(uuid, uuid) to authenticated;


-- The logged-in member has read a group up to now.
create or replace function public.mark_chat_group_read(p_group uuid)
returns void
language sql security definer set search_path = ''
as $$
  update public.chat_group_members m
     set last_read_at = greatest(m.last_read_at, clock_timestamp())
   where m.group_id = p_group and m.user_id = auth.uid();
$$;
revoke all on function public.mark_chat_group_read(uuid) from public, anon;
grant execute on function public.mark_chat_group_read(uuid) to authenticated;


-- New messages from other people in each group the logged-in member has joined (up to 99).
create or replace function public.my_chat_group_unread()
returns table (group_id uuid, unread integer)
language sql stable security definer set search_path = ''
as $$
  select m.group_id,
         (select count(*)::integer from (
            select 1 from public.chat_group_messages x
             where x.group_id = m.group_id
               and x.created_at > m.last_read_at
               and x.sender_id <> m.user_id
             limit 99
          ) recent) as unread
    from public.chat_group_members m
   where m.user_id = auth.uid();
$$;
revoke all on function public.my_chat_group_unread() from public, anon;
grant execute on function public.my_chat_group_unread() to authenticated;


-- ---------------------------------------------------------------------
-- Live updates: new group messages appear without reloading the page
-- ---------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'chat_group_messages'
    ) then
      alter publication supabase_realtime add table public.chat_group_messages;
    end if;
  end if;
end;
$$;


-- ---------------------------------------------------------------------
-- The first JobDrop rooms (more can be added on the website by the JobDrop team)
-- ---------------------------------------------------------------------
insert into public.chat_groups (name, description, kind, created_by_name)
values
  ('General chat', 'Say hello and talk about anything to do with work.', 'official', 'JobDrop'),
  ('Tips & advice', 'Ask questions and share know-how with other trades and workers.', 'official', 'JobDrop'),
  ('Tools & vans', 'Talk about tools, vans and kit. To sell something, list it on the Marketplace.', 'official', 'JobDrop')
on conflict do nothing;
