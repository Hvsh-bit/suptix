-- 1. Notifications table for real-time in-app alerts (YouTube-style bell)
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.user_profiles(id) on delete cascade,
  ticket_id uuid references public.tickets(id) on delete cascade,
  kind text not null check (
    kind in ('nuevo_ticket', 'cambio_estado', 'asignacion', 'respuesta', 'cierre')
  ),
  title text not null check (char_length(trim(title)) between 1 and 180),
  body text not null default '' check (char_length(body) <= 320),
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index notifications_user_read_created_idx
  on public.notifications (user_id, is_read, created_at desc);

create index notifications_ticket_id_idx
  on public.notifications (ticket_id);

-- 2. Strict least-privilege grants (users can only read and mark is_read on their own rows)
revoke all on public.notifications from public, anon, authenticated;
grant select, update (is_read) on public.notifications to authenticated;

alter table public.notifications enable row level security;

create policy "notifications_require_mfa_aal2"
  on public.notifications
  as restrictive
  for all
  to authenticated
  using (private.satisfies_mfa())
  with check (private.satisfies_mfa());

create policy "notifications_select_own"
  on public.notifications
  for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "notifications_update_own"
  on public.notifications
  for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- 3. Internal helper to enqueue a notification safely
create or replace function private.notify_user(
  p_user_id uuid,
  p_ticket_id uuid,
  p_kind text,
  p_title text,
  p_body text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
begin
  if p_user_id is null then
    return;
  end if;

  if v_actor is not null and p_user_id = v_actor then
    return;
  end if;

  if not exists (
    select 1
    from public.user_profiles up
    where up.id = p_user_id
      and up.is_active = true
  ) then
    return;
  end if;

  insert into public.notifications (user_id, ticket_id, kind, title, body)
  values (
    p_user_id,
    p_ticket_id,
    p_kind,
    left(trim(p_title), 180),
    left(coalesce(trim(p_body), ''), 320)
  );
end;
$$;

create or replace function private.status_label_es(p_status public.ticket_status)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_status
    when 'pendiente' then 'Pendiente'
    when 'en_revision' then 'En revisión'
    when 'completado' then 'Completado'
  end;
$$;

-- 4. Trigger: Ticket created -> notify active team staff and administrators
create or replace function private.trg_notify_ticket_created()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text := 'TK-' || lpad(new.ticket_number::text, 4, '0');
  v_recipient record;
begin
  for v_recipient in
    select distinct up.id
    from public.user_profiles up
    where up.is_active = true
      and up.id <> new.created_by
      and (
        up.role = 'administrador'
        or (up.role in ('agente', 'supervisor') and up.team_id = new.team_id)
      )
  loop
    perform private.notify_user(
      v_recipient.id,
      new.id,
      'nuevo_ticket',
      'Nuevo ticket ' || v_code,
      new.title
    );
  end loop;

  return new;
end;
$$;

create trigger tickets_notify_created
  after insert on public.tickets
  for each row
  execute function private.trg_notify_ticket_created();

-- 5. Trigger: Ticket status or assignment updated -> notify creator and/or assignee
create or replace function private.trg_notify_ticket_updated()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text := 'TK-' || lpad(new.ticket_number::text, 4, '0');
  v_status_label text;
  v_kind text;
begin
  if new.status is distinct from old.status then
    v_status_label := private.status_label_es(new.status);
    v_kind := case when new.status = 'completado' then 'cierre' else 'cambio_estado' end;

    perform private.notify_user(
      new.created_by,
      new.id,
      v_kind,
      v_code || ' pasó a ' || v_status_label,
      new.title
    );

    if new.assigned_to is not null and new.assigned_to <> new.created_by then
      perform private.notify_user(
        new.assigned_to,
        new.id,
        v_kind,
        v_code || ' pasó a ' || v_status_label,
        new.title
      );
    end if;
  end if;

  if new.assigned_to is distinct from old.assigned_to and new.assigned_to is not null then
    perform private.notify_user(
      new.assigned_to,
      new.id,
      'asignacion',
      'Te asignaron el ticket ' || v_code,
      new.title
    );
  end if;

  return new;
end;
$$;

create trigger tickets_notify_updated
  after update of status, assigned_to on public.tickets
  for each row
  execute function private.trg_notify_ticket_updated();

-- 6. Trigger: Comment added -> notify relevant parties (NEVER leak internal notes to cliente)
create or replace function private.trg_notify_comment_created()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ticket record;
  v_code text;
  v_author_name text;
  v_preview text := left(regexp_replace(trim(new.body), '\s+', ' ', 'g'), 140);
  v_recipient record;
begin
  select t.id, t.ticket_number, t.title, t.created_by, t.assigned_to, t.team_id
  into v_ticket
  from public.tickets t
  where t.id = new.ticket_id;

  if v_ticket is null then
    return new;
  end if;

  v_code := 'TK-' || lpad(v_ticket.ticket_number::text, 4, '0');

  select coalesce(nullif(trim(up.full_name), ''), up.email)
  into v_author_name
  from public.user_profiles up
  where up.id = new.author_id;

  if new.is_internal then
    -- Internal notes ONLY notify staff (never the cliente creator)
    for v_recipient in
      select distinct up.id
      from public.user_profiles up
      where up.is_active = true
        and up.role in ('agente', 'supervisor', 'administrador')
        and up.id <> new.author_id
        and (
          up.id = v_ticket.assigned_to
          or (up.role = 'supervisor' and up.team_id = v_ticket.team_id)
          or exists (
            select 1
            from public.ticket_authorizations ta
            where ta.ticket_id = v_ticket.id
              and ta.agent_id = up.id
          )
        )
    loop
      perform private.notify_user(
        v_recipient.id,
        v_ticket.id,
        'respuesta',
        'Nota interna en ' || v_code || ' · ' || coalesce(v_author_name, 'Equipo'),
        v_preview
      );
    end loop;
  else
    -- Public reply: notify creator (if not author)
    if v_ticket.created_by <> new.author_id then
      perform private.notify_user(
        v_ticket.created_by,
        v_ticket.id,
        'respuesta',
        'Nueva respuesta en ' || v_code || ' · ' || coalesce(v_author_name, 'Soporte'),
        v_preview
      );
    end if;

    -- Notify assignee (if assigned and not author/creator)
    if v_ticket.assigned_to is not null
       and v_ticket.assigned_to <> new.author_id
       and v_ticket.assigned_to <> v_ticket.created_by then
      perform private.notify_user(
        v_ticket.assigned_to,
        v_ticket.id,
        'respuesta',
        'Nueva respuesta en ' || v_code || ' · ' || coalesce(v_author_name, 'Usuario'),
        v_preview
      );
    elsif v_ticket.assigned_to is null then
      -- Unassigned ticket received a reply -> notify team members
      for v_recipient in
        select distinct up.id
        from public.user_profiles up
        where up.is_active = true
          and up.role in ('agente', 'supervisor')
          and up.team_id = v_ticket.team_id
          and up.id <> new.author_id
          and up.id <> v_ticket.created_by
      loop
        perform private.notify_user(
          v_recipient.id,
          v_ticket.id,
          'respuesta',
          'Nueva actividad en ' || v_code || ' · ' || coalesce(v_author_name, 'Usuario'),
          v_preview
        );
      end loop;
    end if;
  end if;

  return new;
end;
$$;

create trigger ticket_comments_notify_created
  after insert on public.ticket_comments
  for each row
  execute function private.trg_notify_comment_created();

-- 7. Enable Supabase Realtime on public.notifications
alter publication supabase_realtime add table public.notifications;
