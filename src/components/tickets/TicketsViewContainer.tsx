"use client";

import React from "react";
import type { AppRole } from "@/types/database.types";
import type { TicketWithRelations } from "@/services/tickets.service";
import { TicketCardRow } from "@/components/tickets/TicketCardRow";
import { GlowCardGrid } from "@/components/ui/glow-card-grid";
import { KanbanMiniBoard } from "@/components/ui/kanban-mini-board";

interface TicketsViewContainerProps {
  tickets: TicketWithRelations[];
  viewerRole: AppRole;
  view: "tablero" | "tarjetas";
}

export function TicketsViewContainer({
  tickets,
  viewerRole,
  view,
}: TicketsViewContainerProps) {
  if (view === "tablero") {
    return <KanbanMiniBoard tickets={tickets} viewerRole={viewerRole} />;
  }

  return (
    <GlowCardGrid>
      {tickets.map((ticket) => (
        <TicketCardRow
          key={ticket.id}
          ticket={ticket}
          viewerRole={viewerRole}
        />
      ))}
    </GlowCardGrid>
  );
}
