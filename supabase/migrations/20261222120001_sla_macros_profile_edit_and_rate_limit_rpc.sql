-- ============================================================================
-- Migration 6: SLA Control, Email Preference, Controlled Ticket Editing,
--              Response Macros & Distributed PostgreSQL Rate Limit RPC
-- ============================================================================

-- 1. User email notification preference
alter table public.user_profiles
  add column if not exists email_notifications_enabled boolean not null default true;

-- 2. SLA target helper + column on tickets
create or replace function private.compute_sla_due_at(
  p_base timestamptz,
  p_priority public.ticket_priority
)
returns timestamptz
language sql
immutable
set search_path = ''
as $$
  select p_base + case p_priority
    when 'critica' then interval '4 hours'
    when 'alta' then interval '12 hours'
    when 'media' then interval '48 hours'
    when 'baja' then interval '120 hours'
  end;
$$;

revoke execute on function private.compute_sla_due_at(timestamptz, public.ticket_priority)
  from public, anon, authenticated;

alter table public.tickets
  add column if not exists sla_due_at timestamptz;

update public.tickets
set sla_due_at = private.compute_sla_due_at(created_at, priority)
where sla_due_at is null;

alter table public.tickets
  alter column sla_due_at set not null;

create index if not exists tickets_sla_due_at_idx
  on public.tickets (sla_due_at)
  where status <> 'completado';

-- Set SLA automatically on INSERT
create or replace function private.tickets_set_sla_on_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.sla_due_at := private.compute_sla_due_at(coalesce(new.created_at, now()), new.priority);
  return new;
end;
$$;

revoke execute on function private.tickets_set_sla_on_insert()
  from public, anon, authenticated;

drop trigger if exists tickets_set_sla_on_insert_trg on public.tickets;
create trigger tickets_set_sla_on_insert_trg
  before insert on public.tickets
  for each row execute function private.tickets_set_sla_on_insert();

-- 3. Controlled ticket editing (clients may edit title/description/category only while 'pendiente')
drop policy if exists "tickets_update_authorized_staff" on public.tickets;
drop policy if exists "tickets_update_authorized_roles" on public.tickets;

create policy "tickets_update_authorized_roles"
  on public.tickets
  for update
  to authenticated
  using (
    (select private.is_current_user_active())
    and (
      (select private.current_user_role()) = 'administrador'
      or (
        (select private.current_user_role()) = 'supervisor'
        and (
          team_id = (select private.current_user_team_id())
          or private.is_user_in_current_team(assigned_to)
        )
      )
      or (
        (select private.current_user_role()) = 'agente'
        and (
          assigned_to = (select auth.uid())
          or private.is_agent_authorized_for_ticket(id)
          or (assigned_to is null and team_id = (select private.current_user_team_id()))
        )
      )
      or (
        (select private.current_user_role()) = 'cliente'
        and created_by = (select auth.uid())
        and status = 'pendiente'
      )
    )
  )
  with check (
    (select private.is_current_user_active())
    and (
      (select private.current_user_role()) = 'administrador'
      or (
        (select private.current_user_role()) = 'supervisor'
        and (
          team_id = (select private.current_user_team_id())
          or private.is_user_in_current_team(assigned_to)
        )
      )
      or (
        (select private.current_user_role()) = 'agente'
        and (
          assigned_to = (select auth.uid())
          or private.is_agent_authorized_for_ticket(id)
          or (assigned_to is null and team_id = (select private.current_user_team_id()))
        )
      )
      or (
        (select private.current_user_role()) = 'cliente'
        and created_by = (select auth.uid())
        and status = 'pendiente'
      )
    )
  );

create or replace function private.tickets_before_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_role public.app_role;
  v_assignee_role public.app_role;
  v_assignee_active boolean;
  v_is_self_claim_on_review boolean := false;
begin
  new.id := old.id;
  new.ticket_number := old.ticket_number;
  new.created_by := old.created_by;
  new.created_at := old.created_at;
  new.updated_at := now();

  if v_uid is not null then
    v_role := private.current_user_role();

    if v_role = 'cliente' then
      if old.status <> 'pendiente'
         or new.status is distinct from old.status
         or new.assigned_to is distinct from old.assigned_to
         or new.team_id is distinct from old.team_id
         or new.priority is distinct from old.priority then
        raise exception 'FORBIDDEN_TICKET_UPDATE: Los clientes solo pueden editar asunto, categoría o descripción mientras el ticket está Pendiente.'
          using errcode = '42501';
      end if;
    end if;

    -- Auto-assign the reviewing team member when moving an unassigned ticket to 'en_revision'
    if new.status = 'en_revision'
       and old.assigned_to is null
       and (new.assigned_to is null or new.assigned_to = v_uid)
       and v_role in ('agente', 'supervisor', 'administrador') then
      new.assigned_to := v_uid;
      v_is_self_claim_on_review := true;
    end if;

    -- Reassignment of already-owned tickets, team changes, or priority changes remain restricted to Supervisor/Administrador
    if (new.team_id is distinct from old.team_id)
       or (new.priority is distinct from old.priority)
       or (new.assigned_to is distinct from old.assigned_to and not v_is_self_claim_on_review) then
      if v_role not in ('supervisor', 'administrador') then
        raise exception 'FORBIDDEN_ASSIGNMENT: Solo Supervisores o Administradores pueden reasignar responsables, cambiar prioridad o mover el equipo.'
          using errcode = '42501';
      end if;
    end if;
  end if;

  -- Recalculate SLA deadline whenever priority changes
  if new.priority is distinct from old.priority then
    new.sla_due_at := private.compute_sla_due_at(old.created_at, new.priority);
  else
    new.sla_due_at := old.sla_due_at;
  end if;

  -- Validate assignee is an active staff member (never a 'cliente')
  if new.assigned_to is not null and new.assigned_to is distinct from old.assigned_to then
    select up.role, up.is_active
      into v_assignee_role, v_assignee_active
    from public.user_profiles up
    where up.id = new.assigned_to;

    if v_assignee_role is null or not v_assignee_active or v_assignee_role = 'cliente' then
      raise exception 'INVALID_ASSIGNEE: El responsable asignado debe ser un miembro activo del equipo.'
        using errcode = '23514';
    end if;
  end if;

  -- Controlled 3-State Machine enforcement
  if new.status is distinct from old.status then
    if old.status = 'pendiente' and new.status = 'completado' then
      raise exception 'INVALID_STATE_TRANSITION: Transición no permitida. Un ticket Pendiente debe pasar primero a En revisión antes de completarse.'
        using errcode = '23514';
    end if;

    if old.status = 'completado' and new.status <> 'completado' then
      if v_uid is not null and v_role not in ('supervisor', 'administrador') then
        raise exception 'FORBIDDEN_REOPEN: Solo un Supervisor o Administrador puede reabrir un ticket Completado.'
          using errcode = '42501';
      end if;
      if new.status <> 'en_revision' then
        raise exception 'INVALID_STATE_TRANSITION: Un ticket Completado solo puede reabrirse al estado En revisión.'
          using errcode = '23514';
      end if;
    end if;
  end if;

  if new.status = 'completado' then
    new.completed_at := coalesce(old.completed_at, now());
  else
    new.completed_at := null;
  end if;

  return new;
end;
$$;

-- 4. Response Templates (Macros) for operational staff
create table if not exists public.response_templates (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 3 and 80),
  shortcut text not null check (shortcut ~ '^[a-z0-9-]{2,32}$'),
  body text not null check (char_length(trim(body)) between 5 and 3000),
  team_id uuid references public.teams(id) on delete set null,
  created_by uuid references public.user_profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists response_templates_team_id_idx
  on public.response_templates (team_id);

create index if not exists response_templates_created_by_idx
  on public.response_templates (created_by);

revoke all on public.response_templates from public, anon, authenticated;
grant select, insert, update, delete on public.response_templates to authenticated;

alter table public.response_templates enable row level security;

create policy "response_templates_require_mfa_aal2"
  on public.response_templates
  as restrictive
  for all
  to authenticated
  using (private.satisfies_mfa())
  with check (private.satisfies_mfa());

create policy "response_templates_select_staff"
  on public.response_templates
  for select
  to authenticated
  using (
    (select private.is_current_user_active())
    and (select private.current_user_role()) in ('agente', 'supervisor', 'administrador')
    and (
      (select private.current_user_role()) = 'administrador'
      or team_id is null
      or team_id = (select private.current_user_team_id())
    )
  );

create policy "response_templates_manage_supervisors_admins"
  on public.response_templates
  for all
  to authenticated
  using (
    (select private.is_current_user_active())
    and (
      (select private.current_user_role()) = 'administrador'
      or (
        (select private.current_user_role()) = 'supervisor'
        and team_id = (select private.current_user_team_id())
      )
    )
  )
  with check (
    (select private.is_current_user_active())
    and (
      (select private.current_user_role()) = 'administrador'
      or (
        (select private.current_user_role()) = 'supervisor'
        and team_id = (select private.current_user_team_id())
      )
    )
  );

-- Seed 4 practical global Spanish support macros (idempotent)
insert into public.response_templates (title, shortcut, body, team_id)
select v.title, v.shortcut, v.body, null
from (
  values
    (
      'Acuse de recibo e inicio de revisión',
      'inicio-revision',
      'Hola {solicitante}, hemos tomado tu solicitud {ticket} y ya se encuentra en revisión por nuestro equipo. Te mantendremos informado ante cualquier avance.'
    ),
    (
      'Solicitar evidencia adicional',
      'pedir-evidencia',
      'Hola {solicitante}, para avanzar con el análisis de {ticket} necesitamos que adjuntes una captura de pantalla del error o el detalle de fecha y hora en que ocurrió.'
    ),
    (
      'Caso escalado a especialista',
      'escalar-especialista',
      'Hola {solicitante}, hemos escalado {ticket} a un especialista técnico para validar el incidente en profundidad. Te avisaremos apenas tengamos diagnóstico.'
    ),
    (
      'Resolución aplicada y cierre',
      'resolucion-cierre',
      'Hola {solicitante}, confirmamos que la solución para {ticket} fue aplicada y verificada correctamente. Procedemos a marcar la solicitud como Completada.'
    )
) as v(title, shortcut, body)
where not exists (
  select 1 from public.response_templates rt where rt.shortcut = v.shortcut
);

-- 5. Distributed Serverless Rate Limiting RPC (strictly scoped to auth.uid())
create or replace function public.consume_rate_limit(
  p_action_key text,
  p_max_count integer,
  p_window_seconds integer
)
returns table(allowed boolean, retry_after_seconds integer)
language plpgsql
security definer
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

  -- Advisory transaction lock per user+action prevents burst race conditions across serverless instances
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
