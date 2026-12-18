-- JobDrop: email verification codes for new members (run after 004_communication.sql).
--
-- With "Confirm email" turned on in Supabase, customers and workers get a code by
-- email when they sign up and must enter it before they can log in.
-- Staff are not asked for a code: their invite code was already sent to their
-- work email, so a staff sign-up with a valid invite is marked as verified here.
--
-- Safe to run more than once.


-- ---------------------------------------------------------------------
-- Staff with a valid invite are verified as their account is created.
-- handle_new_user (003_staff.sql) still checks the same invite afterwards,
-- marks it used, and cancels the sign-up if it is not valid.
-- ---------------------------------------------------------------------
create or replace function public.confirm_invited_staff()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.raw_user_meta_data ->> 'role' = 'staff'
     and new.email_confirmed_at is null
     and exists (
       select 1
       from public.staff_invites i
       where i.email = lower(new.email)
         and i.used_at is null
         and i.expires_at > now()
         and i.code_hash = public.staff_code_hash(new.raw_user_meta_data ->> 'invite_code')
     )
  then
    new.email_confirmed_at := now();
  end if;
  return new;
end;
$$;

revoke all on function public.confirm_invited_staff() from public, anon, authenticated;

drop trigger if exists confirm_invited_staff on auth.users;
create trigger confirm_invited_staff
  before insert on auth.users
  for each row execute function public.confirm_invited_staff();


-- ---------------------------------------------------------------------
-- Front page totals: count only members who have verified their email,
-- so unfinished sign-ups never make the numbers look bigger than they are.
-- (Same as in 003_staff.sql apart from the three member counts.)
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
