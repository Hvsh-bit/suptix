-- ============================================================================
-- Migration 1: Core Schema, Controlled Enums, Tables, Constraints & FK Indexes
-- ============================================================================

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

do $$
begin
  if not exists (select 1 from pg_type where typname = 'app_role') then
    create type public.app_role as enum ('cliente', 'agente', 'supervisor', 'administrador');
  end if;
  if not exists (select 1 from pg_type where typname = 'ticket_status') then
    create type public.ticket_status as enum ('pendiente', 'en_revision', 'completado');
  end if;
  if not exists (select 1 from pg_type where typname = 'ticket_priority') then
    create type public.ticket_priority as enum ('baja', 'media', 'alta', 'critica');
  end if;
  if not exists (select 1 from pg_type where typname = 'audit_action') then
    create type public.audit_action as enum (
      'creacion_ticket',
      'modificacion',
      'cambio_estado',
      'asignacion',
      'respuesta',
      'cierre',
      'cambio_permisos'
    );
  end if;
end $$;

create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$' and char_length(slug) between 2 and 48),
  name text not null check (char_length(btrim(name)) between 2 and 80),
  description text not null default '' check (char_length(description) <= 300),
  created_at timestamptz not null default now()
);

insert into public.teams (slug, name, description)
values
  ('soporte-tecnico', 'Soporte Técnico', 'Incidencias de plataforma, acceso, errores técnicos e integraciones.'),
  ('facturacion-pagos', 'Facturación y Pagos', 'Consultas comerciales, comprobantes, cobros y estados de cuenta.'),
  ('mesa-ayuda-general', 'Mesa de Ayuda General', 'Solicitudes operativas generales, requerimientos y orientación.')
on conflict (slug) do nothing;

create table if not exists public.user_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null check (char_length(btrim(email)) between 3 and 254),
  full_name text not null default '' check (char_length(full_name) <= 120),
  role public.app_role not null default 'cliente',
  team_id uuid references public.teams(id) on delete set null,
  is_active boolean not null default true,
  require_mfa boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists user_profiles_team_id_idx on public.user_profiles (team_id);
create index if not exists user_profiles_role_idx on public.user_profiles (role);
create index if not exists user_profiles_email_idx on public.user_profiles (lower(email));

create table if not exists public.tickets (
  id uuid primary key default gen_random_uuid(),
  ticket_number bigint generated always as identity unique,
  title text not null check (char_length(btrim(title)) between 5 and 160),
  description text not null check (char_length(btrim(description)) between 10 and 8000),
  category text not null default 'general' check (char_length(btrim(category)) between 2 and 60),
  priority public.ticket_priority not null default 'media',
  status public.ticket_status not null default 'pendiente',
  created_by uuid not null references public.user_profiles(id) on delete restrict,
  assigned_to uuid references public.user_profiles(id) on delete set null,
  team_id uuid not null references public.teams(id) on delete restrict,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tickets_completed_at_consistency check (
    (status = 'completado' and completed_at is not null)
    or (status <> 'completado' and completed_at is null)
  )
);

create index if not exists tickets_created_by_idx on public.tickets (created_by);
create index if not exists tickets_assigned_to_idx on public.tickets (assigned_to);
create index if not exists tickets_team_id_idx on public.tickets (team_id);
create index if not exists tickets_status_created_at_idx on public.tickets (status, created_at desc);
create index if not exists tickets_priority_idx on public.tickets (priority);

create table if not exists public.ticket_authorizations (
  ticket_id uuid not null references public.tickets(id) on delete cascade,
  agent_id uuid not null references public.user_profiles(id) on delete cascade,
  granted_by uuid not null references public.user_profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (ticket_id, agent_id)
);

create index if not exists ticket_authorizations_agent_id_idx on public.ticket_authorizations (agent_id);
create index if not exists ticket_authorizations_granted_by_idx on public.ticket_authorizations (granted_by);

create table if not exists public.ticket_comments (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.tickets(id) on delete cascade,
  author_id uuid not null references public.user_profiles(id) on delete restrict,
  body text not null check (char_length(btrim(body)) between 1 and 5000),
  is_internal boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists ticket_comments_ticket_id_created_at_idx on public.ticket_comments (ticket_id, created_at asc);
create index if not exists ticket_comments_author_id_idx on public.ticket_comments (author_id);

create table if not exists public.ticket_attachments (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.tickets(id) on delete cascade,
  comment_id uuid references public.ticket_comments(id) on delete set null,
  uploaded_by uuid not null references public.user_profiles(id) on delete restrict,
  storage_path text not null unique check (
    char_length(storage_path) between 10 and 512
    and storage_path !~ '\.\.'
  ),
  file_name text not null check (
    char_length(btrim(file_name)) between 1 and 180
    and file_name ~* '\.(png|jpg|jpeg|webp|pdf|txt|docx|xlsx)$'
  ),
  mime_type text not null check (
    mime_type in (
      'image/png',
      'image/jpeg',
      'image/webp',
      'application/pdf',
      'text/plain',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    )
  ),
  byte_size integer not null check (byte_size > 0 and byte_size <= 10485760),
  sha256_hex text not null check (sha256_hex ~ '^[a-f0-9]{64}$'),
  created_at timestamptz not null default now()
);

create index if not exists ticket_attachments_ticket_id_idx on public.ticket_attachments (ticket_id);
create index if not exists ticket_attachments_comment_id_idx on public.ticket_attachments (comment_id);
create index if not exists ticket_attachments_uploaded_by_idx on public.ticket_attachments (uploaded_by);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.user_profiles(id) on delete set null,
  action public.audit_action not null,
  ticket_id uuid references public.tickets(id) on delete set null,
  target_user_id uuid references public.user_profiles(id) on delete set null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists audit_logs_ticket_id_created_at_idx on public.audit_logs (ticket_id, created_at desc);
create index if not exists audit_logs_actor_id_idx on public.audit_logs (actor_id);
create index if not exists audit_logs_target_user_id_idx on public.audit_logs (target_user_id);
create index if not exists audit_logs_action_created_at_idx on public.audit_logs (action, created_at desc);

create table if not exists private.rate_limit_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  action_key text not null,
  created_at timestamptz not null default now()
);

create index if not exists rate_limit_events_lookup_idx
  on private.rate_limit_events (user_id, action_key, created_at desc);
