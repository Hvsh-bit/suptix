"use client";

import React, { useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Kanban, LayoutGrid, RotateCcw } from "lucide-react";
import {
  PRIORITY_META,
  TICKET_PRIORITIES,
  TICKET_STATUS_META,
  TICKET_STATUSES,
} from "@/lib/constants";
import { cn } from "@/lib/utils";
import type {
  AppRole,
  TeamRow,
  TicketPriority,
  TicketStatus,
} from "@/types/database.types";
import { Button } from "@/components/ui/Button";
import {
  GlidePillTabs,
  type GlidePillOption,
} from "@/components/ui/glide-pill-tabs";
import { SearchField } from "@/components/ui/search-field";

interface TicketsFilterBarProps {
  viewerRole: AppRole;
  teams: TeamRow[];
  currentStatus: "todos" | TicketStatus;
  currentPriority: "todas" | TicketPriority;
  currentTeamId: string;
  currentQuery: string;
  currentView: "tablero" | "tarjetas";
}

export function TicketsFilterBar({
  viewerRole,
  teams,
  currentStatus,
  currentPriority,
  currentTeamId,
  currentQuery,
  currentView,
}: TicketsFilterBarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [queryText, setQueryText] = useState(currentQuery);
  const [activeStatus, setActiveStatus] = useState<"todos" | TicketStatus>(
    currentStatus
  );
  const [prevPropStatus, setPrevPropStatus] = useState(currentStatus);
  const [isPending, startTransition] = useTransition();

  if (currentStatus !== prevPropStatus) {
    setPrevPropStatus(currentStatus);
    setActiveStatus(currentStatus);
  }

  const statusOptions: ReadonlyArray<GlidePillOption<"todos" | TicketStatus>> =
    [
      {
        key: "todos",
        label: "Todos los estados",
        activeAccentHex: "#FF5A00",
      },
      ...TICKET_STATUSES.map((st) => ({
        key: st,
        label: TICKET_STATUS_META[st].label,
        dotColorHex: TICKET_STATUS_META[st].hex,
        activeAccentHex: TICKET_STATUS_META[st].hex,
      })),
    ];

  function pushParams(updates: Record<string, string>) {
    const next = new URLSearchParams(searchParams.toString());
    Object.entries(updates).forEach(([key, val]) => {
      if (!val || val === "todos" || val === "todas") {
        next.delete(key);
      } else {
        next.set(key, val);
      }
    });
    next.delete("page");
    const qs = next.toString();
    startTransition(() => {
      router.push(qs ? `${pathname}?${qs}` : pathname);
    });
  }

  function handleViewChange(nextView: "tablero" | "tarjetas") {
    if (nextView === currentView) return;
    if (nextView === "tablero") {
      // Clear status filter when returning to Kanban so all 3 columns show cleanly
      pushParams({ view: "", status: "todos" });
    } else {
      pushParams({ view: "tarjetas" });
    }
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    pushParams({ q: queryText.trim() });
  }

  const showTeamFilter = viewerRole !== "cliente";
  const showStatusPills = currentView === "tarjetas";
  const hasFilters =
    (showStatusPills && currentStatus !== "todos") ||
    currentPriority !== "todas" ||
    (showTeamFilter && currentTeamId !== "todos") ||
    Boolean(currentQuery);

  return (
    <div className="m3-surface p-4 sm:p-5 space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        {/* Spacious Search Field — never clips placeholder text */}
        <form
          onSubmit={handleSearchSubmit}
          className="flex flex-1 min-w-0 items-center gap-2.5"
        >
          <div className="flex-1 min-w-0 max-w-xl">
            <SearchField
              value={queryText}
              onValueChange={setQueryText}
              onClear={() => pushParams({ q: "" })}
              placeholder="Buscar por código (TK-0001) o asunto..."
              aria-label="Buscar tickets"
            />
          </div>
          <Button type="submit" variant="tonal" size="lg" loading={isPending}>
            Buscar
          </Button>
        </form>

        {/* Secondary Select Filters + View Switcher */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <select
            aria-label="Filtrar por prioridad"
            value={currentPriority}
            onChange={(e) => pushParams({ priority: e.target.value })}
            className="h-11 rounded-[12px] bg-background border border-input px-3.5 text-xs font-medium text-foreground focus:border-ring focus:outline-none"
          >
            <option value="todas">Prioridad: Todas</option>
            {TICKET_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                Prioridad: {PRIORITY_META[p].label}
              </option>
            ))}
          </select>

          {showTeamFilter && (
            <select
              aria-label="Filtrar por equipo"
              value={currentTeamId}
              onChange={(e) => pushParams({ teamId: e.target.value })}
              className="h-11 rounded-[12px] bg-background border border-input px-3.5 text-xs font-medium text-foreground focus:border-ring focus:outline-none"
            >
              <option value="todos">Equipo: Todos</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          )}

          {hasFilters && (
            <Button
              variant="ghost"
              size="sm"
              leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
              onClick={() => {
                setQueryText("");
                const resetHref =
                  currentView === "tarjetas"
                    ? `${pathname}?view=tarjetas`
                    : pathname;
                startTransition(() => router.push(resetHref));
              }}
            >
              Limpiar
            </Button>
          )}

          <div
            role="group"
            aria-label="Modo de visualización de tickets"
            className="inline-flex h-11 items-center rounded-[12px] border border-white/10 bg-[#0D0D0D] p-1"
          >
            <button
              type="button"
              onClick={() => handleViewChange("tablero")}
              aria-pressed={currentView === "tablero"}
              className={cn(
                "inline-flex h-full cursor-pointer items-center gap-1.5 rounded-[9px] px-3 text-xs font-medium transition-colors",
                currentView === "tablero"
                  ? "bg-[#FF5A00] text-[#090909] shadow-[0_0_14px_rgba(255,90,0,0.35)]"
                  : "text-[#A3A3A3] hover:text-[#F2F2F2]"
              )}
            >
              <Kanban className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tablero</span>
            </button>
            <button
              type="button"
              onClick={() => handleViewChange("tarjetas")}
              aria-pressed={currentView === "tarjetas"}
              className={cn(
                "inline-flex h-full cursor-pointer items-center gap-1.5 rounded-[9px] px-3 text-xs font-medium transition-colors",
                currentView === "tarjetas"
                  ? "bg-[#FF5A00] text-[#090909] shadow-[0_0_14px_rgba(255,90,0,0.35)]"
                  : "text-[#A3A3A3] hover:text-[#F2F2F2]"
              )}
            >
              <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tarjetas</span>
            </button>
          </div>
        </div>
      </div>

      {/* Status Sliding Pill Tabs — shown only in Tarjetas grid mode (Kanban already displays all 3 columns) */}
      {showStatusPills && (
        <GlidePillTabs
          ariaLabel="Filtrar por estado del ticket"
          value={activeStatus}
          options={statusOptions}
          onValueChange={(nextStatus) => {
            setActiveStatus(nextStatus);
            pushParams({ status: nextStatus });
          }}
        />
      )}
    </div>
  );
}
