-- ============================================================================
-- Migration 7: Harden consume_rate_limit to SECURITY INVOKER with strict RLS
-- Resolves Supabase Security Advisor 0029 (SECURITY DEFINER callable by authenticated)
-- while keeping private.rate_limit_events unexposed on PostgREST and tamper-proof.
-- ============================================================================

create index if not exists rate_limit_events_user_action_created_idx
  on private.rate_limit_events (user_id, action_key, created_at desc);

alter table private.rate_limit_events enable row level security;
alter table private.rate_limit_events force row level security;

revoke all on table private.rate_limit_events from public, anon, authenticated;
grant select, insert, delete on table private.rate_limit_events to authenticated;

-- Ensure identity/serial sequence usage for authenticated inserts via SECURITY INVOKER
do $$
declare
  v_seq text;
begin
  v_seq := pg_get_serial_sequence('private.rate_limit_events', 'id');
  if v_seq is not null then
    execute format('grant usage, select on sequence %s to authenticated', v_seq);
  end if;
end;
$$;

drop policy if exists "rate_limit_events_select_own" on private.rate_limit_events;
create policy "rate_limit_events_select_own"
  on private.rate_limit_events
  for select
  to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "rate_limit_events_insert_own_now" on private.rate_limit_events;
create policy "rate_limit_events_insert_own_now"
  on private.rate_limit_events
  for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    and created_at >= now() - interval '5 seconds'
    and created_at <= now() + interval '5 seconds'
  );

drop policy if exists "rate_limit_events_delete_own_expired" on private.rate_limit_events;
create policy "rate_limit_events_delete_own_expired"
  on private.rate_limit_events
  for delete
  to authenticated
  using (
    user_id = (select auth.uid())
    and created_at < now() - interval '24 hours'
  );

create or replace function public.consume_rate_limit(
  p_action_key text,
  p_max_count integer,
  p_window_seconds integer
)
returns table(allowed boolean, retry_after_seconds integer)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_window interval;
  v_count integer;
  v_oldest timestamptz;
  v_retry integer;
begin
  if v_uid is null then
    return query select false, 60;
    return;
  end if;

  if p_action_key is null
     or char_length(trim(p_action_key)) not between 2 and 64
     or p_max_count not between 1 and 500
     or p_window_seconds not between 10 and 86400 then
    raise exception 'INVALID_RATE_LIMIT_PARAMS' using errcode = '22023';
  end if;

  v_window := make_interval(secs => p_window_seconds);

  perform pg_advisory_xact_lock(hashtext(v_uid::text || ':' || p_action_key));

  select count(*), min(rle.created_at)
    into v_count, v_oldest
  from private.rate_limit_events rle
  where rle.user_id = v_uid
    and rle.action_key = p_action_key
    and rle.created_at > now() - v_window;

  if v_count >= p_max_count then
    v_retry := greatest(
      1,
      ceil(extract(epoch from ((v_oldest + v_window) - now())))::integer
    );
    return query select false, v_retry;
    return;
  end if;

  insert into private.rate_limit_events (user_id, action_key)
  values (v_uid, p_action_key);

  delete from private.rate_limit_events
  where user_id = v_uid
    and created_at < now() - interval '24 hours';

  return query select true, 0;
end;
$$;

revoke execute on function public.consume_rate_limit(text, integer, integer) from public, anon;
grant execute on function public.consume_rate_limit(text, integer, integer) to authenticated;
