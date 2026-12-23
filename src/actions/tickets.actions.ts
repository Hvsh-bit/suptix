"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import {
  formatTicketCode,
  isValidStatusTransition,
  TICKET_STATUS_META,
} from "@/lib/constants";
import { checkDistributedRateLimit } from "@/lib/security/rate-limit";
import { verifySameOriginRequest } from "@/lib/security/csrf";
import {
  assignTicketSchema,
  authorizeTicketAgentSchema,
  createCommentSchema,
  createTicketSchema,
  editTicketDetailsSchema,
  updateTicketStatusSchema,
} from "@/lib/validations/ticket.schema";
import {
  requireAuthenticatedContext,
  requireRole,
} from "@/services/auth.service";
import {
  generatePrivateAttachmentSignedUrl,
  uploadPrivateTicketAttachment,
} from "@/services/attachments.service";
import { sendTicketNotificationEmail } from "@/services/email.service";

export interface ActionResponse<T = undefined> {
  ok: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
  message?: string;
  data?: T;
}

function mapIssues(
  issues: ReadonlyArray<{ path: PropertyKey[]; message: string }>
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "form");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

const CATEGORY_DEFAULT_TEAM_SLUG: Record<string, string> = {
  facturacion: "facturacion-pagos",
  "soporte-acceso": "soporte-tecnico",
  "incidencia-tecnica": "soporte-tecnico",
  seguridad: "soporte-tecnico",
  requerimiento: "mesa-ayuda-general",
  general: "mesa-ayuda-general",
};

export async function createTicketAction(
  formData: FormData
): Promise<
  ActionResponse<{ ticketId: string; warnings: string[] }>
> {
  if (!(await verifySameOriginRequest())) {
    return { ok: false, error: "Solicitud bloqueada por protección CSRF." };
  }

  const ctx = await requireAuthenticatedContext();
  const supabase = await createClient();

  const rl = await checkDistributedRateLimit({
    supabase,
    fallbackKey: `tickets:create:${ctx.userId}`,
    actionKey: "tickets:create",
    limit: 10,
    windowSeconds: 15 * 60,
  });
  if (!rl.allowed) {
    return {
      ok: false,
      error: `Alcanzaste el límite de creación de tickets. Espera ${rl.retryAfterSeconds}s.`,
    };
  }

  const rawTeamId = formData.get("teamId");
  const parsed = createTicketSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description"),
    category: formData.get("category"),
    priority: formData.get("priority"),
    teamId:
      typeof rawTeamId === "string" && rawTeamId.trim().length > 0
        ? rawTeamId
        : undefined,
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: "Revisa los campos obligatorios del ticket.",
      fieldErrors: mapIssues(parsed.error.issues),
    };
  }

  const rawFiles = formData
    .getAll("attachments")
    .filter((f): f is File => f instanceof File && f.size > 0);

  if (rawFiles.length > 5) {
    return {
      ok: false,
      error: "Puedes adjuntar hasta 5 archivos por operación.",
    };
  }

  let resolvedTeamId = parsed.data.teamId;
  if (!resolvedTeamId) {
    const preferredSlug =
      CATEGORY_DEFAULT_TEAM_SLUG[parsed.data.category] ?? "mesa-ayuda-general";
    const { data: teamsList } = await supabase
      .from("teams")
      .select("id, slug");
    const matched =
      teamsList?.find((t) => t.slug === preferredSlug) ?? teamsList?.[0];
    resolvedTeamId = matched?.id;
  }

  if (!resolvedTeamId) {
    return {
      ok: false,
      error: "No hay un equipo operativo disponible para recibir el ticket.",
    };
  }

  const { data: createdTicket, error: insertError } = await supabase
    .from("tickets")
    .insert({
      title: parsed.data.title,
      description: parsed.data.description,
      category: parsed.data.category,
      priority: parsed.data.priority,
      team_id: resolvedTeamId,
      created_by: ctx.userId,
      status: "pendiente",
    })
    .select("id")
    .single();

  if (insertError || !createdTicket) {
    const friendly = insertError?.message?.includes("RATE_LIMIT_EXCEEDED")
      ? "Superaste el límite de creación de tickets permitido por seguridad."
      : "No fue posible registrar el ticket. Intenta nuevamente.";
    return { ok: false, error: friendly };
  }

  const warnings: string[] = [];
  for (const file of rawFiles) {
    const up = await uploadPrivateTicketAttachment({
      supabase,
      userId: ctx.userId,
      ticketId: createdTicket.id,
      file,
    });
    if (!up.ok) {
      warnings.push(`${file.name}: ${up.error}`);
    }
  }

  revalidatePath("/tickets");
  revalidatePath("/dashboard");

  return {
    ok: true,
    message: "Ticket registrado en estado Pendiente.",
    data: {
      ticketId: createdTicket.id,
      warnings,
    },
  };
}

export async function transitionTicketStatusAction(input: {
  ticketId: string;
  nextStatus: string;
  note?: string;
}): Promise<ActionResponse> {
  if (!(await verifySameOriginRequest())) {
    return { ok: false, error: "Solicitud bloqueada por protección CSRF." };
  }

  const ctx = await requireRole(["agente", "supervisor", "administrador"]);

  const parsed = updateTicketStatusSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Datos de transición de estado inválidos." };
  }

  const supabase = await createClient();
  const { data: currentTicket, error: readErr } = await supabase
    .from("tickets")
    .select(
      "id, ticket_number, title, status, assigned_to, created_by, creator:user_profiles!tickets_created_by_fkey(email, full_name, email_notifications_enabled)"
    )
    .eq("id", parsed.data.ticketId)
    .single();

  if (readErr || !currentTicket) {
    return {
      ok: false,
      error: "Ticket no encontrado o no tienes autorización para gestionarlo.",
    };
  }

  if (
    !isValidStatusTransition(
      currentTicket.status,
      parsed.data.nextStatus,
      ctx.profile.role
    )
  ) {
    return {
      ok: false,
      error: `Transición no permitida de "${TICKET_STATUS_META[currentTicket.status].label}" a "${TICKET_STATUS_META[parsed.data.nextStatus].label}" para tu rol.`,
    };
  }

  const willAutoAssign =
    parsed.data.nextStatus === "en_revision" && !currentTicket.assigned_to;

  const { error: updateErr } = await supabase
    .from("tickets")
    .update(
      willAutoAssign
        ? { status: parsed.data.nextStatus, assigned_to: ctx.userId }
        : { status: parsed.data.nextStatus }
    )
    .eq("id", parsed.data.ticketId);

  if (updateErr) {
    return {
      ok: false,
      error:
        "No fue posible actualizar el estado del ticket. Verifica tus permisos.",
    };
  }

  if (parsed.data.note && parsed.data.note.length >= 2) {
    await supabase.from("ticket_comments").insert({
      ticket_id: parsed.data.ticketId,
      author_id: ctx.userId,
      body: `[Cambio de estado → ${TICKET_STATUS_META[parsed.data.nextStatus].label}] ${parsed.data.note}`,
      is_internal: false,
    });
  }

  const creatorInfo = currentTicket.creator as unknown as {
    email?: string;
    full_name?: string;
    email_notifications_enabled?: boolean;
  } | null;
  if (creatorInfo?.email && currentTicket.created_by !== ctx.userId) {
    const code = formatTicketCode(currentTicket.ticket_number);
    const nextMeta = TICKET_STATUS_META[parsed.data.nextStatus];
    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
    void sendTicketNotificationEmail({
      to: creatorInfo.email,
      recipientName: creatorInfo.full_name,
      enabled: creatorInfo.email_notifications_enabled,
      subject: `[SUPTIX] ${code} pasó a ${nextMeta.label}`,
      heading: `Actualización de estado: ${nextMeta.label}`,
      ticketCode: code,
      ticketTitle: currentTicket.title,
      detail:
        parsed.data.note?.trim() ||
        `Tu solicitud ahora se encuentra en estado ${nextMeta.label}.`,
      ticketUrl: `${appUrl}/tickets/${currentTicket.id}`,
      accentHex: nextMeta.hex,
    });
  }

  revalidatePath(`/tickets/${parsed.data.ticketId}`);
  revalidatePath("/tickets");
  revalidatePath("/dashboard");

  return {
    ok: true,
    message: willAutoAssign
      ? `Estado actualizado a ${TICKET_STATUS_META[parsed.data.nextStatus].label}. Quedaste asignado como responsable.`
      : `Estado actualizado a ${TICKET_STATUS_META[parsed.data.nextStatus].label}.`,
  };
}

export async function updateTicketManagementAction(input: {
  ticketId: string;
  assignedTo: string | null;
  teamId: string;
  priority: string;
}): Promise<ActionResponse> {
  if (!(await verifySameOriginRequest())) {
    return { ok: false, error: "Solicitud bloqueada por protección CSRF." };
  }

  const ctx = await requireRole(["supervisor", "administrador"]);

  const parsed = assignTicketSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "Revisa los parámetros de asignación.",
      fieldErrors: mapIssues(parsed.error.issues),
    };
  }

  const supabase = await createClient();
  const { data: updatedTicket, error } = await supabase
    .from("tickets")
    .update({
      assigned_to: parsed.data.assignedTo,
      team_id: parsed.data.teamId,
      priority: parsed.data.priority,
    })
    .eq("id", parsed.data.ticketId)
    .select(
      "id, ticket_number, title, assigned_to, assignee:user_profiles!tickets_assigned_to_fkey(email, full_name, email_notifications_enabled)"
    )
    .single();

  if (error) {
    return {
      ok: false,
      error:
        "No fue posible actualizar la asignación del ticket (verifica pertenencia al equipo).",
    };
  }

  const assigneeInfo = updatedTicket?.assignee as unknown as {
    email?: string;
    full_name?: string;
    email_notifications_enabled?: boolean;
  } | null;
  if (
    updatedTicket &&
    assigneeInfo?.email &&
    updatedTicket.assigned_to &&
    updatedTicket.assigned_to !== ctx.userId
  ) {
    const code = formatTicketCode(updatedTicket.ticket_number);
    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
    void sendTicketNotificationEmail({
      to: assigneeInfo.email,
      recipientName: assigneeInfo.full_name,
      enabled: assigneeInfo.email_notifications_enabled,
      subject: `[SUPTIX] Te asignaron el ticket ${code}`,
      heading: "Nueva asignación de ticket",
      ticketCode: code,
      ticketTitle: updatedTicket.title,
      detail: "Se te ha asignado como responsable principal de este ticket.",
      ticketUrl: `${appUrl}/tickets/${updatedTicket.id}`,
      accentHex: "#FF5A00",
    });
  }

  revalidatePath(`/tickets/${parsed.data.ticketId}`);
  revalidatePath("/tickets");
  revalidatePath("/dashboard");

  return {
    ok: true,
    message: "Asignación y configuración del ticket actualizadas.",
  };
}

export async function addTicketCommentAction(
  formData: FormData
): Promise<ActionResponse<{ warnings: string[] }>> {
  if (!(await verifySameOriginRequest())) {
    return { ok: false, error: "Solicitud bloqueada por protección CSRF." };
  }

  const ctx = await requireAuthenticatedContext();
  const supabase = await createClient();

  const rl = await checkDistributedRateLimit({
    supabase,
    fallbackKey: `tickets:comment:${ctx.userId}`,
    actionKey: "tickets:comment",
    limit: 25,
    windowSeconds: 5 * 60,
  });
  if (!rl.allowed) {
    return {
      ok: false,
      error: `Has enviado demasiadas respuestas seguidas. Espera ${rl.retryAfterSeconds}s.`,
    };
  }

  const parsed = createCommentSchema.safeParse({
    ticketId: formData.get("ticketId"),
    body: formData.get("body"),
    isInternal:
      ctx.profile.role !== "cliente" && formData.get("isInternal") === "true",
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: "Revisa el contenido de tu respuesta.",
      fieldErrors: mapIssues(parsed.error.issues),
    };
  }

  const rawFiles = formData
    .getAll("attachments")
    .filter((f): f is File => f instanceof File && f.size > 0);

  if (rawFiles.length > 5) {
    return {
      ok: false,
      error: "Puedes adjuntar hasta 5 archivos por respuesta.",
    };
  }

  const { data: comment, error } = await supabase
    .from("ticket_comments")
    .insert({
      ticket_id: parsed.data.ticketId,
      author_id: ctx.userId,
      body: parsed.data.body,
      is_internal: parsed.data.isInternal,
    })
    .select("id")
    .single();

  if (error || !comment) {
    const msg = error?.message?.includes("TICKET_COMPLETED")
      ? "No se pueden agregar respuestas a un ticket Completado."
      : "No tienes permisos o no fue posible registrar la respuesta.";
    return { ok: false, error: msg };
  }

  const warnings: string[] = [];
  for (const file of rawFiles) {
    const up = await uploadPrivateTicketAttachment({
      supabase,
      userId: ctx.userId,
      ticketId: parsed.data.ticketId,
      file,
      commentId: comment.id,
    });
    if (!up.ok) warnings.push(`${file.name}: ${up.error}`);
  }

  if (!parsed.data.isInternal) {
    const { data: ticketMeta } = await supabase
      .from("tickets")
      .select(
        "id, ticket_number, title, created_by, assigned_to, creator:user_profiles!tickets_created_by_fkey(email, full_name, email_notifications_enabled), assignee:user_profiles!tickets_assigned_to_fkey(email, full_name, email_notifications_enabled)"
      )
      .eq("id", parsed.data.ticketId)
      .single();

    if (ticketMeta) {
      const code = formatTicketCode(ticketMeta.ticket_number);
      const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
      const preview = parsed.data.body.slice(0, 220);
      const creatorInfo = ticketMeta.creator as unknown as {
        email?: string;
        full_name?: string;
        email_notifications_enabled?: boolean;
      } | null;
      const assigneeInfo = ticketMeta.assignee as unknown as {
        email?: string;
        full_name?: string;
        email_notifications_enabled?: boolean;
      } | null;

      if (creatorInfo?.email && ticketMeta.created_by !== ctx.userId) {
        void sendTicketNotificationEmail({
          to: creatorInfo.email,
          recipientName: creatorInfo.full_name,
          enabled: creatorInfo.email_notifications_enabled,
          subject: `[SUPTIX] Nueva respuesta en ${code}`,
          heading: `Nueva respuesta de ${ctx.profile.full_name || "Soporte"}`,
          ticketCode: code,
          ticketTitle: ticketMeta.title,
          detail: preview,
          ticketUrl: `${appUrl}/tickets/${ticketMeta.id}`,
        });
      }

      if (
        assigneeInfo?.email &&
        ticketMeta.assigned_to &&
        ticketMeta.assigned_to !== ctx.userId &&
        ticketMeta.assigned_to !== ticketMeta.created_by
      ) {
        void sendTicketNotificationEmail({
          to: assigneeInfo.email,
          recipientName: assigneeInfo.full_name,
          enabled: assigneeInfo.email_notifications_enabled,
          subject: `[SUPTIX] Nueva respuesta en ${code}`,
          heading: `Actividad reciente de ${ctx.profile.full_name || "Usuario"}`,
          ticketCode: code,
          ticketTitle: ticketMeta.title,
          detail: preview,
          ticketUrl: `${appUrl}/tickets/${ticketMeta.id}`,
        });
      }
    }
  }

  revalidatePath(`/tickets/${parsed.data.ticketId}`);
  revalidatePath("/tickets");
  revalidatePath("/dashboard");

  return {
    ok: true,
    message: parsed.data.isInternal
      ? "Nota interna registrada."
      : "Respuesta enviada correctamente.",
    data: { warnings },
  };
}

export async function uploadTicketFilesAction(
  formData: FormData
): Promise<ActionResponse> {
  if (!(await verifySameOriginRequest())) {
    return { ok: false, error: "Solicitud bloqueada por protección CSRF." };
  }

  const ctx = await requireAuthenticatedContext();
  const supabase = await createClient();

  const rl = await checkDistributedRateLimit({
    supabase,
    fallbackKey: `tickets:upload:${ctx.userId}`,
    actionKey: "tickets:upload",
    limit: 20,
    windowSeconds: 10 * 60,
  });
  if (!rl.allowed) {
    return {
      ok: false,
      error: `Límite de carga de archivos alcanzado. Espera ${rl.retryAfterSeconds}s.`,
    };
  }

  const ticketIdParse = z
    .string()
    .uuid()
    .safeParse(formData.get("ticketId"));

  if (!ticketIdParse.success) {
    return { ok: false, error: "Identificador de ticket inválido." };
  }

  const files = formData
    .getAll("attachments")
    .filter((f): f is File => f instanceof File && f.size > 0);

  if (files.length === 0) {
    return { ok: false, error: "Selecciona al menos un archivo para subir." };
  }

  if (files.length > 5) {
    return { ok: false, error: "Máximo 5 archivos por carga." };
  }

  for (const file of files) {
    const res = await uploadPrivateTicketAttachment({
      supabase,
      userId: ctx.userId,
      ticketId: ticketIdParse.data,
      file,
    });
    if (!res.ok) {
      return { ok: false, error: `${file.name}: ${res.error}` };
    }
  }

  revalidatePath(`/tickets/${ticketIdParse.data}`);
  return {
    ok: true,
    message:
      files.length === 1
        ? "Archivo privado adjuntado con éxito."
        : `${files.length} archivos privados adjuntados con éxito.`,
  };
}

export async function getAttachmentDownloadUrlAction(
  attachmentId: string
): Promise<
  ActionResponse<{ signedUrl: string; fileName: string; expiresIn: number }>
> {
  if (!(await verifySameOriginRequest())) {
    return { ok: false, error: "Solicitud bloqueada por protección CSRF." };
  }

  const ctx = await requireAuthenticatedContext();
  const supabase = await createClient();

  const rl = await checkDistributedRateLimit({
    supabase,
    fallbackKey: `attachments:sign:${ctx.userId}`,
    actionKey: "attachments:sign",
    limit: 30,
    windowSeconds: 60,
  });
  if (!rl.allowed) {
    return {
      ok: false,
      error: "Demasiadas descargas solicitadas. Intenta en unos segundos.",
    };
  }

  const parsedId = z.string().uuid().safeParse(attachmentId);
  if (!parsedId.success) {
    return { ok: false, error: "Identificador de archivo inválido." };
  }

  const signed = await generatePrivateAttachmentSignedUrl({
    supabase,
    attachmentId: parsedId.data,
  });

  if (!signed.ok) {
    return { ok: false, error: signed.error };
  }

  return {
    ok: true,
    data: {
      signedUrl: signed.signedUrl,
      fileName: signed.fileName,
      expiresIn: signed.expiresIn,
    },
  };
}

export async function grantTicketAgentAccessAction(input: {
  ticketId: string;
  agentId: string;
}): Promise<ActionResponse> {
  if (!(await verifySameOriginRequest())) {
    return { ok: false, error: "Solicitud bloqueada por protección CSRF." };
  }

  const ctx = await requireRole(["supervisor", "administrador"]);
  const parsed = authorizeTicketAgentSchema.safeParse(input);

  if (!parsed.success) {
    return { ok: false, error: "Selecciona un agente válido." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("ticket_authorizations").insert({
    ticket_id: parsed.data.ticketId,
    agent_id: parsed.data.agentId,
    granted_by: ctx.userId,
  });

  if (error) {
    return {
      ok: false,
      error:
        error.code === "23505"
          ? "Este agente ya cuenta con autorización sobre el ticket."
          : "No fue posible autorizar al agente.",
    };
  }

  revalidatePath(`/tickets/${parsed.data.ticketId}`);
  return { ok: true, message: "Agente autorizado en el ticket." };
}

export async function revokeTicketAgentAccessAction(input: {
  ticketId: string;
  agentId: string;
}): Promise<ActionResponse> {
  if (!(await verifySameOriginRequest())) {
    return { ok: false, error: "Solicitud bloqueada por protección CSRF." };
  }

  await requireRole(["supervisor", "administrador"]);
  const parsed = authorizeTicketAgentSchema.safeParse(input);

  if (!parsed.success) {
    return { ok: false, error: "Parámetros inválidos." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("ticket_authorizations")
    .delete()
    .eq("ticket_id", parsed.data.ticketId)
    .eq("agent_id", parsed.data.agentId);

  if (error) {
    return { ok: false, error: "No fue posible revocar la autorización." };
  }

  revalidatePath(`/tickets/${parsed.data.ticketId}`);
  return { ok: true, message: "Autorización de agente revocada." };
}

export async function editTicketDetailsAction(input: {
  ticketId: string;
  title: string;
  description: string;
  category: string;
}): Promise<ActionResponse> {
  if (!(await verifySameOriginRequest())) {
    return { ok: false, error: "Solicitud bloqueada por protección CSRF." };
  }

  const ctx = await requireAuthenticatedContext();
  const supabase = await createClient();

  const rl = await checkDistributedRateLimit({
    supabase,
    fallbackKey: `tickets:edit:${ctx.userId}`,
    actionKey: "tickets:edit",
    limit: 20,
    windowSeconds: 10 * 60,
  });
  if (!rl.allowed) {
    return {
      ok: false,
      error: `Demasiadas ediciones seguidas. Espera ${rl.retryAfterSeconds}s.`,
    };
  }

  const parsed = editTicketDetailsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "Revisa los campos editados del ticket.",
      fieldErrors: mapIssues(parsed.error.issues),
    };
  }

  const { error } = await supabase
    .from("tickets")
    .update({
      title: parsed.data.title,
      description: parsed.data.description,
      category: parsed.data.category,
    })
    .eq("id", parsed.data.ticketId);

  if (error) {
    return {
      ok: false,
      error:
        "No fue posible editar el ticket. Los clientes solo pueden editar solicitudes mientras permanecen en estado Pendiente.",
    };
  }

  revalidatePath(`/tickets/${parsed.data.ticketId}`);
  revalidatePath("/tickets");
  revalidatePath("/dashboard");

  return {
    ok: true,
    message: "Ticket actualizado y cambio registrado en el historial.",
  };
}
