-- JobDrop: members can delete their own account from Settings (run after 005_email_codes.sql).
--
-- Deleting the login removes everything linked to it, as the tables already say:
-- profile, quick jobs and adverts, applications, chats (for both people in them),
-- Community posts, comments and likes, site review and reports.
-- Community pictures are files; the website removes those first.
--
-- Safe to run more than once.

create or replace function public.delete_my_account()
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_jobs uuid[];
begin
  if v_uid is null then
    raise exception 'Please log in first.' using errcode = '42501';
  end if;
  -- Staff are removed by the owner in Admin Control → Team, never from Settings.
  if exists (select 1 from public.profiles p where p.id = v_uid and (p.role = 'staff' or p.is_admin)) then
    raise exception 'Staff accounts can only be removed by the JobDrop owner.' using errcode = '42501';
  end if;

  -- Quick jobs this person was working on as a Worker, to put right once their chats are gone.
  select coalesce(array_agg(distinct c.request_id), '{}') into v_jobs
  from public.conversations c
  where c.worker_id = v_uid
    and c.status in ('open', 'accepted')
    and c.request_id is not null;

  delete from auth.users where id = v_uid;

  -- A job whose chosen Worker has gone, or with no interested Workers left, is open again.
  update public.service_requests r
  set status = 'new', accepted_worker_id = null, accepted_price = null
  where r.id = any (v_jobs)
    and (
      (r.status = 'matched' and r.accepted_worker_id is null)
      or (r.status = 'contacting'
          and not exists (select 1 from public.conversations c where c.request_id = r.id and c.status = 'open'))
    );
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
