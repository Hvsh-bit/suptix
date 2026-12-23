"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Clock, Copy, RefreshCw, Tag, User } from "lucide-react";
import { transitionTicketStatusAction } from "@/actions/tickets.actions";
import {
  formatTicketCode,
  getAllowedNextStatuses,
  PRIORITY_META,
  TICKET_CATEGORIES,
  TICKET_STATUS_META,
} from "@/lib/constants";
import { formatDateTime } from "@/lib/date";
import type { AppRole, TicketStatus } from "@/types/database.types";
import type { TicketWithRelations } from "@/services/tickets.service";
import { ContextMenu, type ContextMenuItem } from "@/components/ui/ContextMenu";
import { Dialog } from "@/components/ui/Dialog";
import { GlowCardSurface } from "@/components/ui/glow-card-grid";
import { useSnackbar } from "@/components/ui/Snackbar";
import { StatusBadge } from "@/components/ui/StatusBadge";

export function TicketCardRow({
  ticket,
  viewerRole,
}: {
  ticket: TicketWithRelations;
  viewerRole: AppRole;
}) {
  const router = useRouter();
  const { showSnackbar } = useSnackbar();
  const [pendingStatus, setPendingStatus] = useState<TicketStatus | null>(null);
  const [isPending, startTransition] = useTransition();

  const code = formatTicketCode(ticket.ticket_number);
  const statusMeta = TICKET_STATUS_META[ticket.status];
  const categoryLabel =
    TICKET_CATEGORIES.find((c) => c.value === ticket.category)?.label ??
    ticket.category;

  const allowedTransitions = getAllowedNextStatuses(ticket.status, viewerRole);
  const showRequester = viewerRole !== "cliente";

  const menuItems: ContextMenuItem[] = [
    {
      id: "open",
      label: "Ver detalle",
      icon: <ArrowUpRight className="h-3.5 w-3.5" />,
      onSelect: () => router.push(`/tickets/${ticket.id}`),
    },
    {
      id: "copy",
      label: `Copiar código ${code}`,
      icon: <Copy className="h-3.5 w-3.5" />,
      onSelect: () => {
        navigator.clipboard?.writeText(code);
        showSnackbar(`Código ${code} copiado al portapapeles.`, "info");
      },
    },
    ...allowedTransitions.map((nextSt) => ({
      id: `transition-${nextSt}`,
      label: `Pasar a ${TICKET_STATUS_META[nextSt].label}`,
      icon: <RefreshCw className="h-3.5 w-3.5 text-primary" />,
      onSelect: () => setPendingStatus(nextSt),
    })),
  ];

  function confirmQuickTransition() {
    if (!pendingStatus) return;
    startTransition(async () => {
      const res = await transitionTicketStatusAction({
        ticketId: ticket.id,
        nextStatus: pendingStatus,
      });
      if (res.ok) {
        showSnackbar(res.message ?? "Estado actualizado.", "success");
        setPendingStatus(null);
      } else {
        showSnackbar(res.error ?? "No fue posible cambiar el estado.", "error");
      }
    });
  }

  return (
    <>
      <GlowCardSurface accentHex={statusMeta.hex} className="cursor-pointer">
        {/* Top Row: Code + Status Badge + Actions */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-mono text-xs font-semibold text-primary">
              {code}
            </span>
            <span
              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                PRIORITY_META[ticket.priority].badgeClass
              }`}
            >
              {PRIORITY_META[ticket.priority].label}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <StatusBadge status={ticket.status} size="sm" />
            <div className="relative z-20">
              <ContextMenu
                items={menuItems}
                ariaLabel={`Acciones para ${code}`}
              />
            </div>
          </div>
        </div>

        {/* Center Body: Stretched Link makes the entire card clickable */}
        <Link
          href={`/tickets/${ticket.id}`}
          className="my-4 block flex-1 space-y-2 outline-none after:absolute after:inset-0 after:z-10 after:rounded-[20px] after:content-[''] focus-visible:after:ring-2 focus-visible:after:ring-ring"
        >
          <h2 className="line-clamp-2 text-base font-semibold leading-snug text-foreground transition-colors group-hover/card:text-[#FF8C52]">
            {ticket.title}
          </h2>
          <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
            {ticket.description}
          </p>
        </Link>

        {/* Bottom Structured Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/80 pt-3 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5 truncate text-[#C4C4C4]">
            <Tag className="h-3 w-3 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span className="truncate">{categoryLabel}</span>
          </span>

          <div className="flex items-center gap-2.5 shrink-0">
            {showRequester && (
              <span className="inline-flex max-w-[115px] items-center gap-1 truncate">
                <User className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {ticket.creator?.full_name || ticket.creator?.email}
                </span>
              </span>
            )}
            <span className="inline-flex items-center gap-1 text-[#777777]">
              <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
              {formatDateTime(ticket.updated_at)}
            </span>
          </div>
        </div>
      </GlowCardSurface>

      <Dialog
        open={Boolean(pendingStatus)}
        onClose={() => setPendingStatus(null)}
        title="Confirmar cambio de estado"
        description={
          pendingStatus
            ? `El ticket ${code} cambiará a "${TICKET_STATUS_META[pendingStatus].label}" y la operación quedará registrada en el historial.`
            : undefined
        }
        confirmLabel="Confirmar transición"
        loading={isPending}
        onConfirm={confirmQuickTransition}
      />
    </>
  );
}
