"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ROLE_META } from "@/lib/constants";
import {
  checkDistributedRateLimit,
  checkRateLimit,
  getClientIdentifier,
} from "@/lib/security/rate-limit";
import {
  sanitizeRedirectPath,
  verifySameOriginRequest,
} from "@/lib/security/csrf";
import {
  loginSchema,
  passwordRecoverySchema,
  passwordUpdateSchema,
  registerClientSchema,
  totpCodeSchema,
} from "@/lib/validations/auth.schema";

export interface AuthActionResult {
  ok: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
  message?: string;
  requiresEmailVerification?: boolean;
}

function extractFieldErrors(
  issues: ReadonlyArray<{ path: PropertyKey[]; message: string }>
): Record<string, string> {
  const map: Record<string, string> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "form");
    if (!map[key]) {
      map[key] = issue.message;
    }
  }
  return map;
}

export async function loginAction(
  formData: FormData
): Promise<AuthActionResult> {
  if (!(await verifySameOriginRequest())) {
    return {
      ok: false,
      error: "Solicitud rechazada por verificación de origen (CSRF).",
    };
  }

  const clientIp = await getClientIdentifier();
  const rl = checkRateLimit({
    key: `auth:login:${clientIp}`,
    limit: 8,
    windowMs: 5 * 60 * 1000,
  });

  if (!rl.allowed) {
    return {
      ok: false,
      error: `Demasiados intentos de inicio de sesión. Intenta nuevamente en ${rl.retryAfterSeconds} segundos.`,
    };
  }

  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    next: formData.get("next") ?? undefined,
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: "Revisa los datos ingresados.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error || !data.user) {
    if (error?.message?.toLowerCase().includes("email not confirmed")) {
      return {
        ok: false,
        error:
          "Debes confirmar tu correo electrónico antes de iniciar sesión. Revisa tu bandeja de entrada.",
      };
    }
    return {
      ok: false,
      error: "Credenciales inválidas. Verifica tu correo y contraseña.",
    };
  }

  // Check if user has MFA enrolled and must complete AAL2 challenge
  const { data: aalData } =
    await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  const safeNext = sanitizeRedirectPath(parsed.data.next, "");

  if (aalData?.nextLevel === "aal2" && aalData.currentLevel !== "aal2") {
    revalidatePath("/", "layout");
    redirect(
      safeNext
        ? `/auth/mfa-verify?next=${encodeURIComponent(safeNext)}`
        : "/auth/mfa-verify"
    );
  }

  // Load trusted role from user_profiles (never from user_metadata)
  const { data: profile } = await supabase
    .from("user_profiles")
    .select("role, is_active")
    .eq("id", data.user.id)
    .single();

  if (profile && !profile.is_active) {
    await supabase.auth.signOut();
    return {
      ok: false,
      error:
        "Tu cuenta se encuentra desactivada. Contacta al administrador de la plataforma.",
    };
  }

  const defaultDestination = profile
    ? ROLE_META[profile.role].defaultHome
    : "/tickets";

  revalidatePath("/", "layout");
  redirect(safeNext || defaultDestination);
}

export async function registerClientAction(
  formData: FormData
): Promise<AuthActionResult> {
  if (!(await verifySameOriginRequest())) {
    return {
      ok: false,
      error: "Solicitud rechazada por verificación de origen (CSRF).",
    };
  }

  const clientIp = await getClientIdentifier();
  const rl = checkRateLimit({
    key: `auth:register:${clientIp}`,
    limit: 5,
    windowMs: 15 * 60 * 1000,
  });

  if (!rl.allowed) {
    return {
      ok: false,
      error: `Límite de registros alcanzado. Intenta nuevamente en ${rl.retryAfterSeconds} segundos.`,
    };
  }

  const parsed = registerClientSchema.safeParse({
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: "Corrige los campos señalados en el formulario.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const supabase = await createClient();

  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: {
        full_name: parsed.data.fullName,
      },
      emailRedirectTo: `${appUrl}/auth/confirm`,
    },
  });

  if (error) {
    return {
      ok: false,
      error:
        "No fue posible completar el registro. Verifica el correo ingresado o intenta más tarde.",
    };
  }

  if (data.session) {
    revalidatePath("/", "layout");
    redirect("/tickets");
  }

  return {
    ok: true,
    requiresEmailVerification: true,
    message:
      "Cuenta creada con rol Cliente. Te enviamos un enlace de verificación a tu correo electrónico para activar tu acceso.",
  };
}

export async function requestPasswordRecoveryAction(
  formData: FormData
): Promise<AuthActionResult> {
  if (!(await verifySameOriginRequest())) {
    return {
      ok: false,
      error: "Solicitud rechazada por verificación de origen (CSRF).",
    };
  }

  const clientIp = await getClientIdentifier();
  const rl = checkRateLimit({
    key: `auth:recover:${clientIp}`,
    limit: 4,
    windowMs: 15 * 60 * 1000,
  });

  if (!rl.allowed) {
    return {
      ok: false,
      error: `Has solicitado demasiados enlaces. Espera ${rl.retryAfterSeconds} segundos.`,
    };
  }

  const parsed = passwordRecoverySchema.safeParse({
    email: formData.get("email"),
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: "Ingresa un correo electrónico válido.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const supabase = await createClient();

  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${appUrl}/auth/confirm?next=/actualizar-clave`,
  });

  return {
    ok: true,
    message:
      "Si el correo electrónico está asociado a una cuenta activa, recibirás instrucciones para restablecer tu contraseña en los próximos minutos.",
  };
}

export async function updatePasswordAction(
  formData: FormData
): Promise<AuthActionResult> {
  if (!(await verifySameOriginRequest())) {
    return {
      ok: false,
      error: "Solicitud rechazada por verificación de origen (CSRF).",
    };
  }

  const parsed = passwordUpdateSchema.safeParse({
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: "La nueva contraseña no cumple los requisitos de seguridad.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      ok: false,
      error:
        "Tu sesión de recuperación expiró. Solicita un nuevo enlace de restablecimiento.",
    };
  }

  const rl = await checkDistributedRateLimit({
    supabase,
    fallbackKey: `auth:password:${user.id}`,
    actionKey: "auth:password_update",
    limit: 6,
    windowSeconds: 15 * 60,
  });
  if (!rl.allowed) {
    return {
      ok: false,
      error: `Has intentado cambiar la contraseña demasiadas veces. Espera ${rl.retryAfterSeconds} segundos.`,
    };
  }

  // If currentPassword is supplied (authenticated rotation from /seguridad), verify it first
  const rawCurrentPassword = formData.get("currentPassword");
  if (typeof rawCurrentPassword === "string" && rawCurrentPassword.length > 0 && user.email) {
    const { error: verifyErr } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: rawCurrentPassword,
    });
    if (verifyErr) {
      return {
        ok: false,
        error: "La contraseña actual ingresada es incorrecta.",
      };
    }
  }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });

  if (error) {
    return {
      ok: false,
      error:
        "No fue posible actualizar la contraseña. Asegúrate de elegir una clave distinta a la anterior.",
    };
  }

  return {
    ok: true,
    message: "Tu contraseña ha sido actualizada de forma segura.",
  };
}

export async function verifyMfaChallengeAction(
  formData: FormData
): Promise<AuthActionResult> {
  if (!(await verifySameOriginRequest())) {
    return {
      ok: false,
      error: "Solicitud rechazada por verificación de origen (CSRF).",
    };
  }

  const clientIp = await getClientIdentifier();
  const rl = checkRateLimit({
    key: `auth:mfa:${clientIp}`,
    limit: 8,
    windowMs: 5 * 60 * 1000,
  });

  if (!rl.allowed) {
    return {
      ok: false,
      error: `Demasiados intentos de código TOTP. Espera ${rl.retryAfterSeconds} segundos.`,
    };
  }

  const parsed = totpCodeSchema.safeParse({
    factorId: formData.get("factorId"),
    code: formData.get("code"),
    next: formData.get("next") ?? undefined,
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: "Ingresa un código TOTP válido de 6 dígitos.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.mfa.challengeAndVerify({
    factorId: parsed.data.factorId,
    code: parsed.data.code,
  });

  if (error) {
    return {
      ok: false,
      error: "El código de verificación es incorrecto o ha expirado.",
    };
  }

  const safeNext = sanitizeRedirectPath(parsed.data.next, "/");
  revalidatePath("/", "layout");
  redirect(safeNext);
}
