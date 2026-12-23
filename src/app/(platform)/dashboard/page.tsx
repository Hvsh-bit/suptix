import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  FolderKanban,
  PlusCircle,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import {
  formatTicketCode,
  PRIORITY_META,
  ROLE_META,
  TICKET_CATEGORIES,
  TICKET_STATUS_META,
} from "@/lib/constants";
import { formatDateTime } from "@/lib/date";
import { SLA_HOURS_BY_PRIORITY } from "@/lib/sla";
import { requireAuthenticatedContext } from "@/services/auth.service";
import { getDashboardData } from "@/services/tickets.service";
import { AuditTimeline } from "@/components/tickets/AuditTimeline";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { TicketTrendChart } from "@/components/ui/ticket-trend-chart";

export const metadata: Metadata = {
  title: "Resumen Operativo",
};

export default async function DashboardPage() {
  const ctx = await requireAuthenticatedContext();
  const { counts, slaSummary, trendRanges, recentTickets, recentAudit } =
    await getDashboardData();

  const totalForRatio = Math.max(1, counts.total);
  const pctPending = Math.round((counts.pendiente / totalForRatio) * 100);
  const pctReview = Math.round((counts.en_revision / totalForRatio) * 100);
  const pctCompleted = Math.round((counts.completado / totalForRatio) * 100);

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#FF5A00]">
            {ROLE_META[ctx.profile.role].label}
            {ctx.team ? ` · ${ctx.team.name}` : ""}
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-[#F2F2F2] tracking-tight">
            Panel de Control de Tickets
          </h1>
          <p className="mt-1 text-sm text-[#8A8A8A]">
            Resumen en tiempo real de tus solicitudes y estado de atención.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link href="/tickets">
            <Button variant="outlined">Ver todos los tickets</Button>
          </Link>
          <Link href="/tickets/nuevo">
            <Button
              variant="filled"
              leftIcon={<PlusCircle className="h-4 w-4" />}
            >
              Crear ticket
            </Button>
          </Link>
        </div>
      </div>

      {/* Security Recommendation Banner for Supervisors & Admins without MFA */}
      {ctx.mfa.shouldEnrollMfa && (
        <div className="glass-panel rounded-[20px] p-4 sm:p-5 border border-[#FF5A00]/40 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="h-10 w-10 rounded-[12px] bg-[#FF5A00]/16 text-[#FF5A00] flex items-center justify-center shrink-0">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#F2F2F2]">
                Protege tu cuenta con verificación en dos pasos
              </h2>
              <p className="mt-0.5 text-xs text-[#A3A3A3]">
                Las cuentas de Supervisor y Administrador deben activar la
                verificación en dos pasos para mayor protección.
              </p>
            </div>
          </div>
          <Link href="/seguridad">
            <Button variant="tonal" size="sm">
              Configurar TOTP ahora
            </Button>
          </Link>
        </div>
      )}

      {/* KPI Cards — Strictly matching the 3 Ticket States + Total */}
      <section
        aria-label="Indicadores por estado"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        <Card className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#8A8A8A]">
              Tickets autorizados
            </span>
            <FolderKanban className="h-4 w-4 text-[#777777]" />
          </div>
          <p className="text-3xl font-semibold text-[#F2F2F2] font-mono">
            {counts.total}
          </p>
          {(ctx.profile.role === "supervisor" ||
            ctx.profile.role === "administrador") && (
            <p className="text-xs text-[#A3A3A3] flex items-center gap-1.5">
              <UserCheck className="h-3.5 w-3.5 text-[#FF5A00]" />
              <span>{counts.unassigned} sin responsable asignado</span>
            </p>
          )}
        </Card>

        <Link href="/tickets?status=pendiente" className="block">
          <Card variant="interactive" className="space-y-3 h-full">
            <div className="flex items-center justify-between">
              <StatusBadge status="pendiente" size="sm" />
              <span className="text-xs font-mono text-[#777777]">
                {counts.total > 0 ? `${pctPending}%` : "0%"}
              </span>
            </div>
            <p className="text-3xl font-semibold text-[#F2F2F2] font-mono">
              {counts.pendiente}
            </p>
            <p className="text-xs text-[#777777]">
              {TICKET_STATUS_META.pendiente.description}
            </p>
          </Card>
        </Link>

        <Link href="/tickets?status=en_revision" className="block">
          <Card variant="interactive" className="space-y-3 h-full">
            <div className="flex items-center justify-between">
              <StatusBadge status="en_revision" size="sm" />
              <span className="text-xs font-mono text-[#777777]">
                {counts.total > 0 ? `${pctReview}%` : "0%"}
              </span>
            </div>
            <p className="text-3xl font-semibold text-[#F2F2F2] font-mono">
              {counts.en_revision}
            </p>
            <p className="text-xs text-[#777777]">
              {TICKET_STATUS_META.en_revision.description}
            </p>
          </Card>
        </Link>

        <Link href="/tickets?status=completado" className="block">
          <Card variant="interactive" className="space-y-3 h-full">
            <div className="flex items-center justify-between">
              <StatusBadge status="completado" size="sm" />
              <span className="text-xs font-mono text-[#777777]">
                {counts.total > 0 ? `${pctCompleted}%` : "0%"}
              </span>
            </div>
            <p className="text-3xl font-semibold text-[#F2F2F2] font-mono">
              {counts.completado}
            </p>
            <p className="text-xs text-[#777777]">
              {TICKET_STATUS_META.completado.description}
            </p>
          </Card>
        </Link>
      </section>

      {/* Proportional Distribution Bar */}
      {counts.total > 0 && (
        <Card padding="sm" className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-[#D4D4D4]">
              Distribución operativa por estado
            </span>
            <div className="flex flex-wrap items-center gap-3">
              <StatusBadge status="pendiente" size="sm" />
              <StatusBadge status="en_revision" size="sm" />
              <StatusBadge status="completado" size="sm" />
            </div>
          </div>
          <div className="h-2.5 w-full rounded-full bg-white/5 overflow-hidden flex">
            {counts.pendiente > 0 && (
              <div
                style={{ width: `${(counts.pendiente / counts.total) * 100}%` }}
                className="bg-[#FF3030] transition-all duration-300"
                title={`Pendiente: ${counts.pendiente}`}
              />
            )}
            {counts.en_revision > 0 && (
              <div
                style={{
                  width: `${(counts.en_revision / counts.total) * 100}%`,
                }}
                className="bg-[#FF5A00] transition-all duration-300"
                title={`En revisión: ${counts.en_revision}`}
              />
            )}
            {counts.completado > 0 && (
              <div
                style={{
                  width: `${(counts.completado / counts.total) * 100}%`,
                }}
                className="bg-[#B7F000] transition-all duration-300"
                title={`Completado: ${counts.completado}`}
              />
            )}
          </div>
        </Card>
      )}

      {/* Analytics Trend Chart + SLA Health Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <TicketTrendChart ranges={trendRanges} className="lg:col-span-8" />

        <Card className="lg:col-span-4 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-[#FF5A00]" aria-hidden="true" />
                <h2 className="text-base font-semibold text-[#F2F2F2]">
                  Control de SLA
                </h2>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#B7F000]/30 bg-[#B7F000]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#CBFA48] tabular-nums">
                <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                {slaSummary.compliancePct !== null
                  ? `${slaSummary.compliancePct}%`
                  : "Sin cierres"}
              </span>
            </div>

            <p className="text-xs text-[#8A8A8A]">
              Seguimiento automático de plazos según prioridad del ticket.
            </p>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <div className="rounded-[14px] border border-[#FF3030]/30 bg-[#FF3030]/[0.08] p-3">
                <span className="flex items-center gap-1.5 text-[11px] font-medium text-[#FF7A7A]">
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Vencidos</span>
                </span>
                <p className="mt-1.5 font-mono text-2xl font-semibold text-[#F2F2F2] tabular-nums">
                  {slaSummary.breachedOpen}
                </p>
              </div>

              <div className="rounded-[14px] border border-[#FF5A00]/30 bg-[#FF5A00]/[0.08] p-3">
                <span className="flex items-center gap-1.5 text-[11px] font-medium text-[#FF8C52]">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Por vencer</span>
                </span>
                <p className="mt-1.5 font-mono text-2xl font-semibold text-[#F2F2F2] tabular-nums">
                  {slaSummary.atRiskOpen}
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2 border-t border-white/[0.08] pt-3">
            <p className="text-[11px] font-medium text-[#A3A3A3]">
              Objetivos por prioridad
            </p>
            <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px]">
              {(["critica", "alta", "media", "baja"] as const).map((p) => (
                <div
                  key={p}
                  className="flex items-center justify-between text-[#8A8A8A]"
                >
                  <span>{PRIORITY_META[p].label}</span>
                  <span className="font-mono text-[#D4D4D4]">
                    {SLA_HOURS_BY_PRIORITY[p]} h
                  </span>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>

      {/* Main Two-Column Grid: Recent Tickets + Audit Trail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-[#F2F2F2]">
                Tickets recientes
              </h2>
              <p className="text-xs text-[#777777]">
                Últimas solicitudes creadas o actualizadas.
              </p>
            </div>
            <Link
              href="/tickets"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#FF5A00] hover:underline"
            >
              <span>Ir al listado</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {recentTickets.length === 0 ? (
            <div className="rounded-[16px] border border-dashed border-white/10 p-8 text-center space-y-3">
              <p className="text-sm text-[#A3A3A3]">
                No hay tickets visibles para tu cuenta en este momento.
              </p>
              <Link href="/tickets/nuevo">
                <Button variant="tonal" size="sm">
                  Registrar primer ticket
                </Button>
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {recentTickets.map((ticket) => {
                const categoryLabel =
                  TICKET_CATEGORIES.find((c) => c.value === ticket.category)
                    ?.label ?? ticket.category;
                const statusMeta = TICKET_STATUS_META[ticket.status];
                return (
                  <Link
                    key={ticket.id}
                    href={`/tickets/${ticket.id}`}
                    className="relative flex min-h-[168px] flex-col justify-between rounded-[16px] border border-white/8 bg-[#121212]/80 p-4 group hover:border-[#FF5A00]/40 hover:bg-[#191919] transition-all overflow-hidden"
                  >
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-4 top-0 h-[2px] rounded-b-full opacity-80"
                      style={{ backgroundColor: statusMeta.hex }}
                    />
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs text-[#FF5A00] font-semibold">
                        {formatTicketCode(ticket.ticket_number)}
                      </span>
                      <StatusBadge status={ticket.status} size="sm" />
                    </div>

                    <div className="my-3 space-y-1">
                      <p className="line-clamp-2 text-sm font-semibold text-[#F2F2F2] group-hover:text-[#FF8C52] transition-colors">
                        {ticket.title}
                      </p>
                      <p className="line-clamp-1 text-xs text-[#8A8A8A]">
                        {ticket.description}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-white/8 pt-2.5 text-[11px] text-[#8A8A8A]">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className={`inline-flex shrink-0 items-center px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                            PRIORITY_META[ticket.priority].badgeClass
                          }`}
                        >
                          {PRIORITY_META[ticket.priority].label}
                        </span>
                        <span className="truncate">{categoryLabel}</span>
                      </div>
                      <span className="shrink-0 text-[#777777]">
                        {formatDateTime(ticket.updated_at)}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </Card>

        <Card className="lg:col-span-5 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-[#F2F2F2]">
              Trazabilidad reciente
            </h2>
            <p className="text-xs text-[#777777]">
              Registro inmutable de acciones y transiciones de estado.
            </p>
          </div>
          <AuditTimeline logs={recentAudit} showTicketLink />
        </Card>
      </div>
    </div>
  );
}
