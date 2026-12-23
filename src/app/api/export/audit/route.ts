import { NextResponse, type NextRequest } from "next/server";
import { AUDIT_ACTION_LABELS, formatTicketCode } from "@/lib/constants";
import { formatDateTime } from "@/lib/date";
import { buildExportFilename, serializeCsv } from "@/lib/security/csv";
import { checkDistributedRateLimit } from "@/lib/security/rate-limit";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedContext } from "@/services/auth.service";
import type { AuditLogWithRelations } from "@/services/tickets.service";
import type { AuditAction } from "@/types/database.types";

export const dynamic = "force-dynamic";

const VALID_ACTIONS = new Set<string>(Object.keys(AUDIT_ACTION_LABELS));

export async function GET(request: NextRequest) {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return NextResponse.json({ error: "No autenticado." }, { status: 401 });
  }

  if (ctx.mfa.needsChallenge) {
    return NextResponse.json(
      { error: "Verificación en dos pasos requerida." },
      { status: 403 }
    );
  }

  if (ctx.profile.role !== "administrador") {
    return NextResponse.json(
      { error: "Solo administradores pueden exportar el historial de auditoría." },
      { status: 403 }
    );
  }

  const supabase = await createClient();
  const rl = await checkDistributedRateLimit({
    supabase,
    fallbackKey: `export-audit:${ctx.userId}`,
    actionKey: "export:audit",
    limit: 15,
    windowSeconds: 10 * 60,
  });

  if (!rl.allowed) {
    return NextResponse.json(
      {
        error: `Demasiadas exportaciones recientes. Intenta nuevamente en ${rl.retryAfterSeconds}s.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rl.retryAfterSeconds) },
      }
    );
  }

  const rawAction = request.nextUrl.searchParams.get("action") ?? "todas";

  let query = supabase
    .from("audit_logs")
    .select(
      `
      *,
      actor:user_profiles!audit_logs_actor_id_fkey(id, full_name, email, role, team_id),
      target_user:user_profiles!audit_logs_target_user_id_fkey(id, full_name, email, role, team_id),
      ticket:tickets!audit_logs_ticket_id_fkey(id, ticket_number, title)
    `
    )
    .order("created_at", { ascending: false })
    .limit(2000);

  if (rawAction !== "todas" && VALID_ACTIONS.has(rawAction)) {
    query = query.eq("action", rawAction as AuditAction);
  }

  const { data } = await query;
  const logs = (data ?? []) as unknown as AuditLogWithRelations[];

  const headers = [
    "Fecha",
    "Acción",
    "Responsable",
    "Correo responsable",
    "Ticket",
    "Usuario afectado",
    "Detalle",
  ];

  const rows = logs.map((log) => [
    formatDateTime(log.created_at),
    AUDIT_ACTION_LABELS[log.action] ?? log.action,
    log.actor?.full_name || log.actor?.email || "Sistema",
    log.actor?.email ?? "",
    log.ticket
      ? `${formatTicketCode(log.ticket.ticket_number)} — ${log.ticket.title}`
      : "",
    log.target_user?.full_name || log.target_user?.email || "",
    typeof log.details === "object" && log.details !== null
      ? JSON.stringify(log.details)
      : "",
  ]);

  const csv = serializeCsv(headers, rows);
  const filename = buildExportFilename("suptix-auditoria");

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store, no-cache, must-revalidate",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
