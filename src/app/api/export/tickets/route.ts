import { NextResponse, type NextRequest } from "next/server";
import {
  formatTicketCode,
  PRIORITY_META,
  TICKET_CATEGORIES,
  TICKET_STATUS_META,
} from "@/lib/constants";
import { formatDateTime } from "@/lib/date";
import { buildExportFilename, serializeCsv } from "@/lib/security/csv";
import { checkDistributedRateLimit } from "@/lib/security/rate-limit";
import { createClient } from "@/lib/supabase/server";
import { ticketFiltersSchema } from "@/lib/validations/ticket.schema";
import { getAuthenticatedContext } from "@/services/auth.service";
import { listTickets } from "@/services/tickets.service";

export const dynamic = "force-dynamic";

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

  if (
    ctx.profile.role !== "supervisor" &&
    ctx.profile.role !== "administrador"
  ) {
    return NextResponse.json(
      {
        error:
          "Solo supervisores y administradores pueden exportar reportes de tickets.",
      },
      { status: 403 }
    );
  }

  const supabase = await createClient();
  const rl = await checkDistributedRateLimit({
    supabase,
    fallbackKey: `export-tickets:${ctx.userId}`,
    actionKey: "export:tickets",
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

  const sp = request.nextUrl.searchParams;
  const parsed = ticketFiltersSchema.safeParse({
    status: sp.get("status") ?? undefined,
    priority: sp.get("priority") ?? undefined,
    teamId: sp.get("teamId") ?? undefined,
    q: sp.get("q") ?? undefined,
    page: 1,
  });

  const filters = parsed.success
    ? parsed.data
    : {
        status: "todos" as const,
        priority: "todas" as const,
        teamId: "todos",
        q: "",
        page: 1,
      };

  const result = await listTickets({
    ...filters,
    page: 1,
    pageSize: 2000,
  });

  const headers = [
    "Código",
    "Asunto",
    "Estado",
    "Prioridad",
    "Categoría",
    "Equipo",
    "Solicitante",
    "Correo solicitante",
    "Responsable",
    "Creado",
    "Actualizado",
    "Completado",
  ];

  const rows = result.tickets.map((t) => {
    const categoryLabel =
      TICKET_CATEGORIES.find((c) => c.value === t.category)?.label ??
      t.category;
    return [
      formatTicketCode(t.ticket_number),
      t.title,
      TICKET_STATUS_META[t.status].label,
      PRIORITY_META[t.priority].label,
      categoryLabel,
      t.team?.name ?? "",
      t.creator?.full_name || t.creator?.email || "",
      t.creator?.email ?? "",
      t.assignee?.full_name || t.assignee?.email || "Sin asignar",
      formatDateTime(t.created_at),
      formatDateTime(t.updated_at),
      t.completed_at ? formatDateTime(t.completed_at) : "",
    ];
  });

  const csv = serializeCsv(headers, rows);
  const filename = buildExportFilename("suptix-tickets");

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
