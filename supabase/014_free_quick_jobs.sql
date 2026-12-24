-- =====================================================================
-- JobDrop: Quick Jobs are free to post
--
-- Run this once in the Supabase SQL Editor, after 007_payments.sql.
-- It is safe to run again.
--
-- What it changes:
--   * A new quick job goes live straight away, for 14 days (until then, a
--     quick job was a draft until its £1 fee was paid).
--   * renew_quick_job(): the poster publishes an old draft, posts an ended
--     job again, or keeps a job up for another 14 days in its last 3 days,
--     all for free.
--   * To keep out spam, each account can post up to 10 quick jobs a day.
--   * Job Adverts (£5) and Marketplace items (£1) still need paying for.
--
-- payment_status = 'paid' still means "published": the dashboards, pick-ups
-- and front page counts all go by it, so free quick jobs are marked 'paid'.
-- =====================================================================

-- New quick jobs: live straight away, and up to 10 per account in 24 hours.
create or replace function public.service_requests_before_insert()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if (select count(*) from public.service_requests r
       where r.poster_id = auth.uid() and r.created_at > now() - interval '1 day') >= 10 then
    raise exception 'You can post up to 10 quick jobs a day. Please try again tomorrow.';
  end if;
  new.poster_id := auth.uid();
  new.poster_name := (select p.full_name from public.profiles p where p.id = auth.uid());
  new.status := 'new';
  new.created_at := now();
  new.accepted_worker_id := null;
  new.accepted_price := null;
  -- Free: live straight away.
  new.payment_status := 'paid';
  new.paid_at := now();
  new.expires_at := now() + interval '14 days';
  return new;
end;
$$;


-- My Quick Jobs → "Publish", "Post again" or "Keep it up": free.
-- Returns the job's new end date.
create or replace function public.renew_quick_job(p_request uuid)
returns timestamptz
language plpgsql security definer set search_path = ''
as $$
declare
  v_job public.service_requests%rowtype;
  v_ends timestamptz;
begin
  select * into v_job from public.service_requests r where r.id = p_request for update;
  if not found or v_job.poster_id is distinct from auth.uid() then
    raise exception 'Only the person who posted this job can do this.' using errcode = '42501';
  end if;
  if v_job.status = 'matched' then
    raise exception 'This job has already been given to a Worker.';
  end if;
  if v_job.payment_status = 'paid' and v_job.expires_at > now() + interval '3 days' then
    raise exception 'This job is already live. You can keep it up for longer in its last 3 days.';
  end if;

  update public.service_requests
     set payment_status = 'paid',
         paid_at = now(),
         expires_at = greatest(coalesce(expires_at, now()), now()) + interval '14 days'
   where id = p_request
  returning expires_at into v_ends;
  return v_ends;
end;
$$;
revoke all on function public.renew_quick_job(uuid) from public, anon;
grant execute on function public.renew_quick_job(uuid) to authenticated;
