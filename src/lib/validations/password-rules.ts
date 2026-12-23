/**
 * Fuente única de reglas de contraseña.
 * La usan tanto la validación Zod del servidor como el indicador visual del cliente,
 * para que la UI nunca muestre "segura" una clave que el servidor rechazaría.
 */
export interface PasswordRule {
  id: string;
  regex: RegExp;
  /** Texto corto mostrado en la checklist del indicador. */
  label: string;
  /** Etiqueta compacta para chips. */
  short: string;
  /** Mensaje de error de validación Zod. */
  message: string;
}

export const PASSWORD_MIN_LENGTH = 10;

export const PASSWORD_RULES: readonly PasswordRule[] = [
  {
    id: "length",
    regex: new RegExp(`^.{${PASSWORD_MIN_LENGTH},}$`, "s"),
    label: `Al menos ${PASSWORD_MIN_LENGTH} caracteres`,
    short: `${PASSWORD_MIN_LENGTH}+ caracteres`,
    message: `La contraseña debe tener al menos ${PASSWORD_MIN_LENGTH} caracteres.`,
  },
  {
    id: "uppercase",
    regex: /[A-Z]/,
    label: "Al menos 1 letra mayúscula",
    short: "Mayúscula",
    message: "Incluye al menos una letra mayúscula.",
  },
  {
    id: "lowercase",
    regex: /[a-z]/,
    label: "Al menos 1 letra minúscula",
    short: "Minúscula",
    message: "Incluye al menos una letra minúscula.",
  },
  {
    id: "number",
    regex: /[0-9]/,
    label: "Al menos 1 número",
    short: "Número",
    message: "Incluye al menos un número.",
  },
  {
    id: "symbol",
    regex: /[^A-Za-z0-9]/,
    label: "Al menos 1 símbolo (ej. !@#$%&*)",
    short: "Símbolo",
    message: "Incluye al menos un carácter especial (ej. !@#$%&*).",
  },
];

export function evaluatePassword(password: string) {
  const checks = PASSWORD_RULES.map((rule) => ({
    id: rule.id,
    label: rule.label,
    short: rule.short,
    met: rule.regex.test(password),
  }));
  return { checks, score: checks.filter((c) => c.met).length };
}
