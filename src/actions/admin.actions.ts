"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { verifySameOriginRequest } from "@/lib/security/csrf";
import { checkDistributedRateLimit } from "@/lib/security/rate-limit";
import {
  createTeamSchema,
  updateOwnProfileSchema,
  updateUserPermissionsSchema,
} from "@/lib/validations/admin.schema";
import { createResponseTemplateSchema } from "@/lib/validations/ticket.schema";
import {
  requireAuthenticatedContext,
  requireRole,
} from "@/services/auth.service";
import type { ActionResponse } from "@/actions/tickets.actions";

export async function updateUserPermissionsAction(input: {
  targetUserId: string;
  role: string;
  teamId: string | null;
  isActive: boolean;
  requireMfa: boolean;
}): Promise<ActionResponse> {
  if (!(await verifySameOriginRequest())) {
    return { ok: false, error: "Solicitud bloqueada por protección CSRF." };
  }

  const ctx = await requireRole(["administrador"]);

  const parsed = updateUserPermissionsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "Datos de rol o permisos inválidos.",
    };
  }

  if (
    parsed.data.targetUserId === ctx.userId &&
    (parsed.data.role !== "administrador" || !parsed.data.isActive)
  ) {
    return {
      ok: false,
      error:
        "Por seguridad no puedes revocar tu propio rol de Administrador ni desactivar tu cuenta.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("user_profiles")
    .update({
      role: parsed.data.role,
      team_id: parsed.data.teamId,
      is_active: parsed.data.isActive,
      require_mfa: parsed.data.requireMfa,
    })
    .eq("id", parsed.data.targetUserId);

  if (error) {
    return {
      ok: false,
      error: "No fue posible actualizar los permisos del usuario.",
    };
  }

  revalidatePath("/admin");
  revalidatePath("/dashboard");

  return {
    ok: true,
    message: "Permisos actualizados y registrados en auditoría.",
  };
}

export async function createTeamAction(input: {
  name: string;
  slug: string;
  description: string;
}): Promise<ActionResponse> {
  if (!(await verifySameOriginRequest())) {
    return { ok: false, error: "Solicitud bloqueada por protección CSRF." };
  }

  await requireRole(["administrador"]);

  const parsed = createTeamSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ?? "Revisa los datos del nuevo equipo.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("teams").insert({
    name: parsed.data.name,
    slug: parsed.data.slug,
    description: parsed.data.description,
  });

  if (error) {
    return {
      ok: false,
      error:
        error.code === "23505"
          ? "Ya existe un equipo con ese identificador (slug)."
          : "No fue posible crear el equipo.",
    };
  }

  revalidatePath("/admin");
  revalidatePath("/tickets");
  revalidatePath("/tickets/nuevo");

  return {
    ok: true,
    message: `Equipo "${parsed.data.name}" creado correctamente.`,
  };
}

export async function updateOwnProfileAction(input: {
  fullName: string;
  emailNotificationsEnabled?: boolean;
}): Promise<ActionResponse> {
  if (!(await verifySameOriginRequest())) {
    return { ok: false, error: "Solicitud bloqueada por protección CSRF." };
  }

  const ctx = await requireAuthenticatedContext();
  const parsed = updateOwnProfileSchema.safeParse(input);

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Datos de perfil inválidos.",
    };
  }

  const supabase = await createClient();
  const rl = await checkDistributedRateLimit({
    supabase,
    fallbackKey: `profile:update:${ctx.userId}`,
    actionKey: "profile:update",
    limit: 15,
    windowSeconds: 10 * 60,
  });
  if (!rl.allowed) {
    return {
      ok: false,
      error: `Demasiados cambios recientes. Intenta en ${rl.retryAfterSeconds}s.`,
    };
  }

  const updatePayload: {
    full_name: string;
    email_notifications_enabled?: boolean;
  } = {
    full_name: parsed.data.fullName,
  };
  if (typeof parsed.data.emailNotificationsEnabled === "boolean") {
    updatePayload.email_notifications_enabled =
      parsed.data.emailNotificationsEnabled;
  }

  const { error } = await supabase
    .from("user_profiles")
    .update(updatePayload)
    .eq("id", ctx.userId);

  if (error) {
    return {
      ok: false,
      error: "No fue posible actualizar tu perfil.",
    };
  }

  revalidatePath("/seguridad");
  revalidatePath("/", "layout");

  return { ok: true, message: "Preferencias de perfil actualizadas." };
}

export async function createResponseTemplateAction(input: {
  title: string;
  shortcut: string;
  body: string;
  teamId?: string | null;
}): Promise<ActionResponse> {
  if (!(await verifySameOriginRequest())) {
    return { ok: false, error: "Solicitud bloqueada por protección CSRF." };
  }

  const ctx = await requireRole(["supervisor", "administrador"]);
  const parsed = createResponseTemplateSchema.safeParse(input);

  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        "Revisa los campos de la plantilla de respuesta.",
    };
  }

  const resolvedTeamId =
    ctx.profile.role === "administrador"
      ? parsed.data.teamId
      : ctx.profile.team_id;

  const supabase = await createClient();
  const { error } = await supabase.from("response_templates").insert({
    title: parsed.data.title,
    shortcut: parsed.data.shortcut,
    body: parsed.data.body,
    team_id: resolvedTeamId,
    created_by: ctx.userId,
  });

  if (error) {
    return {
      ok: false,
      error: "No fue posible guardar la plantilla de respuesta.",
    };
  }

  revalidatePath("/admin");
  revalidatePath("/tickets");
  return {
    ok: true,
    message: `Plantilla "/${parsed.data.shortcut}" creada correctamente.`,
  };
}

export async function deleteResponseTemplateAction(
  templateId: string
): Promise<ActionResponse> {
  if (!(await verifySameOriginRequest())) {
    return { ok: false, error: "Solicitud bloqueada por protección CSRF." };
  }

  await requireRole(["supervisor", "administrador"]);
  const parsedId = z.string().uuid().safeParse(templateId);
  if (!parsedId.success) {
    return { ok: false, error: "Identificador de plantilla inválido." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("response_templates")
    .delete()
    .eq("id", parsedId.data);

  if (error) {
    return { ok: false, error: "No fue posible eliminar la plantilla." };
  }

  revalidatePath("/admin");
  return { ok: true, message: "Plantilla eliminada." };
}
