"use client";

import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";
import Link from "next/link";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/Button";

export default function PlatformError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4 py-12">
      <div className="glass-panel max-w-md w-full rounded-[22px] border border-white/10 p-7 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#FF3030]/35 bg-[#FF3030]/12 text-[#FF7A7A]">
          <AlertTriangle className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="text-lg font-semibold text-[#F2F2F2]">
          No pudimos cargar esta vista
        </h2>
        <p className="mt-2 text-sm text-[#A3A3A3]">
          Ocurrió un inconveniente temporal al consultar los datos. Tus cambios
          guardados siguen intactos.
        </p>
        {error.digest && (
          <p className="mt-3 font-mono text-[11px] text-[#777777]">
            Referencia: {error.digest}
          </p>
        )}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          <Button
            type="button"
            variant="filled"
            size="sm"
            onClick={() => reset()}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Reintentar
          </Button>
          <Link href="/dashboard">
            <Button type="button" variant="outlined" size="sm">
              Ir al resumen
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
