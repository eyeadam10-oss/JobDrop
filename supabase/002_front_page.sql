-- =====================================================================
-- JobDrop front page: visit counter, public statistics and site reviews
--
-- Run AFTER schema.sql, once, in your Supabase project:
--   Dashboard → SQL Editor → New query → paste this whole file → Run
-- It is safe to run again.
-- =====================================================================


-- ---------------------------------------------------------------------
-- Visits: one number per day, no personal data.
-- The app counts a visit once per browser session.
-- ---------------------------------------------------------------------
create table if not exists public.site_visit_days (
  day date primary key,
  visits integer not null default 0
);

alter table public.site_visit_days enable row level security;
revoke all on public.site_visit_days from anon, authenticated;
-- No policies: only the functions below read or change this table.

create or replace function public.record_visit()
returns void
language sql security definer set search_path = ''
as $$
  insert into public.site_visit_days (day, visits) values (current_date, 1)
  on conflict (day) do update set visits = public.site_visit_days.visits + 1;
$$;

revoke all on function public.record_visit() from public;
grant execute on function public.record_visit() to anon, authenticated;


-- ---------------------------------------------------------------------
-- Site reviews: members rate JobDrop; an admin approves before they show.
-- ---------------------------------------------------------------------
create table if not exists public.site_reviews (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null unique references public.profiles (id) on delete cascade,
  author_name text not null,
  author_role text not null,
  rating integer not null check (rating between 1 and 5),
  comment text not null check (char_length(comment) between 10 and 600),
  approved boolean not null default false,
  created_at timestamptz not null default now()
);

-- Author details come from the account. Only first name + last initial is shown publicly.
create or replace function public.site_reviews_before_insert()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_name text;
  v_role text;
begin
  select p.full_name, p.role into v_name, v_role from public.profiles p where p.id = auth.uid();
  new.author_id := auth.uid();
  new.author_name := split_part(trim(v_name), ' ', 1)
    || coalesce(' ' || nullif(left(split_part(trim(v_name), ' ', 2), 1), '') || '.', '');
  new.author_role := coalesce(v_role, 'customer');
  new.approved := false;
  new.created_at := now();
  return new;
end;
$$;

drop trigger if exists site_reviews_before_insert on public.site_reviews;
create trigger site_reviews_before_insert
  before insert on public.site_reviews
  for each row execute function public.site_reviews_before_insert();

alter table public.site_reviews enable row level security;
revoke all on public.site_reviews from anon, authenticated;
grant select on public.site_reviews to anon, authenticated;
grant insert, delete on public.site_reviews to authenticated;
grant update (approved) on public.site_reviews to authenticated;

drop policy if exists "Approved reviews are public; authors and admins see their own" on public.site_reviews;
create policy "Approved reviews are public; authors and admins see their own" on public.site_reviews
  for select to anon, authenticated
  using (approved or author_id = (select auth.uid()) or public.is_admin());

drop policy if exists "Members can leave a review" on public.site_reviews;
create policy "Members can leave a review" on public.site_reviews
  for insert to authenticated
  with check (true);

drop policy if exists "Admins approve reviews" on public.site_reviews;
create policy "Admins approve reviews" on public.site_reviews
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Author or admin can remove a review" on public.site_reviews;
create policy "Author or admin can remove a review" on public.site_reviews
  for delete to authenticated
  using (author_id = (select auth.uid()) or public.is_admin());


-- ---------------------------------------------------------------------
-- Public statistics for the front page: totals only, no personal data.
-- ---------------------------------------------------------------------
create or replace function public.public_stats()
returns json
language sql stable security definer set search_path = ''
as $$
  select json_build_object(
    'members', (select count(*) from public.profiles where role in ('customer', 'worker')),
    'workers', (select count(*) from public.profiles where role = 'worker'),
    'customers', (select count(*) from public.profiles where role = 'customer'),
    'quick_jobs', (select count(*) from public.service_requests),
    'quick_jobs_matched', (select count(*) from public.service_requests where status = 'matched'),
    'job_adverts', (select count(*) from public.job_adverts),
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
          select created_at from public.service_requests
          union all
          select created_at from public.job_adverts
        ) all_posts
        group by 1
      ) p on p.day = d.day::date
    ),
    'by_trade', (
      select coalesce(json_object_agg(trade, total), '{}'::json)
      from (select trade, count(*) as total from public.service_requests group by trade) t
    ),
    'rating_counts', (
      select coalesce(json_object_agg(rating, total), '{}'::json)
      from (select rating, count(*) as total from public.site_reviews where approved group by rating) r
    )
  );
$$;

revoke all on function public.public_stats() from public;
grant execute on function public.public_stats() to anon, authenticated;
