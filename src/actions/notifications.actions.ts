"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { verifySameOriginRequest } from "@/lib/security/csrf";
import { createClient } from "@/lib/supabase/server";
import { requireAuthenticatedContext } from "@/services/auth.service";

const notificationIdSchema = z.string().uuid();

export async function markNotificationReadAction(
  notificationId: string
): Promise<{ ok: boolean; error?: string }> {
  const sameOrigin = await verifySameOriginRequest();
  if (!sameOrigin) {
    return { ok: false, error: "Solicitud rechazada por validación de origen." };
  }

  const parsed = notificationIdSchema.safeParse(notificationId);
  if (!parsed.success) {
    return { ok: false, error: "Identificador de notificación inválido." };
  }

  const ctx = await requireAuthenticatedContext();
  const supabase = await createClient();

  const { error } = await supabase
    .from("notifications")
    .update({ is_read: true })
    .eq("id", parsed.data)
    .eq("user_id", ctx.userId);

  if (error) {
    return { ok: false, error: "No fue posible actualizar la notificación." };
  }

  revalidatePath("/", "layout");
  return { ok: true };
}

export async function markAllNotificationsReadAction(): Promise<{
  ok: boolean;
  error?: string;
}> {
  const sameOrigin = await verifySameOriginRequest();
  if (!sameOrigin) {
    return { ok: false, error: "Solicitud rechazada por validación de origen." };
  }

  const ctx = await requireAuthenticatedContext();
  const supabase = await createClient();

  const { error } = await supabase
    .from("notifications")
    .update({ is_read: true })
    .eq("user_id", ctx.userId)
    .eq("is_read", false);

  if (error) {
    return {
      ok: false,
      error: "No fue posible marcar las notificaciones como leídas.",
    };
  }

  revalidatePath("/", "layout");
  return { ok: true };
}
