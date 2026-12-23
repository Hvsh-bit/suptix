"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, KeyRound } from "lucide-react";
import {
  updatePasswordAction,
  type AuthActionResult,
} from "@/actions/auth.actions";
import { PasswordStrengthInput } from "@/components/auth/PasswordStrengthInput";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";

export default function ActualizarClavePage() {
  const [result, setResult] = useState<AuthActionResult | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    setResult(null);
    startTransition(async () => {
      const res = await updatePasswordAction(formData);
      setResult(res);
    });
  }

  return (
    <main className="relative min-h-screen bg-[#090909] text-[#F2F2F2] flex items-center justify-center p-4 overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-[-10%] left-1/2 -translate-x-1/2 h-80 w-80 rounded-full bg-[#FF5A00]/14 blur-[120px]"
      />
      <div className="glass-panel w-full max-w-md rounded-[28px] p-7 sm:p-8 relative z-10 space-y-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#FF5A00]">
            Seguridad de cuenta
          </p>
          <h1 className="mt-1 text-xl font-semibold text-[#F2F2F2]">
            Establecer nueva contraseña
          </h1>
          <p className="mt-1.5 text-sm text-[#A3A3A3]">
            Define una clave robusta de al menos 10 caracteres con mayúsculas,
            minúsculas, números y símbolos.
          </p>
        </div>

        {result?.error && (
          <div
            role="alert"
            className="rounded-[14px] border border-[#FF3030]/40 bg-[#FF3030]/12 px-4 py-3 text-xs text-[#FF8E8E] flex items-start gap-2.5"
          >
            <AlertCircle className="h-4 w-4 text-[#FF3030] shrink-0 mt-0.5" />
            <span>{result.error}</span>
          </div>
        )}

        {result?.ok && result.message ? (
          <div className="space-y-4">
            <div
              role="status"
              className="rounded-[14px] border border-[#B7F000]/40 bg-[#B7F000]/10 px-4 py-3 text-xs text-[#D3FA6E] flex items-start gap-2.5"
            >
              <CheckCircle2 className="h-4 w-4 text-[#B7F000] shrink-0 mt-0.5" />
              <span>{result.message}</span>
            </div>
            <Link href="/" className="block">
              <Button variant="filled" size="lg" className="w-full">
                Ir a mi panel
              </Button>
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <PasswordStrengthInput
              name="password"
              label="Nueva contraseña"
              required
              disabled={isPending}
              error={result?.fieldErrors?.password}
            />
            <TextField
              name="confirmPassword"
              type="password"
              label="Confirmar nueva contraseña"
              placeholder="••••••••••••"
              autoComplete="new-password"
              required
              disabled={isPending}
              leadingIcon={<KeyRound className="h-4 w-4" />}
              error={result?.fieldErrors?.confirmPassword}
            />
            <Button
              type="submit"
              variant="filled"
              size="lg"
              loading={isPending}
              className="w-full"
            >
              Guardar contraseña
            </Button>
          </form>
        )}
      </div>
    </main>
  );
}
