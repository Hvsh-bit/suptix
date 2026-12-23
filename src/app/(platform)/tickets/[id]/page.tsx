import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { formatTicketCode } from "@/lib/constants";
import { requireAuthenticatedContext } from "@/services/auth.service";
import { getTicketWorkspaceById } from "@/services/tickets.service";
import { TicketWorkspaceClient } from "@/components/tickets/TicketWorkspaceClient";
import { BackButton } from "@/components/ui/back-button";

export const metadata: Metadata = {
  title: "Detalle de Ticket",
};

export default async function TicketDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    notFound();
  }

  const ctx = await requireAuthenticatedContext();
  const canSupervise =
    ctx.profile.role === "supervisor" ||
    ctx.profile.role === "administrador";
  const isStaff = ctx.profile.role !== "cliente";

  const workspace = await getTicketWorkspaceById(id, canSupervise, isStaff);
  if (!workspace) {
    notFound();
  }

  return (
    <div className="space-y-5">
      <BackButton
        href="/tickets"
        label="Volver al listado"
        badge={formatTicketCode(workspace.ticket.ticket_number)}
      />

      <TicketWorkspaceClient
        viewerId={ctx.userId}
        viewerRole={ctx.profile.role}
        ticket={workspace.ticket}
        comments={workspace.comments}
        attachments={workspace.attachments}
        auditLogs={workspace.auditLogs}
        authorizedAgents={workspace.authorizedAgents}
        teams={workspace.teams}
        assignableStaff={workspace.assignableStaff}
        responseTemplates={workspace.responseTemplates}
      />
    </div>
  );
}
