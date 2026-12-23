"use client";

import React, {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  MotionConfig,
  Reorder,
  motion,
  type PanInfo,
} from "framer-motion";
import {
  CheckCircle2,
  Clock,
  GripVertical,
  Plus,
  Tag,
  User,
} from "lucide-react";
import { transitionTicketStatusAction } from "@/actions/tickets.actions";
import {
  formatTicketCode,
  isValidStatusTransition,
  PRIORITY_META,
  TICKET_CATEGORIES,
  TICKET_STATUS_META,
  TICKET_STATUSES,
} from "@/lib/constants";
import { formatDateTime } from "@/lib/date";
import { evaluateTicketSla } from "@/lib/sla";
import { cn } from "@/lib/utils";
import type { AppRole, TicketStatus } from "@/types/database.types";
import type { TicketWithRelations } from "@/services/tickets.service";
import { useSnackbar } from "@/components/ui/Snackbar";

export interface KanbanMiniBoardProps {
  tickets: TicketWithRelations[];
  viewerRole: AppRole;
  title?: string;
  subtitle?: string;
  className?: string;
}

type ColumnMap = Record<TicketStatus, string[]>;
type DropTarget = { col: TicketStatus; index: number } | null;

const COLUMN_ORDER: readonly TicketStatus[] = TICKET_STATUSES;

function buildColumnMap(tickets: TicketWithRelations[]): ColumnMap {
  const map: ColumnMap = {
    pendiente: [],
    en_revision: [],
    completado: [],
  };
  for (const t of tickets) {
    map[t.status].push(t.id);
  }
  return map;
}

function getInitials(nameOrEmail: string): string {
  const cleaned = nameOrEmail.trim();
  if (!cleaned) return "U";
  const parts = cleaned.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}

function getTransitionBlockedMessage(
  from: TicketStatus,
  to: TicketStatus,
  role: AppRole
): string {
  if (role === "cliente") {
    return "Solo el equipo operativo puede cambiar el estado de un ticket.";
  }
  if (from === "pendiente" && to === "completado") {
    return "Un ticket pendiente debe pasar primero por En revisión antes de completarse.";
  }
  if (from === "completado" && to === "pendiente") {
    return "Un ticket completado debe reabrirse primero en En revisión.";
  }
  if (from === "completado" && role === "agente") {
    return "Solo supervisores o administradores pueden reabrir tickets completados.";
  }
  return `No se permite mover el ticket de ${TICKET_STATUS_META[from].label} a ${TICKET_STATUS_META[to].label}.`;
}

/**
 * Kanban Mini Board adapted from 21st.dev (@emiralbayrak038/kanban-mini-board)
 * to SUPTIX's 3 controlled ticket states (#FF3030, #FF5A00, #B7F000) and dark palette.
 */
export function KanbanMiniBoard({
  tickets,
  viewerRole,
  title = "Tablero de Tickets",
  subtitle,
  className,
}: KanbanMiniBoardProps) {
  const router = useRouter();
  const { showSnackbar } = useSnackbar();

  const canDragAcrossColumns = viewerRole !== "cliente";

  const cardsById = useMemo(
    () => Object.fromEntries(tickets.map((t) => [t.id, t])),
    [tickets]
  );

  // Sync board columns when filtered ticket dataset changes from the server
  const datasetSignature = useMemo(
    () => tickets.map((t) => `${t.id}:${t.status}`).join("|"),
    [tickets]
  );
  const [columns, setColumns] = useState<ColumnMap>(() =>
    buildColumnMap(tickets)
  );
  const [prevSignature, setPrevSignature] = useState(datasetSignature);

  if (datasetSignature !== prevSignature) {
    setPrevSignature(datasetSignature);
    setColumns(buildColumnMap(tickets));
  }

  const [drop, setDrop] = useState<DropTarget>(null);
  const [syncingTicketId, setSyncingTicketId] = useState<string | null>(null);
  const colRefs = useRef<Partial<Record<TicketStatus, HTMLDivElement | null>>>(
    {}
  );
  const dropRef = useRef<DropTarget>(null);
  const focusAfter = useRef<string | null>(null);
  const didDragRef = useRef(false);

  const total = COLUMN_ORDER.reduce((n, c) => n + columns[c].length, 0);
  const doneShare = total
    ? Math.round((columns.completado.length / total) * 100)
    : 0;

  useEffect(() => {
    if (!focusAfter.current) return;
    const el = document.querySelector<HTMLElement>(
      `[data-kanban-card="${focusAfter.current}"]`
    );
    el?.focus({ preventScroll: true });
    focusAfter.current = null;
  }, [columns]);

  const findColumn = (id: string): TicketStatus | undefined =>
    COLUMN_ORDER.find((c) => columns[c].includes(id));

  const hitTest = (x: number, y: number, dragId: string): DropTarget => {
    for (const col of COLUMN_ORDER) {
      const el = colRefs.current[col];
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (x < r.left || x > r.right || y < r.top - 24 || y > r.bottom + 24) {
        continue;
      }
      const items = Array.from(
        el.querySelectorAll<HTMLElement>("[data-kanban-card]")
      ).filter((n) => n.dataset.kanbanCard !== dragId);
      const index = items.filter((n) => {
        const b = n.getBoundingClientRect();
        return b.top + b.height / 2 < y;
      }).length;
      return { col, index };
    }
    return null;
  };

  const applyLocalMove = (
    prev: ColumnMap,
    id: string,
    to: TicketStatus,
    index: number
  ): ColumnMap => {
    const from = COLUMN_ORDER.find((c) => prev[c].includes(id));
    if (!from) return prev;
    const next: ColumnMap = {
      ...prev,
      [from]: prev[from].filter((x) => x !== id),
    };
    const list = [...next[to]];
    list.splice(Math.max(0, Math.min(index, list.length)), 0, id);
    next[to] = list;
    return next;
  };

  const commitColumnTransition = async (
    id: string,
    from: TicketStatus,
    to: TicketStatus,
    index: number
  ) => {
    if (from === to) {
      setColumns((prev) => applyLocalMove(prev, id, to, index));
      return;
    }

    if (!isValidStatusTransition(from, to, viewerRole)) {
      showSnackbar(getTransitionBlockedMessage(from, to, viewerRole), "error");
      return;
    }

    const previousSnapshot = columns;
    setColumns((prev) => applyLocalMove(prev, id, to, index));
    setSyncingTicketId(id);

    try {
      const res = await transitionTicketStatusAction({
        ticketId: id,
        nextStatus: to,
      });

      if (res.ok) {
        showSnackbar(
          res.message ??
            `Ticket movido a ${TICKET_STATUS_META[to].label}.`,
          "success"
        );
        router.refresh();
      } else {
        setColumns(previousSnapshot);
        showSnackbar(
          res.error ?? "No fue posible actualizar el estado del ticket.",
          "error"
        );
      }
    } catch {
      setColumns(previousSnapshot);
      showSnackbar("Error de conexión al actualizar el estado.", "error");
    } finally {
      setSyncingTicketId(null);
    }
  };

  const handleDrag = (id: string, info: PanInfo) => {
    if (Math.abs(info.offset.x) > 5 || Math.abs(info.offset.y) > 5) {
      didDragRef.current = true;
    }
    if (!canDragAcrossColumns) return;

    const x = info.point.x - window.scrollX;
    const y = info.point.y - window.scrollY;
    const hit = hitTest(x, y, id);
    const source = findColumn(id);
    const next = hit && source && hit.col !== source ? hit : null;
    const prev = dropRef.current;
    if (prev?.col !== next?.col || prev?.index !== next?.index) {
      dropRef.current = next;
      setDrop(next);
    }
  };

  const handleDragEnd = (id: string) => {
    const target = dropRef.current;
    dropRef.current = null;
    setDrop(null);

    if (target && canDragAcrossColumns) {
      const from = findColumn(id);
      if (from) {
        void commitColumnTransition(id, from, target.col, target.index);
      }
    }

    // Clear drag guard on next tick so subsequent clicks work normally
    setTimeout(() => {
      didDragRef.current = false;
    }, 60);
  };

  const onCardKey = (e: KeyboardEvent<HTMLLIElement>, id: string) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      router.push(`/tickets/${id}`);
      return;
    }

    if (!canDragAcrossColumns) return;

    const col = findColumn(id);
    if (!col) return;
    const ci = COLUMN_ORDER.indexOf(col);
    const idx = columns[col].indexOf(id);

    if (e.key === "ArrowRight" && ci < COLUMN_ORDER.length - 1) {
      e.preventDefault();
      focusAfter.current = id;
      void commitColumnTransition(id, col, COLUMN_ORDER[ci + 1], idx);
    } else if (e.key === "ArrowLeft" && ci > 0) {
      e.preventDefault();
      focusAfter.current = id;
      void commitColumnTransition(id, col, COLUMN_ORDER[ci - 1], idx);
    } else if (e.key === "ArrowUp" && idx > 0) {
      e.preventDefault();
      focusAfter.current = id;
      setColumns((prev) => applyLocalMove(prev, id, col, idx - 1));
    } else if (e.key === "ArrowDown" && idx < columns[col].length - 1) {
      e.preventDefault();
      focusAfter.current = id;
      setColumns((prev) => applyLocalMove(prev, id, col, idx + 1));
    }
  };

  const resolvedSubtitle =
    subtitle ??
    (canDragAcrossColumns
      ? "Arrastra o usa las flechas del teclado para mover tickets entre estados"
      : "Haz clic en cualquier tarjeta para consultar su seguimiento y respuestas");

  return (
    <MotionConfig reducedMotion="user">
      <section
        aria-label="Tablero Kanban de tickets"
        className={cn(
          "w-full rounded-[24px] border border-white/10 bg-[#121212]/90 p-4 sm:p-5 shadow-[0_12px_36px_-14px_rgba(0,0,0,0.75)] backdrop-blur-md",
          className
        )}
      >
        {/* Board Header & Completion Progress */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-1 pb-4 border-b border-white/[0.07]">
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold tracking-tight text-[#F2F2F2]">
              {title}
            </h2>
            <p className="truncate text-xs text-[#8A8A8A]">
              {resolvedSubtitle}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <div className="flex items-center gap-2.5 rounded-full border border-white/8 bg-[#171717] px-3 py-1.5">
              <span className="text-[11px] text-[#8A8A8A]">Completados</span>
              <div className="h-1.5 w-20 overflow-hidden rounded-full bg-white/10">
                <motion.div
                  className="h-full rounded-full bg-[#B7F000] shadow-[0_0_10px_rgba(183,240,0,0.45)]"
                  initial={false}
                  animate={{ width: `${doneShare}%` }}
                  transition={{ type: "spring", stiffness: 140, damping: 22 }}
                />
              </div>
              <span className="w-8 text-right text-xs font-semibold tabular-nums text-[#F2F2F2]">
                {doneShare}%
              </span>
            </div>
          </div>
        </div>

        {/* 3 Controlled State Columns */}
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          {COLUMN_ORDER.map((col) => {
            const meta = TICKET_STATUS_META[col];
            const ids = columns[col];
            const isTarget = drop?.col === col;

            return (
              <div
                key={col}
                ref={(el) => {
                  colRefs.current[col] = el;
                }}
                className={cn(
                  "flex min-h-[260px] flex-col rounded-[20px] border p-3 transition-colors duration-200",
                  isTarget
                    ? "bg-white/[0.04]"
                    : "border-white/[0.07] bg-[#0D0D0D]/85"
                )}
                style={
                  isTarget
                    ? {
                        borderColor: `${meta.hex}75`,
                        boxShadow: `inset 0 0 28px -12px ${meta.hex}40`,
                      }
                    : undefined
                }
              >
                {/* Column Header — Dual indicator (color dot + text label) */}
                <div className="mb-3 flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className={cn(
                        "h-2.5 w-2.5 shrink-0 rounded-full",
                        meta.dotColorClass
                      )}
                    />
                    <span className="text-xs font-semibold tracking-wide text-[#F2F2F2]">
                      {meta.label}
                    </span>
                    <motion.span
                      key={ids.length}
                      initial={{ scale: 0.7, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{
                        type: "spring",
                        stiffness: 500,
                        damping: 22,
                      }}
                      className="rounded-md border border-white/10 bg-[#171717] px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-[#C4C4C4]"
                    >
                      {ids.length}
                    </motion.span>
                  </div>

                  {col === "pendiente" && (
                    <Link
                      href="/tickets/nuevo"
                      aria-label="Crear nuevo ticket"
                      title="Crear nuevo ticket"
                      className="grid h-6 w-6 place-items-center rounded-lg text-[#8A8A8A] transition-colors hover:bg-[#FF5A00]/15 hover:text-[#FF5A00] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5A00]"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  )}
                </div>

                {/* Reorderable Card List */}
                <Reorder.Group
                  axis="y"
                  values={ids}
                  onReorder={(next: string[]) =>
                    setColumns((prev) => ({ ...prev, [col]: next }))
                  }
                  className="flex flex-1 flex-col gap-2.5 min-h-[64px]"
                >
                  {ids.length === 0 && !isTarget && (
                    <li className="list-none flex flex-1 items-center justify-center rounded-2xl border border-dashed border-white/[0.08] px-3 py-8 text-center text-xs text-[#666666]">
                      {col === "pendiente"
                        ? "Sin tickets pendientes"
                        : col === "en_revision"
                          ? "Sin tickets en revisión"
                          : "Sin tickets completados"}
                    </li>
                  )}

                  {ids.flatMap((id, index) => {
                    const ticket = cardsById[id];
                    if (!ticket) return [];
                    const code = formatTicketCode(ticket.ticket_number);
                    const categoryLabel =
                      TICKET_CATEGORIES.find((c) => c.value === ticket.category)
                        ?.label ?? ticket.category;
                    const isDone = col === "completado";
                    const isSyncing = syncingTicketId === id;
                    const assigneeName =
                      ticket.assignee?.full_name ||
                      ticket.assignee?.email ||
                      null;
                    const sla = evaluateTicketSla(ticket);
                    const showSlaAlert =
                      !isDone && (sla.isBreached || sla.isAtRisk);

                    return [
                      isTarget && drop?.index === index ? (
                        <DropSlot key="slot" accentHex={meta.hex} />
                      ) : null,
                      <Reorder.Item
                        key={id}
                        value={id}
                        drag={canDragAcrossColumns}
                        dragElastic={0.12}
                        dragSnapToOrigin
                        data-kanban-card={id}
                        tabIndex={0}
                        role="button"
                        aria-label={`${code}: ${ticket.title}, estado ${meta.label}, prioridad ${PRIORITY_META[ticket.priority].label}.${
                          canDragAcrossColumns
                            ? " Enter para abrir, flechas para mover."
                            : " Enter para abrir."
                        }`}
                        onClick={() => {
                          if (didDragRef.current) return;
                          router.push(`/tickets/${ticket.id}`);
                        }}
                        onKeyDown={(e: KeyboardEvent<HTMLLIElement>) =>
                          onCardKey(e, id)
                        }
                        onDrag={(_, info) => handleDrag(id, info)}
                        onDragEnd={() => handleDragEnd(id)}
                        layoutId={`suptix-kanban-${id}`}
                        whileDrag={{
                          scale: 1.03,
                          rotate: 1.2,
                          zIndex: 40,
                          boxShadow:
                            "0 20px 44px -12px rgba(0, 0, 0, 0.75), 0 0 0 1px rgba(255, 90, 0, 0.45)",
                          cursor: "grabbing",
                        }}
                        transition={{
                          type: "spring",
                          stiffness: 460,
                          damping: 34,
                        }}
                        className={cn(
                          "group relative list-none rounded-[16px] border border-border bg-card p-3.5 shadow-[0_2px_10px_rgba(0,0,0,0.35)] outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors hover:border-primary/45 hover:bg-[#1B1B1B]",
                          canDragAcrossColumns
                            ? "cursor-grab active:cursor-grabbing"
                            : "cursor-pointer",
                          isSyncing && "opacity-65 pointer-events-none"
                        )}
                      >
                        {/* Top Accent Hairline */}
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-x-4 top-0 h-[2px] rounded-b-full opacity-75"
                          style={{ backgroundColor: meta.hex }}
                        />

                        {/* Row 1: Code + Priority + Drag Grip */}
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="font-mono text-[11px] font-semibold text-[#FF5A00]">
                              {code}
                            </span>
                            <span
                              className={cn(
                                "inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium",
                                PRIORITY_META[ticket.priority].badgeClass
                              )}
                            >
                              {PRIORITY_META[ticket.priority].label}
                            </span>
                            {showSlaAlert && (
                              <span
                                title={sla.detail}
                                className={cn(
                                  "inline-flex items-center rounded-full border px-1.5 py-0.5 text-[10px] font-medium",
                                  sla.badgeClass
                                )}
                              >
                                {sla.label}
                              </span>
                            )}
                          </div>

                          {canDragAcrossColumns && (
                            <GripVertical
                              aria-hidden="true"
                              className="h-3.5 w-3.5 shrink-0 text-[#555555] transition-colors group-hover:text-[#A3A3A3]"
                            />
                          )}
                        </div>

                        {/* Row 2: Title & short preview */}
                        <div className="mt-2.5 flex items-start gap-1.5">
                          {isDone && (
                            <CheckCircle2
                              aria-hidden="true"
                              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B7F000]"
                            />
                          )}
                          <p
                            className={cn(
                              "line-clamp-2 flex-1 select-none text-sm font-semibold leading-snug transition-colors",
                              isDone
                                ? "text-muted-foreground group-hover:text-foreground"
                                : "text-foreground group-hover:text-[#FF8C52]"
                            )}
                          >
                            {ticket.title}
                          </p>
                        </div>

                        {/* Row 3: Category + Updated Time + Assignee Initials */}
                        <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5">
                          <div className="flex min-w-0 flex-col gap-1">
                            <span className="inline-flex items-center gap-1 truncate text-[11px] text-[#A8A8A8]">
                              <Tag
                                className="h-3 w-3 shrink-0 text-[#777777]"
                                aria-hidden="true"
                              />
                              <span className="truncate">{categoryLabel}</span>
                            </span>
                            <span className="inline-flex items-center gap-1 text-[10px] text-[#777777]">
                              <Clock
                                className="h-2.5 w-2.5 shrink-0"
                                aria-hidden="true"
                              />
                              {formatDateTime(ticket.updated_at)}
                            </span>
                          </div>

                          <div className="shrink-0">
                            {assigneeName ? (
                              <span
                                title={`Responsable: ${assigneeName}`}
                                className="grid h-7 w-7 place-items-center rounded-full border border-[#FF5A00]/35 bg-[#FF5A00]/15 text-[10px] font-semibold text-[#FF8C52]"
                              >
                                {getInitials(assigneeName)}
                              </span>
                            ) : (
                              <span
                                title="Sin responsable asignado"
                                className="grid h-7 w-7 place-items-center rounded-full border border-white/10 bg-white/[0.04] text-[#777777]"
                              >
                                <User className="h-3.5 w-3.5" aria-hidden="true" />
                              </span>
                            )}
                          </div>
                        </div>
                      </Reorder.Item>,
                    ];
                  })}

                  {isTarget && drop && drop.index >= ids.length && (
                    <DropSlot key="slot-end" accentHex={meta.hex} />
                  )}
                </Reorder.Group>

                {/* Bottom Quick Action on Pendiente Column */}
                {col === "pendiente" && (
                  <div className="mt-3">
                    <Link
                      href="/tickets/nuevo"
                      className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-white/12 px-2.5 py-2 text-xs font-medium text-[#8A8A8A] transition-colors hover:border-[#FF5A00]/45 hover:bg-[#FF5A00]/10 hover:text-[#F2F2F2]"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Nuevo ticket</span>
                    </Link>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </MotionConfig>
  );
}

function DropSlot({ accentHex }: { accentHex: string }) {
  return (
    <motion.li
      layout
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 48 }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ type: "spring", stiffness: 500, damping: 38 }}
      className="list-none rounded-[14px] border border-dashed"
      style={{
        borderColor: `${accentHex}80`,
        backgroundColor: `${accentHex}18`,
      }}
    />
  );
}

export default KanbanMiniBoard;
