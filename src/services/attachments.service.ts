import type { SupabaseClient } from "@supabase/supabase-js";
import {
  PRIVATE_STORAGE_BUCKET,
  SIGNED_URL_EXPIRES_SECONDS,
} from "@/lib/constants";
import { validateAttachmentFile } from "@/lib/security/file-validator";
import type { Database, TicketAttachmentRow } from "@/types/database.types";

export async function uploadPrivateTicketAttachment({
  supabase,
  userId,
  ticketId,
  file,
  commentId = null,
}: {
  supabase: SupabaseClient<Database>;
  userId: string;
  ticketId: string;
  file: File;
  commentId?: string | null;
}): Promise<
  | { ok: true; attachment: TicketAttachmentRow }
  | { ok: false; error: string }
> {
  const validation = await validateAttachmentFile(file);
  if (!validation.ok) {
    return { ok: false, error: validation.error };
  }

  const { safeFileName, mimeType, byteSize, sha256Hex, bytes } =
    validation.data;

  const uniqueId = crypto.randomUUID();
  const storagePath = `${ticketId}/${uniqueId}-${safeFileName}`;

  const { error: storageError } = await supabase.storage
    .from(PRIVATE_STORAGE_BUCKET)
    .upload(storagePath, bytes, {
      contentType: mimeType,
      upsert: false,
      cacheControl: "3600",
    });

  if (storageError) {
    return {
      ok: false,
      error: "No tienes permisos o no fue posible almacenar el archivo privado.",
    };
  }

  const { data: inserted, error: dbError } = await supabase
    .from("ticket_attachments")
    .insert({
      ticket_id: ticketId,
      comment_id: commentId,
      uploaded_by: userId,
      storage_path: storagePath,
      file_name: safeFileName,
      mime_type: mimeType,
      byte_size: byteSize,
      sha256_hex: sha256Hex,
    })
    .select("*")
    .single();

  if (dbError || !inserted) {
    // Best-effort cleanup if metadata insert failed
    await supabase.storage.from(PRIVATE_STORAGE_BUCKET).remove([storagePath]);
    return {
      ok: false,
      error:
        "No fue posible registrar el metadato del adjunto (verifica límite de adjuntos o estado del ticket).",
    };
  }

  return { ok: true, attachment: inserted };
}

export async function generatePrivateAttachmentSignedUrl({
  supabase,
  attachmentId,
}: {
  supabase: SupabaseClient<Database>;
  attachmentId: string;
}): Promise<
  | { ok: true; signedUrl: string; fileName: string; expiresIn: number }
  | { ok: false; error: string }
> {
  // RLS on ticket_attachments already enforces private.can_view_ticket(ticket_id) + MFA
  const { data: attachment, error: lookupError } = await supabase
    .from("ticket_attachments")
    .select("id, ticket_id, storage_path, file_name")
    .eq("id", attachmentId)
    .single();

  if (lookupError || !attachment) {
    return {
      ok: false,
      error: "Archivo no encontrado o no tienes autorización para descargarlo.",
    };
  }

  const { data: signed, error: signError } = await supabase.storage
    .from(PRIVATE_STORAGE_BUCKET)
    .createSignedUrl(attachment.storage_path, SIGNED_URL_EXPIRES_SECONDS, {
      download: attachment.file_name,
    });

  if (signError || !signed?.signedUrl) {
    return {
      ok: false,
      error: "No fue posible generar el enlace temporal firmado.",
    };
  }

  return {
    ok: true,
    signedUrl: signed.signedUrl,
    fileName: attachment.file_name,
    expiresIn: SIGNED_URL_EXPIRES_SECONDS,
  };
}
