import { z } from "zod";
import { PASSWORD_RULES } from "./password-rules.ts";

export const emailSchema = z
  .string()
  .trim()
  .min(3, "Ingresa tu correo electrónico.")
  .max(254, "El correo electrónico es demasiado largo.")
  .email("Ingresa un correo electrónico válido.")
  .transform((v) => v.toLowerCase());

// Construido desde PASSWORD_RULES: mismas reglas que el indicador visual del cliente.
export const strongPasswordSchema = PASSWORD_RULES.reduce(
  (schema, rule) => schema.regex(rule.regex, rule.message),
  z.string().max(128, "La contraseña no debe superar 128 caracteres.")
);

export const loginSchema = z.object({
  email: emailSchema,
  password: z
    .string()
    .min(1, "Ingresa tu contraseña.")
    .max(128, "Contraseña inválida."),
  next: z.string().optional(),
});

export const registerClientSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "Ingresa tu nombre completo (mínimo 2 caracteres).")
      .max(120, "El nombre no puede superar 120 caracteres."),
    email: emailSchema,
    password: strongPasswordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Las contraseñas no coinciden.",
  });

export const passwordRecoverySchema = z.object({
  email: emailSchema,
});

export const passwordUpdateSchema = z
  .object({
    password: strongPasswordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Las contraseñas no coinciden.",
  });

export const totpCodeSchema = z.object({
  factorId: z.string().uuid("Identificador de factor MFA inválido."),
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Ingresa el código TOTP de 6 dígitos."),
  next: z.string().optional(),
});
