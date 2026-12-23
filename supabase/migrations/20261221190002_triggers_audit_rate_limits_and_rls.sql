-- ============================================================================
-- Migration 2: Helper Functions, Triggers, Audit Trail, Rate Limiting & RLS
-- ============================================================================

create or replace function private.current_user_role()
returns public.app_role
language sql
stable
security definer
set search_path = ''
as $$
  select up.role
  from public.user_profiles up
  where up.id = (select auth.uid())
    and up.is_active = true
$$;

create or replace function private.current_user_team_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select up.team_id
  from public.user_profiles up
  where up.id = (select auth.uid())
    and up.is_active = true
$$;

create or replace function private.is_current_user_active()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select up.is_active from public.user_profiles up where up.id = (select auth.uid())),
    false
  )
$$;

create or replace function private.satisfies_mfa()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when exists (
      select 1
      from auth.mfa_factors mf
      where mf.user_id = (select auth.uid())
        and mf.status = 'verified'
    ) then coalesce((select auth.jwt()->>'aal'), 'aal1') = 'aal2'
    else true
  end
$$;

create or replace function private.is_user_in_current_team(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_user_id is not null and exists (
    select 1
    from public.user_profiles up
    where up.id = p_user_id
      and up.team_id is not null
      and up.team_id = (select private.current_user_team_id())
  )
$$;

create or replace function private.is_agent_authorized_for_ticket(p_ticket_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.ticket_authorizations ta
    where ta.ticket_id = p_ticket_id
      and ta.agent_id = (select auth.uid())
  )
$$;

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
          )
        )
      )
  )
$$;

create or replace function private.can_supervise_ticket(p_ticket_id uuid)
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
      )
  )
$$;

create or replace function private.can_view_profile(p_profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select private.is_current_user_active()), false)
  and (
    p_profile_id = (select auth.uid())
    or (select private.current_user_role()) = 'administrador'
    or (
      (select private.current_user_role()) in ('supervisor', 'agente')
      and exists (
        select 1
        from public.user_profiles target
        where target.id = p_profile_id
          and (
            target.role in ('agente', 'supervisor', 'administrador')
            or exists (
              select 1
              from public.tickets t
              where t.created_by = target.id
                and private.can_view_ticket(t.id)
            )
          )
      )
    )
    or (
      (select private.current_user_role()) = 'cliente'
      and exists (
        select 1
        from public.user_profiles target
        where target.id = p_profile_id
          and target.role <> 'cliente'
          and (
            exists (
              select 1
              from public.tickets t
              where t.created_by = (select auth.uid())
                and t.assigned_to = target.id
            )
            or exists (
              select 1
              from public.ticket_comments tc
              join public.tickets t on t.id = tc.ticket_id
              where t.created_by = (select auth.uid())
                and tc.author_id = target.id
                and tc.is_internal = false
            )
          )
      )
    )
  )
$$;

create or replace function private.enforce_rate_limit(
  p_action_key text,
  p_max_count integer,
  p_window interval
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_count integer;
begin
  if v_uid is null then
    return;
  end if;

  select count(*)
    into v_count
  from private.rate_limit_events rle
  where rle.user_id = v_uid
    and rle.action_key = p_action_key
    and rle.created_at > now() - p_window;

  if v_count >= p_max_count then
    raise exception 'RATE_LIMIT_EXCEEDED: Límite de seguridad alcanzado para "%" (% solicitudes por ventana). Intenta nuevamente en unos minutos.',
      p_action_key, p_max_count
      using errcode = 'P0001';
  end if;

  insert into private.rate_limit_events (user_id, action_key)
  values (v_uid, p_action_key);

  delete from private.rate_limit_events
  where user_id = v_uid
    and created_at < now() - interval '24 hours';
end;
$$;

revoke execute on function private.current_user_role() from public, anon;
revoke execute on function private.current_user_team_id() from public, anon;
revoke execute on function private.is_current_user_active() from public, anon;
revoke execute on function private.satisfies_mfa() from public, anon;
revoke execute on function private.is_user_in_current_team(uuid) from public, anon;
revoke execute on function private.is_agent_authorized_for_ticket(uuid) from public, anon;
revoke execute on function private.can_view_ticket(uuid) from public, anon;
revoke execute on function private.can_manage_ticket(uuid) from public, anon;
revoke execute on function private.can_supervise_ticket(uuid) from public, anon;
revoke execute on function private.can_view_profile(uuid) from public, anon;
revoke execute on function private.enforce_rate_limit(text, integer, interval) from public, anon, authenticated;

grant execute on function private.current_user_role() to authenticated;
grant execute on function private.current_user_team_id() to authenticated;
grant execute on function private.is_current_user_active() to authenticated;
grant execute on function private.satisfies_mfa() to authenticated;
grant execute on function private.is_user_in_current_team(uuid) to authenticated;
grant execute on function private.is_agent_authorized_for_ticket(uuid) to authenticated;
grant execute on function private.can_view_ticket(uuid) to authenticated;
grant execute on function private.can_manage_ticket(uuid) to authenticated;
grant execute on function private.can_supervise_ticket(uuid) to authenticated;
grant execute on function private.can_view_profile(uuid) to authenticated;

-- Sync auth.users -> public.user_profiles (strictly ignores user_metadata for roles)
create or replace function private.handle_auth_user_created()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role public.app_role := 'cliente';
  v_app_role_text text := new.raw_app_meta_data->>'initial_role';
  v_team_slug text := new.raw_app_meta_data->>'initial_team_slug';
  v_team_id uuid := null;
  v_full_name text;
begin
  if v_app_role_text in ('cliente', 'agente', 'supervisor', 'administrador') then
    v_role := v_app_role_text::public.app_role;
  end if;

  if v_team_slug is not null then
    select id into v_team_id from public.teams where slug = v_team_slug limit 1;
  end if;

  v_full_name := coalesce(
    nullif(left(btrim(coalesce(new.raw_user_meta_data->>'full_name', '')), 120), ''),
    left(split_part(coalesce(new.email, 'usuario'), '@', 1), 120)
  );

  insert into public.user_profiles (id, email, full_name, role, team_id, is_active, require_mfa)
  values (
    new.id,
    coalesce(new.email, 'sin-correo@local'),
    v_full_name,
    v_role,
    v_team_id,
    true,
    v_role in ('supervisor', 'administrador')
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

create or replace function private.handle_auth_user_updated()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is distinct from old.email and new.email is not null then
    update public.user_profiles
       set email = new.email,
           updated_at = now()
     where id = new.id;
  end if;
  return new;
end;
$$;

revoke execute on function private.handle_auth_user_created() from public, anon, authenticated;
revoke execute on function private.handle_auth_user_updated() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_auth_user_created();

drop trigger if exists on_auth_user_updated on auth.users;
create trigger on_auth_user_updated
  after update of email on auth.users
  for each row execute function private.handle_auth_user_updated();

-- Anti-escalation & audit triggers on user_profiles, tickets, comments, attachments & audit_logs
create or replace function private.user_profiles_before_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_caller_role public.app_role;
begin
  new.id := old.id;
  new.created_at := old.created_at;
  new.updated_at := now();

  if v_uid is not null then
    v_caller_role := private.current_user_role();

    if new.email is distinct from old.email then
      raise exception 'FORBIDDEN_FIELD_CHANGE: El correo electrónico se administra exclusivamente desde autenticación.'
        using errcode = '42501';
    end if;

    if (
      new.role is distinct from old.role
      or new.team_id is distinct from old.team_id
      or new.is_active is distinct from old.is_active
      or new.require_mfa is distinct from old.require_mfa
    ) then
      if v_caller_role is distinct from 'administrador' then
        raise exception 'FORBIDDEN_PRIVILEGE_ESCALATION: Solo un Administrador puede modificar roles, equipos o permisos.'
          using errcode = '42501';
      end if;

      if old.id = v_uid and (new.role <> 'administrador' or new.is_active = false) then
        raise exception 'INVALID_SELF_DEMOTION: Un Administrador no puede revocar su propio rol o desactivar su propia cuenta.'
          using errcode = '42501';
      end if;
    end if;
  end if;

  return new;
end;
$$;

create or replace function private.user_profiles_after_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (
    new.role is distinct from old.role
    or new.team_id is distinct from old.team_id
    or new.is_active is distinct from old.is_active
    or new.require_mfa is distinct from old.require_mfa
  ) then
    insert into public.audit_logs (actor_id, action, target_user_id, details)
    values (
      (select auth.uid()),
      'cambio_permisos',
      new.id,
      jsonb_build_object(
        'target_email', new.email,
        'previous_role', old.role,
        'new_role', new.role,
        'previous_team_id', old.team_id,
        'new_team_id', new.team_id,
        'previous_is_active', old.is_active,
        'new_is_active', new.is_active,
        'previous_require_mfa', old.require_mfa,
        'new_require_mfa', new.require_mfa
      )
    );
  end if;
  return new;
end;
$$;

drop trigger if exists user_profiles_before_update_trg on public.user_profiles;
create trigger user_profiles_before_update_trg
  before update on public.user_profiles
  for each row execute function private.user_profiles_before_update();

drop trigger if exists user_profiles_after_update_trg on public.user_profiles;
create trigger user_profiles_after_update_trg
  after update on public.user_profiles
  for each row execute function private.user_profiles_after_update();

-- Tickets 3-State Machine & Audit Triggers (see full migration applied in database)
alter table public.teams enable row level security;
alter table public.user_profiles enable row level security;
alter table public.tickets enable row level security;
alter table public.ticket_authorizations enable row level security;
alter table public.ticket_comments enable row level security;
alter table public.ticket_attachments enable row level security;
alter table public.audit_logs enable row level security;
