-- ============================================================================
-- Migration 4: Team Review Auto-Assignment (any team member reviewing a
-- pending/unassigned ticket automatically becomes its responsible owner)
-- ============================================================================

create or replace function private.can_view_ticket(p_ticket_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select private.is_current_user_active()), false)
  and exists (
    select 1
    from public.tickets t
    where t.id = p_ticket_id
      and (
        (select private.current_user_role()) = 'administrador'
        or (
          (select private.current_user_role()) = 'supervisor'
          and (
            t.team_id = (select private.current_user_team_id())
            or private.is_user_in_current_team(t.assigned_to)
          )
        )
        or (
          (select private.current_user_role()) = 'agente'
          and (
            t.assigned_to = (select auth.uid())
            or private.is_agent_authorized_for_ticket(t.id)
            or (
              t.assigned_to is null
              and t.team_id = (select private.current_user_team_id())
            )
          )
        )
        or (
          (select private.current_user_role()) = 'cliente'
          and t.created_by = (select auth.uid())
        )
      )
  )
$$;

create or replace function private.can_manage_ticket(p_ticket_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select private.is_current_user_active()), false)
  and exists (
    select 1
    from public.tickets t
    where t.id = p_ticket_id
      and (
        (select private.current_user_role()) = 'administrador'
        or (
          (select private.current_user_role()) = 'supervisor'
          and (
            t.team_id = (select private.current_user_team_id())
            or private.is_user_in_current_team(t.assigned_to)
          )
        )
        or (
          (select private.current_user_role()) = 'agente'
          and (
            t.assigned_to = (select auth.uid())
            or private.is_agent_authorized_for_ticket(t.id)
            or (
              t.assigned_to is null
              and t.team_id = (select private.current_user_team_id())
            )
          )
        )
      )
  )
$$;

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
      raise exception 'FORBIDDEN_TICKET_UPDATE: Los clientes no pueden modificar el estado ni la asignación de un ticket.'
        using errcode = '42501';
    end if;

    if new.status = 'en_revision'
       and old.assigned_to is null
       and (new.assigned_to is null or new.assigned_to = v_uid)
       and v_role in ('agente', 'supervisor', 'administrador') then
      new.assigned_to := v_uid;
      v_is_self_claim_on_review := true;
    end if;

    if (new.team_id is distinct from old.team_id)
       or (new.assigned_to is distinct from old.assigned_to and not v_is_self_claim_on_review) then
      if v_role not in ('supervisor', 'administrador') then
        raise exception 'FORBIDDEN_ASSIGNMENT: Solo Supervisores o Administradores pueden reasignar responsables o cambiar el equipo.'
          using errcode = '42501';
      end if;
    end if;
  end if;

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

drop policy if exists "tickets_select_by_role" on public.tickets;
create policy "tickets_select_by_role" on public.tickets
  for select to authenticated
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
          or (
            assigned_to is null
            and team_id = (select private.current_user_team_id())
          )
        )
      )
      or (
        (select private.current_user_role()) = 'cliente'
        and created_by = (select auth.uid())
      )
    )
  );

drop policy if exists "tickets_update_authorized_staff" on public.tickets;
create policy "tickets_update_authorized_staff" on public.tickets
  for update to authenticated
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
          or (
            assigned_to is null
            and team_id = (select private.current_user_team_id())
          )
        )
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
          or (
            assigned_to is null
            and team_id = (select private.current_user_team_id())
          )
        )
      )
    )
  );
