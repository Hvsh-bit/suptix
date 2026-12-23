"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { AlertCircle, ArrowLeft, CheckCircle2, Mail } from "lucide-react";
import {
  requestPasswordRecoveryAction,
  type AuthActionResult,
} from "@/actions/auth.actions";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";

export default function RecuperarClavePage() {
  const [result, setResult] = useState<AuthActionResult | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    setResult(null);
    startTransition(async () => {
      const res = await requestPasswordRecoveryAction(formData);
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
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A3A3A3] hover:text-[#FF5A00] transition-colors mb-4"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Volver al inicio de sesión
          </Link>
          <h1 className="text-xl font-semibold text-[#F2F2F2]">
            Recuperar contraseña
          </h1>
          <p className="mt-1.5 text-sm text-[#A3A3A3]">
            Ingresa tu correo registrado y te enviaremos un enlace temporal
            firmado para restablecer tu clave.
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

        {result?.ok && result.message && (
          <div
            role="status"
            className="rounded-[14px] border border-[#B7F000]/40 bg-[#B7F000]/10 px-4 py-3 text-xs text-[#D3FA6E] flex items-start gap-2.5"
          >
            <CheckCircle2 className="h-4 w-4 text-[#B7F000] shrink-0 mt-0.5" />
            <span>{result.message}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <TextField
            name="email"
            type="email"
            label="Correo electrónico"
            placeholder="usuario@empresa.cl"
            required
            disabled={isPending}
            leadingIcon={<Mail className="h-4 w-4" />}
            error={result?.fieldErrors?.email}
          />
          <Button
            type="submit"
            variant="filled"
            size="lg"
            loading={isPending}
            className="w-full"
          >
            Enviar enlace de recuperación
          </Button>
        </form>
      </div>
    </main>
  );
}
