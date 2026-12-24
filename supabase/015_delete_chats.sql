-- =====================================================================
-- JobDrop: delete a chat from your own list (Communication → Chat)
--
-- Run this once in the Supabase SQL Editor, after 004_communication.sql.
-- It is safe to run again.
--
-- What it changes:
--   * Each person in a chat can delete it. It disappears from their list
--     only: the other person keeps their copy, so nobody can wipe messages
--     the other person may want to keep or report.
--   * If a new message arrives later (or they write again themselves), the
--     chat comes back, showing only the messages since they deleted it.
-- =====================================================================

-- When each person last deleted the chat; null if they never have.
alter table public.conversations add column if not exists customer_cleared_at timestamptz;
alter table public.conversations add column if not exists worker_cleared_at timestamptz;


-- Chat → Delete chat. Also counts as reading it, so it isn't left unread.
create or replace function public.delete_chat(p_conversation uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_now timestamptz := clock_timestamp();
begin
  update public.conversations c
     set customer_cleared_at = case when c.customer_id = v_uid then v_now else c.customer_cleared_at end,
         worker_cleared_at = case when c.worker_id = v_uid then v_now else c.worker_cleared_at end,
         customer_read_at = case when c.customer_id = v_uid then v_now else c.customer_read_at end,
         worker_read_at = case when c.worker_id = v_uid then v_now else c.worker_read_at end
   where c.id = p_conversation and v_uid in (c.customer_id, c.worker_id);
  if not found then
    raise exception 'This chat was not found.' using errcode = '42501';
  end if;
end;
$$;
revoke all on function public.delete_chat(uuid) from public, anon;
grant execute on function public.delete_chat(uuid) to authenticated;
