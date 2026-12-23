import type { Metadata } from "next";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  PlusCircle,
  Ticket,
} from "lucide-react";
import { ticketFiltersSchema } from "@/lib/validations/ticket.schema";
import { requireAuthenticatedContext } from "@/services/auth.service";
import { listTickets } from "@/services/tickets.service";
import { TicketsFilterBar } from "@/components/tickets/TicketsFilterBar";
import { TicketsViewContainer } from "@/components/tickets/TicketsViewContainer";
import { Button } from "@/components/ui/Button";

export const metadata: Metadata = {
  title: "Listado de Tickets",
};

export default async function TicketsListPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ctx = await requireAuthenticatedContext();
  const rawParams = await searchParams;

  const hasExplicitStatus =
    typeof rawParams.status === "string" && rawParams.status !== "todos";
  const currentView: "tablero" | "tarjetas" =
    rawParams.view === "tarjetas" ||
    (rawParams.view !== "tablero" && hasExplicitStatus)
      ? "tarjetas"
      : "tablero";

  const parsedFilters = ticketFiltersSchema.safeParse({
    status:
      currentView === "tarjetas" && typeof rawParams.status === "string"
        ? rawParams.status
        : undefined,
    priority:
      typeof rawParams.priority === "string" ? rawParams.priority : undefined,
    teamId:
      typeof rawParams.teamId === "string" ? rawParams.teamId : undefined,
    q: typeof rawParams.q === "string" ? rawParams.q : undefined,
    page: typeof rawParams.page === "string" ? rawParams.page : undefined,
  });

  const filters = parsedFilters.success
    ? parsedFilters.data
    : {
        status: "todos" as const,
        priority: "todas" as const,
        teamId: "todos",
        q: "",
        page: 1,
      };

  const result = await listTickets({ ...filters, pageSize: 36 });

  const canExportCsv =
    ctx.profile.role === "supervisor" || ctx.profile.role === "administrador";

  function buildFilterQueryString() {
    const sp = new URLSearchParams();
    if (filters.status !== "todos") sp.set("status", filters.status);
    if (filters.priority !== "todas") sp.set("priority", filters.priority);
    if (filters.teamId !== "todos") sp.set("teamId", filters.teamId);
    if (filters.q) sp.set("q", filters.q);
    return sp.toString();
  }

  function buildPageHref(targetPage: number) {
    const sp = new URLSearchParams(buildFilterQueryString());
    if (currentView === "tarjetas") sp.set("view", "tarjetas");
    if (targetPage > 1) sp.set("page", String(targetPage));
    const str = sp.toString();
    return str ? `/tickets?${str}` : "/tickets";
  }

  const filterQs = buildFilterQueryString();
  const exportHref = filterQs
    ? `/api/export/tickets?${filterQs}`
    : "/api/export/tickets";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#F2F2F2] tracking-tight">
            Gestión de Tickets
          </h1>
          <p className="mt-1 text-sm text-[#8A8A8A]">
            {result.totalCount}{" "}
            {result.totalCount === 1
              ? "ticket registrado"
              : "tickets registrados"}{" "}
            en tu espacio de trabajo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canExportCsv && (
            <a href={exportHref} download>
              <Button
                variant="outlined"
                leftIcon={<Download className="h-4 w-4" />}
              >
                Exportar CSV
              </Button>
            </a>
          )}

          <Link href="/tickets/nuevo">
            <Button
              variant="filled"
              leftIcon={<PlusCircle className="h-4 w-4" />}
            >
              Nuevo Ticket
            </Button>
          </Link>
        </div>
      </div>

      <TicketsFilterBar
        viewerRole={ctx.profile.role}
        teams={result.teams}
        currentStatus={filters.status}
        currentPriority={filters.priority}
        currentTeamId={filters.teamId}
        currentQuery={filters.q}
        currentView={currentView}
      />

      {result.tickets.length === 0 ? (
        <div className="m3-surface p-10 text-center space-y-3">
          <div className="mx-auto h-11 w-11 rounded-2xl bg-white/5 flex items-center justify-center text-[#777777]">
            <Ticket className="h-5 w-5" />
          </div>
          <h2 className="text-base font-semibold text-[#F2F2F2]">
            Sin tickets que coincidan
          </h2>
          <p className="text-xs text-[#8A8A8A] max-w-md mx-auto">
            Ajusta los filtros de búsqueda o registra una nueva solicitud de
            soporte.
          </p>
          <div className="pt-2">
            <Link href="/tickets/nuevo">
              <Button variant="tonal" size="sm">
                Crear nuevo ticket
              </Button>
            </Link>
          </div>
        </div>
      ) : (
        <TicketsViewContainer
          tickets={result.tickets}
          viewerRole={ctx.profile.role}
          view={currentView}
        />
      )}

      {/* Pagination */}
      {result.totalPages > 1 && (
        <nav
          aria-label="Paginación de tickets"
          className="flex items-center justify-between pt-2"
        >
          <span className="text-xs text-[#8A8A8A]">
            Página {result.page} de {result.totalPages}
          </span>
          <div className="flex items-center gap-2">
            {result.page > 1 && (
              <Link href={buildPageHref(result.page - 1)}>
                <Button
                  variant="outlined"
                  size="sm"
                  leftIcon={<ChevronLeft className="h-3.5 w-3.5" />}
                >
                  Anterior
                </Button>
              </Link>
            )}
            {result.page < result.totalPages && (
              <Link href={buildPageHref(result.page + 1)}>
                <Button
                  variant="outlined"
                  size="sm"
                  rightIcon={<ChevronRight className="h-3.5 w-3.5" />}
                >
                  Siguiente
                </Button>
              </Link>
            )}
          </div>
        </nav>
      )}
    </div>
  );
}
