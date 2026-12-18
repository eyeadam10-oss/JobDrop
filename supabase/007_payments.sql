-- =====================================================================
-- JobDrop: paid posting with Stripe (run after 006_delete_account.sql).
--
-- A new quick job or job advert is saved as a private draft. It goes live
-- only when its posting fee has been paid: £1 for a quick job (live for 14
-- days), £5 for a job advert (live for 30 days). The website's server code
-- (worker/index.ts) records each payment Stripe confirms, using
-- record_post_payment() below; nobody else can.
--
-- Also here:
--   * posters can edit their own posts (content only, never the payment);
--   * CV and cover letter files go into a private "applications" bucket that
--     only the applicant, the employer they applied to and admins can open;
--   * front page totals count only paid posts.
--
-- Posts that exist when this file is first run are kept and treated as paid:
-- quick jobs stay live for 14 days and adverts for 30 days from that moment.
--
-- Safe to run more than once: posts are only converted the first time.
-- =====================================================================


-- ---------------------------------------------------------------------
-- Payment details on both kinds of post
-- ---------------------------------------------------------------------
alter table public.service_requests add column if not exists payment_status text;
alter table public.service_requests add column if not exists paid_at timestamptz;
alter table public.service_requests add column if not exists expires_at timestamptz;

alter table public.job_adverts add column if not exists payment_status text;
alter table public.job_adverts add column if not exists paid_at timestamptz;
alter table public.job_adverts add column if not exists expires_at timestamptz;

-- Posts from before paid posting: keep them, live for one full period from now.
-- (Only rows without a payment status yet, so running this file again changes nothing.)
update public.service_requests
   set payment_status = 'paid', paid_at = now(), expires_at = now() + interval '14 days'
 where payment_status is null;

update public.job_adverts
   set payment_status = 'paid', paid_at = now(), expires_at = now() + interval '30 days'
 where payment_status is null;

alter table public.service_requests alter column payment_status set default 'draft';
alter table public.service_requests alter column payment_status set not null;
alter table public.service_requests drop constraint if exists service_requests_payment_status_check;
alter table public.service_requests add constraint service_requests_payment_status_check check (payment_status in ('draft', 'paid'));

alter table public.job_adverts alter column payment_status set default 'draft';
alter table public.job_adverts alter column payment_status set not null;
alter table public.job_adverts drop constraint if exists job_adverts_payment_status_check;
alter table public.job_adverts add constraint job_adverts_payment_status_check check (payment_status in ('draft', 'paid'));


-- ---------------------------------------------------------------------
-- New posts always start as unpaid drafts
-- ---------------------------------------------------------------------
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
  new.payment_status := 'draft';
  new.paid_at := null;
  new.expires_at := null;
  return new;
end;
$$;

create or replace function public.job_adverts_before_insert()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  new.poster_id := auth.uid();
  new.application_count := 0;
  new.created_at := now();
  new.payment_status := 'draft';
  new.paid_at := null;
  new.expires_at := null;
  return new;
end;
$$;

-- Members may only fill in what a post says; everything else is set by the database.
revoke insert on public.service_requests from authenticated;
grant insert (trade, location, details, timing, timing_date, price) on public.service_requests to authenticated;
revoke insert on public.job_adverts from authenticated;
grant insert (title, employer, location, job_type, pay, description, require_cv, require_cover_letter) on public.job_adverts to authenticated;


-- ---------------------------------------------------------------------
-- Who can see posts: everyone sees live ones; posters also see their own
-- drafts and expired posts; admins see all. Workers keep seeing a quick job
-- they are chatting about, even after it has expired.
-- ---------------------------------------------------------------------
drop policy if exists "Anyone can view quick jobs" on public.service_requests;
drop policy if exists "Visitors can view live quick jobs" on public.service_requests;
drop policy if exists "Members can view live, own and chatted-about quick jobs" on public.service_requests;

create policy "Visitors can view live quick jobs" on public.service_requests
  for select to anon
  using (payment_status = 'paid' and expires_at > now());

create policy "Members can view live, own and chatted-about quick jobs" on public.service_requests
  for select to authenticated
  using (
    (payment_status = 'paid' and expires_at > now())
    or poster_id = (select auth.uid())
    or (select public.is_admin())
    or exists (
      select 1 from public.conversations c
      where c.request_id = service_requests.id and c.worker_id = (select auth.uid())
    )
  );

drop policy if exists "Anyone can view job adverts" on public.job_adverts;
drop policy if exists "Visitors can view live job adverts" on public.job_adverts;
drop policy if exists "Members can view live and own job adverts" on public.job_adverts;

create policy "Visitors can view live job adverts" on public.job_adverts
  for select to anon
  using (payment_status = 'paid' and expires_at > now());

create policy "Members can view live and own job adverts" on public.job_adverts
  for select to authenticated
  using (
    (payment_status = 'paid' and expires_at > now())
    or poster_id = (select auth.uid())
    or (select public.is_admin())
  );


-- ---------------------------------------------------------------------
-- Editing: the poster may change what their post says, never its payment,
-- status or owner. A quick job that has been given to a Worker is final.
-- ---------------------------------------------------------------------
grant update (trade, location, details, timing, timing_date, price) on public.service_requests to authenticated;
grant update (title, employer, location, job_type, pay, description, require_cv, require_cover_letter) on public.job_adverts to authenticated;

drop policy if exists "Poster can edit quick jobs" on public.service_requests;
create policy "Poster can edit quick jobs" on public.service_requests
  for update to authenticated
  using (poster_id = (select auth.uid()))
  with check (poster_id = (select auth.uid()));

drop policy if exists "Poster can edit job adverts" on public.job_adverts;
create policy "Poster can edit job adverts" on public.job_adverts
  for update to authenticated
  using (poster_id = (select auth.uid()))
  with check (poster_id = (select auth.uid()));

create or replace function public.service_requests_before_update()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  -- Only edits to what the job says are checked; status and payment updates pass straight through.
  if (new.trade, new.location, new.details, new.timing, new.timing_date, new.price)
     is distinct from (old.trade, old.location, old.details, old.timing, old.timing_date, old.price) then
    if old.status = 'matched' then
      raise exception 'This job has already been given to a Worker, so it can no longer be changed.';
    end if;
    if length(trim(new.location)) = 0 or length(trim(new.details)) < 10 then
      raise exception 'Add a location and a job summary of at least 10 characters.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists service_requests_before_update on public.service_requests;
create trigger service_requests_before_update
  before update on public.service_requests
  for each row execute function public.service_requests_before_update();


-- ---------------------------------------------------------------------
-- Payments received, one row per Stripe Checkout session. Kept as a record
-- even if the post or the account is later removed (for refunds and tax).
-- ---------------------------------------------------------------------
create table if not exists public.post_payments (
  id uuid primary key default gen_random_uuid(),
  stripe_session_id text not null unique,
  stripe_payment_intent text,
  kind text not null check (kind in ('quick', 'advert')),
  post_id uuid not null,
  user_id uuid,
  amount_pence integer not null,
  currency text not null default 'gbp',
  created_at timestamptz not null default now()
);

alter table public.post_payments enable row level security;
revoke all on public.post_payments from anon, authenticated;
grant select on public.post_payments to authenticated;

drop policy if exists "Payer or admin can view payments" on public.post_payments;
create policy "Payer or admin can view payments" on public.post_payments
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

-- Called only by the website's server code, with the secret key, after Stripe
-- confirms a payment. Recording the same session twice changes nothing.
-- Paying for a post that is still live adds the time on after its current end.
create or replace function public.record_post_payment(
  p_session text,
  p_kind text,
  p_post uuid,
  p_user uuid,
  p_amount integer,
  p_payment_intent text default null
)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_payment uuid;
begin
  if p_kind not in ('quick', 'advert') then
    raise exception 'Unknown kind of post: %', p_kind;
  end if;

  insert into public.post_payments (stripe_session_id, stripe_payment_intent, kind, post_id, user_id, amount_pence)
  values (p_session, p_payment_intent, p_kind, p_post, p_user, p_amount)
  on conflict (stripe_session_id) do nothing
  returning id into v_payment;

  if v_payment is null then
    return 'already_recorded';
  end if;

  if p_kind = 'quick' then
    update public.service_requests
       set payment_status = 'paid',
           paid_at = now(),
           expires_at = greatest(coalesce(expires_at, now()), now()) + interval '14 days'
     where id = p_post;
  else
    update public.job_adverts
       set payment_status = 'paid',
           paid_at = now(),
           expires_at = greatest(coalesce(expires_at, now()), now()) + interval '30 days'
     where id = p_post;
  end if;

  if not found then
    return 'post_missing';
  end if;
  return 'published';
end;
$$;

revoke all on function public.record_post_payment(text, text, uuid, uuid, integer, text) from public, anon, authenticated;
grant execute on function public.record_post_payment(text, text, uuid, uuid, integer, text) to service_role;


-- ---------------------------------------------------------------------
-- Picking up a quick job: only while it is live
-- (Same as in 004_communication.sql apart from the "live" check.)
-- ---------------------------------------------------------------------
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
  if not found or v_request.payment_status <> 'paid' or v_request.expires_at <= now() then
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


-- ---------------------------------------------------------------------
-- Applications: only to live adverts, with CV and cover letter files
-- ---------------------------------------------------------------------
alter table public.job_applications add column if not exists cv_path text;
alter table public.job_applications add column if not exists cover_path text;

-- Files must be the applicant's own, in their own folder of the "applications" bucket.
create or replace function public.job_applications_before_insert()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  new.applicant_id := auth.uid();
  new.created_at := now();
  if new.cv_path is not null and new.cv_path not like (auth.uid()::text || '/%') then
    raise exception 'That CV file does not belong to you.';
  end if;
  if new.cover_path is not null and new.cover_path not like (auth.uid()::text || '/%') then
    raise exception 'That cover letter file does not belong to you.';
  end if;
  return new;
end;
$$;

drop policy if exists "Job seekers can apply" on public.job_applications;
create policy "Job seekers can apply" on public.job_applications
  for insert to authenticated
  with check (
    public.my_role() = 'worker'
    and exists (
      select 1 from public.job_adverts a
      where a.id = advert_id and a.payment_status = 'paid' and a.expires_at > now()
    )
  );

-- CVs and cover letters: a private bucket, up to 5 MB, PDF or Word only.
-- Each applicant uploads into a folder named after their account id.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'applications', 'applications', false, 5242880,
  array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Job seekers can upload their own application files" on storage.objects;
create policy "Job seekers can upload their own application files" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'applications'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and public.my_role() = 'worker'
  );

drop policy if exists "Applicant, employer or admin can open application files" on storage.objects;
create policy "Applicant, employer or admin can open application files" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'applications'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (select public.is_admin())
      or exists (
        select 1
        from public.job_applications ja
        join public.job_adverts a on a.id = ja.advert_id
        where (ja.cv_path = objects.name or ja.cover_path = objects.name)
          and a.poster_id = (select auth.uid())
      )
    )
  );

drop policy if exists "Owner or admin can remove application files" on storage.objects;
create policy "Owner or admin can remove application files" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'applications'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_admin()))
  );


-- ---------------------------------------------------------------------
-- Front page totals: only paid posts count (unpaid drafts never do).
-- (Same as in 005_email_codes.sql apart from the post counts.)
-- ---------------------------------------------------------------------
create or replace function public.public_stats()
returns json
language sql stable security definer set search_path = ''
as $$
  select json_build_object(
    'members', (
      select count(*) from public.profiles p join auth.users u on u.id = p.id
      where p.role in ('customer', 'worker') and u.email_confirmed_at is not null
    ),
    'workers', (
      select count(*) from public.profiles p join auth.users u on u.id = p.id
      where p.role = 'worker' and u.email_confirmed_at is not null
    ),
    'customers', (
      select count(*) from public.profiles p join auth.users u on u.id = p.id
      where p.role = 'customer' and u.email_confirmed_at is not null
    ),
    'quick_jobs', (select count(*) from public.service_requests where payment_status = 'paid'),
    'quick_jobs_matched', (select count(*) from public.service_requests where payment_status = 'paid' and status = 'matched'),
    'job_adverts', (select count(*) from public.job_adverts where payment_status = 'paid'),
    'applications', (select count(*) from public.job_applications),
    'visits', (select coalesce(sum(visits), 0) from public.site_visit_days),
    'reviews', (select count(*) from public.site_reviews where approved),
    'average_rating', (select round(avg(rating)::numeric, 1) from public.site_reviews where approved),
    'daily', (
      select json_agg(
        json_build_object('day', d.day::date, 'visits', coalesce(v.visits, 0), 'posts', coalesce(p.posts, 0))
        order by d.day
      )
      from generate_series(current_date - 13, current_date, interval '1 day') as d(day)
      left join public.site_visit_days v on v.day = d.day::date
      left join (
        select created_at::date as day, count(*) as posts
        from (
          select created_at from public.service_requests where payment_status = 'paid'
          union all
          select created_at from public.job_adverts where payment_status = 'paid'
        ) all_posts
        group by 1
      ) p on p.day = d.day::date
    ),
    'by_trade', (
      select coalesce(json_object_agg(trade, total), '{}'::json)
      from (select trade, count(*) as total from public.service_requests where payment_status = 'paid' group by trade) t
    ),
    'rating_counts', (
      select coalesce(json_object_agg(rating, total), '{}'::json)
      from (select rating, count(*) as total from public.site_reviews where approved group by rating) r
    )
  );
$$;
