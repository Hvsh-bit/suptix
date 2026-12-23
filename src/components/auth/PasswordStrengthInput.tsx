"use client";

import { useId, useState } from "react";
import { Check, Eye, EyeOff, Lock } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  evaluatePassword,
  PASSWORD_RULES,
} from "@/lib/validations/password-rules";

interface PasswordStrengthInputProps {
  name?: string;
  label?: string;
  placeholder?: string;
  autoComplete?: string;
  required?: boolean;
  disabled?: boolean;
  /** Error devuelto por la validación Zod del servidor. */
  error?: string;
  /** Visibilidad controlada (opcional) para sincronizar con "Confirmar contraseña". */
  visible?: boolean;
  onVisibleChange?: (visible: boolean) => void;
}

const MAX_SCORE = PASSWORD_RULES.length;

function getStrength(score: number) {
  if (score === 0)
    return { text: "Sin ingresar", color: "#777777", textClass: "text-[#8A8A8A]" };
  if (score <= 2)
    return { text: "Débil", color: "#FF3030", textClass: "text-[#FF7A7A]" };
  if (score < MAX_SCORE)
    return { text: "Media", color: "#FF5A00", textClass: "text-[#FF8C52]" };
  return { text: "Segura", color: "#B7F000", textClass: "text-[#CBFA48]" };
}

/**
 * Campo de contraseña con barra de nivel de seguridad (basado en Origin UI / shadcn).
 * Las reglas provienen de `password-rules.ts`, las mismas que aplica Zod en el servidor.
 */
export function PasswordStrengthInput({
  name = "password",
  label = "Contraseña",
  placeholder = "Crea una contraseña segura",
  autoComplete = "new-password",
  required,
  disabled,
  error,
  visible,
  onVisibleChange,
}: PasswordStrengthInputProps) {
  const id = useId();
  const [password, setPassword] = useState("");
  const [internalVisible, setInternalVisible] = useState(false);

  const isVisible = visible ?? internalVisible;
  const toggleVisibility = () => {
    const next = !isVisible;
    if (onVisibleChange) onVisibleChange(next);
    else setInternalVisible(next);
  };

  const { checks, score } = evaluatePassword(password);
  const strength = getStrength(score);
  const showInvalid = Boolean(error) || (password.length > 0 && score < MAX_SCORE);

  return (
    <div className="flex w-full flex-col gap-1.5">
      <Label
        htmlFor={id}
        className="flex items-center gap-1 text-xs tracking-wide text-[#D4D4D4]"
      >
        <span>{label}</span>
        {required && (
          <span className="text-[#FF5A00]" aria-hidden="true">
            *
          </span>
        )}
      </Label>

      <div className="relative flex items-center">
        <span className="pointer-events-none absolute left-3.5 flex items-center text-[#777777]">
          <Lock className="h-4 w-4" aria-hidden="true" />
        </span>
        <Input
          id={id}
          name={name}
          className={cn(
            "h-11 rounded-[12px] border-white/12 bg-[#121212]/90 pl-10 pr-11 text-[#F2F2F2] placeholder:text-[#777777] hover:border-white/22 focus-visible:border-[#FF5A00]",
            error && "border-[#FF3030]/75 focus-visible:border-[#FF3030]",
          )}
          placeholder={placeholder}
          type={isVisible ? "text" : "password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete={autoComplete}
          required={required}
          disabled={disabled}
          maxLength={128}
          aria-invalid={showInvalid}
          aria-describedby={`${id}-strength`}
        />
        <button
          className="absolute right-1.5 flex h-8 w-8 cursor-pointer items-center justify-center rounded-[10px] text-[#777777] transition-colors hover:bg-white/5 hover:text-[#F2F2F2] focus-visible:outline-2 focus-visible:outline-[#FF5A00] disabled:pointer-events-none disabled:opacity-50"
          type="button"
          onClick={toggleVisibility}
          disabled={disabled}
          aria-label={isVisible ? "Ocultar contraseña" : "Mostrar contraseña"}
          aria-pressed={isVisible}
          aria-controls={id}
        >
          {isVisible ? (
            <EyeOff size={16} strokeWidth={2} aria-hidden="true" />
          ) : (
            <Eye size={16} strokeWidth={2} aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Barra de nivel de seguridad: un segmento por requisito */}
      <div className="mt-1.5 flex items-center gap-3">
        <div
          className="flex flex-1 gap-1"
          role="progressbar"
          aria-valuenow={score}
          aria-valuemin={0}
          aria-valuemax={MAX_SCORE}
          aria-label="Nivel de seguridad de la contraseña"
        >
          {PASSWORD_RULES.map((rule, index) => (
            <span
              key={rule.id}
              className="h-1.5 flex-1 rounded-full transition-colors duration-300"
              style={{
                backgroundColor:
                  index < score ? strength.color : "rgba(242,242,242,0.1)",
                boxShadow:
                  index < score ? `0 0 8px ${strength.color}66` : "none",
              }}
            />
          ))}
        </div>
        <span
          id={`${id}-strength`}
          className={cn("min-w-[86px] text-right text-[11px] font-semibold", strength.textClass)}
        >
          Seguridad: {strength.text}
        </span>
      </div>

      {/* Requisitos compactos (texto + ícono, no solo color) */}
      <ul className="mt-1 flex flex-wrap gap-1.5" aria-label="Requisitos de la contraseña">
        {checks.map((req) => (
          <li
            key={req.id}
            title={req.label}
            className={cn(
              "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] transition-colors",
              req.met
                ? "border-[#B7F000]/35 bg-[#B7F000]/10 text-[#CBFA48]"
                : "border-white/10 bg-white/[0.03] text-[#8A8A8A]",
            )}
          >
            {req.met ? (
              <Check className="h-3 w-3" aria-hidden="true" />
            ) : (
              <span className="h-1.5 w-1.5 rounded-full bg-current opacity-60" aria-hidden="true" />
            )}
            <span>{req.short}</span>
            <span className="sr-only">
              {req.met ? "(cumplido)" : "(pendiente)"}
            </span>
          </li>
        ))}
      </ul>

      {error && (
        <p role="alert" className="text-xs text-[#FF7A7A]">
          {error}
        </p>
      )}
    </div>
  );
}
