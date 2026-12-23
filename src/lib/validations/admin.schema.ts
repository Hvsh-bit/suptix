import { z } from "zod";
import { APP_ROLES } from "@/lib/constants";

export const updateUserPermissionsSchema = z.object({
  targetUserId: z.string().uuid("Identificador de usuario inválido."),
  role: z.enum(APP_ROLES, {
    error: "Rol de plataforma inválido.",
  }),
  teamId: z
    .string()
    .uuid("Equipo inválido.")
    .nullable()
    .or(z.literal("").transform(() => null)),
  isActive: z.boolean(),
  requireMfa: z.boolean(),
});

export const createTeamSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, "El nombre del equipo debe tener al menos 3 caracteres.")
    .max(80, "El nombre del equipo no puede exceder 80 caracteres."),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(
      /^[a-z0-9-]+$/,
      "El identificador solo puede contener minúsculas, números y guiones."
    )
    .min(2, "Identificador demasiado corto.")
    .max(48, "Identificador demasiado largo."),
  description: z
    .string()
    .trim()
    .max(300, "La descripción no puede exceder 300 caracteres.")
    .default(""),
});

export const updateOwnProfileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Tu nombre debe tener al menos 2 caracteres.")
    .max(120, "Tu nombre no puede exceder 120 caracteres."),
  emailNotificationsEnabled: z.boolean().optional(),
});
