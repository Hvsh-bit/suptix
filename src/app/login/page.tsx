import type { Metadata } from "next";
import { LoginGlassCard } from "@/components/auth/LoginGlassCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { sanitizeRedirectPath } from "@/lib/security/csrf";

export const metadata: Metadata = {
  title: "Acceso Seguro",
};

const ERROR_MESSAGES: Record<string, string> = {
  enlace_invalido:
    "El enlace de verificación o recuperación expiró o ya fue utilizado.",
  cuenta_desactivada:
    "Tu cuenta se encuentra desactivada. Contacta al administrador.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const params = await searchParams;
  const safeNext = sanitizeRedirectPath(params.next, "");
  const initialError = params.error ? ERROR_MESSAGES[params.error] : undefined;

  return (
    <main className="relative min-h-screen bg-[#090909] text-[#F2F2F2] flex items-center justify-center p-4 sm:p-8 overflow-hidden">
      {/* Subtle Neon Orange & Obsidian Ambient Lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-[-12%] right-[-8%] h-[420px] w-[420px] rounded-full bg-[#FF5A00]/14 blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-[-15%] left-[-10%] h-[360px] w-[360px] rounded-full bg-[#FF5A00]/8 blur-[130px]"
      />

      <div className="relative z-10 w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        {/* Left Visual Identity Column */}
        <section className="hidden lg:flex lg:col-span-6 flex-col gap-6 pr-4">
          <h2 className="text-3xl xl:text-4xl font-semibold tracking-tight text-[#F2F2F2] leading-tight">
            Control total de incidencias con{" "}
            <span className="text-[#FF5A00]">trazabilidad y seguridad</span> de
            extremo a extremo.
          </h2>

          <p className="text-sm text-[#A3A3A3] leading-relaxed">
            Registra solicitudes, haz seguimiento en tiempo real y mantén el
            historial completo de cada caso con acceso privado por usuario.
          </p>

          {/* Real 3-State Visual Standard Preview */}
          <div className="glass-subtle rounded-[20px] p-5 space-y-3">
            <p className="text-xs font-medium uppercase tracking-wider text-[#777777]">
              Estados de atención
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <StatusBadge status="pendiente" />
              <span className="text-[#777777] text-xs">→</span>
              <StatusBadge status="en_revision" />
              <span className="text-[#777777] text-xs">→</span>
              <StatusBadge status="completado" />
            </div>
          </div>
        </section>

        {/* Right Glassmorphism Login Card */}
        <section className="lg:col-span-6 flex justify-center lg:justify-end">
          <LoginGlassCard nextPath={safeNext} initialError={initialError} />
        </section>
      </div>
    </main>
  );
}
