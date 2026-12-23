-- ============================================================================
-- Migration 3: Private Supabase Storage Bucket & Strict Object RLS Policies
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'ticket-attachments',
  'ticket-attachments',
  false,
  10485760,
  array[
    'image/png',
    'image/jpeg',
    'image/webp',
    'application/pdf',
    'text/plain',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ]
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create or replace function private.storage_ticket_id(p_object_name text)
returns uuid
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_seg text := split_part(coalesce(p_object_name, ''), '/', 1);
begin
  if v_seg ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return v_seg::uuid;
  end if;
  return null;
end;
$$;

revoke execute on function private.storage_ticket_id(text) from public, anon;
grant execute on function private.storage_ticket_id(text) to authenticated;

drop policy if exists "ticket_attachments_storage_select" on storage.objects;
create policy "ticket_attachments_storage_select"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'ticket-attachments'
    and (select private.satisfies_mfa())
    and private.can_view_ticket(private.storage_ticket_id(name))
  );

drop policy if exists "ticket_attachments_storage_insert" on storage.objects;
create policy "ticket_attachments_storage_insert"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'ticket-attachments'
    and (select private.satisfies_mfa())
    and private.can_view_ticket(private.storage_ticket_id(name))
  );

drop policy if exists "ticket_attachments_storage_delete_admin" on storage.objects;
create policy "ticket_attachments_storage_delete_admin"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'ticket-attachments'
    and (select private.satisfies_mfa())
    and (select private.current_user_role()) = 'administrador'
  );
