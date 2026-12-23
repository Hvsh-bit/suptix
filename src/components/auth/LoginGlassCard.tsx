"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  User,
} from "lucide-react";
import {
  loginAction,
  registerClientAction,
  type AuthActionResult,
} from "@/actions/auth.actions";
import { PasswordStrengthInput } from "@/components/auth/PasswordStrengthInput";
import { Button } from "@/components/ui/Button";
import { SuptixLogo } from "@/components/ui/SuptixLogo";
import { Tabs } from "@/components/ui/Tabs";
import { TextField } from "@/components/ui/TextField";

interface LoginGlassCardProps {
  nextPath?: string;
  initialError?: string;
}

export function LoginGlassCard({
  nextPath = "",
  initialError,
}: LoginGlassCardProps) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [showPassword, setShowPassword] = useState(false);
  const [result, setResult] = useState<AuthActionResult | null>(
    initialError ? { ok: false, error: initialError } : null
  );
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    setResult(null);

    startTransition(async () => {
      const response =
        mode === "login"
          ? await loginAction(formData)
          : await registerClientAction(formData);
      if (response) {
        setResult(response);
      }
    });
  }

  return (
    <div className="w-full max-w-[440px]">
      <div className="glass-panel rounded-[28px] p-7 sm:p-8 relative overflow-hidden">
        {/* Subtle top neon rim highlight */}
        <div
          aria-hidden="true"
          className="absolute -top-24 left-1/2 -translate-x-1/2 h-44 w-72 rounded-full bg-[#FF5A00]/22 blur-3xl pointer-events-none"
        />

        {/* Brand Header */}
        <div className="relative flex items-center gap-3.5 mb-6">
          <SuptixLogo size="lg" />
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#FF5A00]">
              SUPTIX
            </p>
            <h1 className="text-xl font-semibold text-[#F2F2F2] tracking-tight">
              Gestión Segura de Tickets
            </h1>
          </div>
        </div>

        <Tabs
          ariaLabel="Modo de acceso"
          activeTab={mode}
          onChange={(tab) => {
            setMode(tab);
            setResult(null);
          }}
          tabs={[
            { id: "login", label: "Iniciar sesión" },
            { id: "register", label: "Crear cuenta cliente" },
          ]}
          className="mb-6"
        />

        {result?.error && (
          <div
            role="alert"
            className="mb-5 rounded-[14px] border border-[#FF3030]/40 bg-[#FF3030]/12 px-4 py-3 text-xs text-[#FF8E8E] flex items-start gap-2.5"
          >
            <AlertCircle className="h-4 w-4 text-[#FF3030] shrink-0 mt-0.5" />
            <span>{result.error}</span>
          </div>
        )}

        {result?.ok && result.message && (
          <div
            role="status"
            className="mb-5 rounded-[14px] border border-[#B7F000]/40 bg-[#B7F000]/10 px-4 py-3 text-xs text-[#D3FA6E] flex items-start gap-2.5"
          >
            <CheckCircle2 className="h-4 w-4 text-[#B7F000] shrink-0 mt-0.5" />
            <span>{result.message}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {nextPath && <input type="hidden" name="next" value={nextPath} />}

          {mode === "register" && (
            <TextField
              name="fullName"
              label="Nombre completo"
              placeholder="Ej. Camila Rojas"
              autoComplete="name"
              required
              disabled={isPending}
              leadingIcon={<User className="h-4 w-4" />}
              error={result?.fieldErrors?.fullName}
            />
          )}

          <TextField
            name="email"
            type="email"
            label="Correo electrónico"
            placeholder="usuario@empresa.cl"
            autoComplete="email"
            required
            disabled={isPending}
            leadingIcon={<Mail className="h-4 w-4" />}
            error={result?.fieldErrors?.email}
          />

          {mode === "register" ? (
            <PasswordStrengthInput
              name="password"
              label="Contraseña"
              required
              disabled={isPending}
              error={result?.fieldErrors?.password}
              visible={showPassword}
              onVisibleChange={setShowPassword}
            />
          ) : (
          <TextField
            name="password"
            type={showPassword ? "text" : "password"}
            label="Contraseña"
            placeholder="••••••••••••"
            autoComplete="current-password"
            required
            disabled={isPending}
            leadingIcon={<Lock className="h-4 w-4" />}
            error={result?.fieldErrors?.password}
            trailingSlot={
              <button
                type="button"
                aria-label={
                  showPassword
                    ? "Ocultar contraseña"
                    : "Mostrar contraseña"
                }
                onClick={() => setShowPassword((prev) => !prev)}
                className="p-1 text-[#777777] hover:text-[#F2F2F2] transition-colors cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            }
          />
          )}

          {mode === "register" && (
            <TextField
              name="confirmPassword"
              type={showPassword ? "text" : "password"}
              label="Confirmar contraseña"
              placeholder="Repite tu contraseña"
              autoComplete="new-password"
              required
              disabled={isPending}
              leadingIcon={<KeyRound className="h-4 w-4" />}
              error={result?.fieldErrors?.confirmPassword}
            />
          )}

          {mode === "login" && (
            <div className="flex items-center justify-end">
              <Link
                href="/recuperar-clave"
                className="text-xs font-medium text-[#A3A3A3] hover:text-[#FF5A00] transition-colors"
              >
                ¿Olvidaste tu contraseña?
              </Link>
            </div>
          )}

          <Button
            type="submit"
            variant="filled"
            size="lg"
            loading={isPending}
            className="w-full mt-2"
          >
            {mode === "login" ? "Acceder a la plataforma" : "Registrar cuenta"}
          </Button>
        </form>
      </div>
    </div>
  );
}
