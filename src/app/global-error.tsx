"use client";

import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";
import { ShieldAlert } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_SENTRY_DSN) {
      Sentry.captureException(error);
    }
  }, [error]);

  return (
    <html lang="es" className="dark">
      <body className="min-h-screen bg-[#090909] text-[#F2F2F2] flex items-center justify-center p-6">
        <div className="glass-panel max-w-md w-full rounded-[24px] p-8 text-center space-y-4">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-[#FF3030]/15 border border-[#FF3030]/35 flex items-center justify-center text-[#FF3030]">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-semibold">
            Ocurrió un error inesperado en la plataforma
          </h1>
          <p className="text-sm text-[#A3A3A3]">
            El incidente ha sido registrado de forma segura. Puedes reintentar
            la operación sin perder tu sesión.
          </p>
          <button
            type="button"
            onClick={() => reset()}
            className="h-10 px-5 rounded-[12px] bg-[#FF5A00] text-[#090909] font-semibold text-sm hover:bg-[#FF6E1F] transition-colors cursor-pointer"
          >
            Reintentar
          </button>
        </div>
      </body>
    </html>
  );
}
