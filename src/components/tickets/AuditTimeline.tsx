import Link from "next/link";
import { Clock, Shield } from "lucide-react";
import {
  AUDIT_ACTION_LABELS,
  formatTicketCode,
  ROLE_META,
  TICKET_STATUSES,
} from "@/lib/constants";
import { formatDateTime } from "@/lib/date";
import type { AppRole, TicketStatus } from "@/types/database.types";
import type { AuditLogWithRelations } from "@/services/tickets.service";
import { StatusBadge } from "@/components/ui/StatusBadge";

function isTicketStatus(val: unknown): val is TicketStatus {
  return (
    typeof val === "string" &&
    (TICKET_STATUSES as readonly string[]).includes(val)
  );
}

function isAppRole(val: unknown): val is AppRole {
  return (
    typeof val === "string" &&
    ["cliente", "agente", "supervisor", "administrador"].includes(val)
  );
}

export function AuditTimeline({
  logs,
  emptyMessage = "Aún no existen eventos registrados en auditoría.",
  showTicketLink = false,
}: {
  logs: AuditLogWithRelations[];
  emptyMessage?: string;
  showTicketLink?: boolean;
}) {
  if (logs.length === 0) {
    return (
      <div className="rounded-[16px] border border-dashed border-white/10 p-6 text-center text-xs text-[#777777]">
        {emptyMessage}
      </div>
    );
  }

  return (
    <ol className="relative border-l border-white/10 ml-3 space-y-5">
      {logs.map((log) => {
        const details = (log.details ?? {}) as Record<string, unknown>;
        const prevStatus = details.previous_status;
        const nextStatus = details.new_status;
        const prevRole = details.previous_role;
        const nextRole = details.new_role;
        const attachmentFile = details.file_name;

        return (
          <li key={log.id} className="ml-5">
            <span
              aria-hidden="true"
              className="absolute -left-[5px] mt-1.5 h-2.5 w-2.5 rounded-full bg-[#FF5A00] ring-4 ring-[#171717]"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-[#F2F2F2]">
                  {AUDIT_ACTION_LABELS[log.action]}
                </span>
                {showTicketLink && log.ticket && (
                  <Link
                    href={`/tickets/${log.ticket.id}`}
                    className="text-xs font-mono text-[#FF8C52] hover:underline"
                  >
                    {formatTicketCode(log.ticket.ticket_number)}
                  </Link>
                )}
              </div>

              <span className="inline-flex items-center gap-1 text-[11px] text-[#777777]">
                <Clock className="h-3 w-3" />
                {formatDateTime(log.created_at)}
              </span>
            </div>

            <p className="mt-1 text-xs text-[#A3A3A3]">
              Responsable:{" "}
              <span className="text-[#D4D4D4] font-medium">
                {log.actor?.full_name || log.actor?.email || "Sistema"}
              </span>
            </p>

            {/* Dual visual status transition badges inside audit history */}
            {log.action === "cambio_estado" &&
              isTicketStatus(prevStatus) &&
              isTicketStatus(nextStatus) && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <StatusBadge status={prevStatus} size="sm" />
                  <span className="text-xs text-[#777777]">→</span>
                  <StatusBadge status={nextStatus} size="sm" />
                </div>
              )}

            {log.action === "cierre" && isTicketStatus(prevStatus) && (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <StatusBadge status={prevStatus} size="sm" />
                <span className="text-xs text-[#777777]">→</span>
                <StatusBadge status="completado" size="sm" />
              </div>
            )}

            {log.action === "cambio_permisos" && (
              <div className="mt-2 rounded-[10px] bg-white/[0.03] border border-white/8 p-2.5 text-xs text-[#C4C4C4] space-y-1">
                <div className="flex items-center gap-1.5 font-medium text-[#F2F2F2]">
                  <Shield className="h-3.5 w-3.5 text-[#FF5A00]" />
                  <span>
                    Usuario afectado:{" "}
                    {log.target_user?.full_name ||
                      (typeof details.target_email === "string"
                        ? details.target_email
                        : "Usuario")}
                  </span>
                </div>
                {isAppRole(prevRole) && isAppRole(nextRole) && (
                  <p className="text-[11px] text-[#A3A3A3]">
                    Rol: {ROLE_META[prevRole].label} →{" "}
                    <span className="text-[#FF8C52] font-medium">
                      {ROLE_META[nextRole].label}
                    </span>
                  </p>
                )}
              </div>
            )}

            {typeof attachmentFile === "string" && (
              <p className="mt-1.5 text-[11px] text-[#A3A3A3]">
                Archivo privado adjuntado:{" "}
                <span className="font-mono text-[#F2F2F2]">
                  {attachmentFile}
                </span>
              </p>
            )}
          </li>
        );
      })}
    </ol>
  );
}
