"use client";

import React, { useState, useTransition } from "react";
import { AlertCircle, ShieldCheck } from "lucide-react";
import {
  verifyMfaChallengeAction,
  type AuthActionResult,
} from "@/actions/auth.actions";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";

interface MfaVerifyFormProps {
  factorId: string;
  friendlyName?: string;
  nextPath: string;
}

export function MfaVerifyForm({
  factorId,
  friendlyName,
  nextPath,
}: MfaVerifyFormProps) {
  const [result, setResult] = useState<AuthActionResult | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    setResult(null);
    startTransition(async () => {
      const res = await verifyMfaChallengeAction(formData);
      if (res) setResult(res);
    });
  }

  return (
    <div className="glass-panel w-full max-w-md rounded-[28px] p-7 sm:p-8 space-y-6">
      <div className="flex items-center gap-3.5">
        <div className="h-11 w-11 rounded-[14px] bg-[#FF5A00]/16 border border-[#FF5A00]/40 text-[#FF5A00] flex items-center justify-center shrink-0">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#FF5A00]">
            Verificación en dos pasos
          </p>
          <h1 className="text-lg font-semibold text-[#F2F2F2]">
            Autenticación de dos factores
          </h1>
        </div>
      </div>

      <p className="text-sm text-[#A3A3A3]">
        Ingresa el código temporal de 6 dígitos generado por tu aplicación
        autenticadora
        {friendlyName ? ` (${friendlyName})` : ""} para desbloquear tu sesión.
      </p>

      {result?.error && (
        <div
          role="alert"
          className="rounded-[14px] border border-[#FF3030]/40 bg-[#FF3030]/12 px-4 py-3 text-xs text-[#FF8E8E] flex items-start gap-2.5"
        >
          <AlertCircle className="h-4 w-4 text-[#FF3030] shrink-0 mt-0.5" />
          <span>{result.error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <input type="hidden" name="factorId" value={factorId} />
        <input type="hidden" name="next" value={nextPath} />

        <TextField
          name="code"
          label="Código TOTP de 6 dígitos"
          placeholder="000000"
          inputMode="numeric"
          pattern="[0-9]{6}"
          maxLength={6}
          autoComplete="one-time-code"
          autoFocus
          required
          disabled={isPending}
          error={result?.fieldErrors?.code}
        />

        <Button
          type="submit"
          variant="filled"
          size="lg"
          loading={isPending}
          className="w-full"
        >
          Verificar identidad
        </Button>
      </form>

      <form action="/auth/signout" method="post" className="pt-2 border-t border-white/10">
        <button
          type="submit"
          className="w-full text-center text-xs text-[#8A8A8A] hover:text-[#F2F2F2] transition-colors cursor-pointer"
        >
          Cancelar y cerrar sesión
        </button>
      </form>
    </div>
  );
}
