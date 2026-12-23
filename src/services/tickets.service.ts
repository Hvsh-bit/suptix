import { createClient } from "@/lib/supabase/server";
import {
  buildTicketTrendSeries,
  evaluateTicketSla,
  type TrendRange,
} from "@/lib/sla";
import type {
  AuditLogRow,
  ResponseTemplateRow,
  TeamRow,
  TicketAttachmentRow,
  TicketCommentRow,
  TicketPriority,
  TicketRow,
  TicketStatus,
  UserProfileRow,
} from "@/types/database.types";

export type ProfileSummary = Pick<
  UserProfileRow,
  "id" | "full_name" | "email" | "role" | "team_id"
>;
export type TeamSummary = Pick<TeamRow, "id" | "name" | "slug">;

export interface TicketWithRelations extends TicketRow {
  creator: ProfileSummary | null;
  assignee: ProfileSummary | null;
  team: TeamSummary | null;
}

export interface CommentWithAuthor extends TicketCommentRow {
  author: ProfileSummary | null;
}

export interface AttachmentWithUploader extends TicketAttachmentRow {
  uploader: ProfileSummary | null;
}

export interface AuditLogWithRelations extends AuditLogRow {
  actor: ProfileSummary | null;
  target_user: ProfileSummary | null;
  ticket: Pick<TicketRow, "id" | "ticket_number" | "title"> | null;
}

const TICKET_RELATIONS_SELECT = `
  *,
  creator:user_profiles!tickets_created_by_fkey(id, full_name, email, role, team_id),
  assignee:user_profiles!tickets_assigned_to_fkey(id, full_name, email, role, team_id),
  team:teams!tickets_team_id_fkey(id, name, slug)
`;

function sanitizeLikePattern(raw: string): string {
  return raw
    .replace(/[%_\\,()]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

export interface DashboardData {
  counts: {
    total: number;
    pendiente: number;
    en_revision: number;
    completado: number;
    unassigned: number;
  };
  slaSummary: {
    breachedOpen: number;
    atRiskOpen: number;
    compliancePct: number | null;
    completedEvaluated: number;
  };
  trendRanges: TrendRange[];
  recentTickets: TicketWithRelations[];
  recentAudit: AuditLogWithRelations[];
}

export async function getDashboardData(): Promise<DashboardData> {
  const supabase = await createClient();

  const [
    totalRes,
    pendingRes,
    reviewRes,
    completedRes,
    unassignedRes,
    analyticsTicketsRes,
    recentTicketsRes,
    recentAuditRes,
  ] = await Promise.all([
    supabase.from("tickets").select("id", { count: "exact", head: true }),
    supabase
      .from("tickets")
      .select("id", { count: "exact", head: true })
      .eq("status", "pendiente"),
    supabase
      .from("tickets")
      .select("id", { count: "exact", head: true })
      .eq("status", "en_revision"),
    supabase
      .from("tickets")
      .select("id", { count: "exact", head: true })
      .eq("status", "completado"),
    supabase
      .from("tickets")
      .select("id", { count: "exact", head: true })
      .is("assigned_to", null)
      .neq("status", "completado"),
    supabase
      .from("tickets")
      .select("status, priority, created_at, sla_due_at, completed_at")
      .order("created_at", { ascending: false })
      .limit(1000),
    supabase
      .from("tickets")
      .select(TICKET_RELATIONS_SELECT)
      .order("updated_at", { ascending: false })
      .limit(6),
    supabase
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
      .limit(8),
  ]);

  const analyticsRows = (analyticsTicketsRes.data ?? []) as Array<
    Pick<
      TicketRow,
      "status" | "priority" | "created_at" | "sla_due_at" | "completed_at"
    >
  >;

  const nowMs = Date.now();
  let breachedOpen = 0;
  let atRiskOpen = 0;
  let completedOnTime = 0;
  let completedEvaluated = 0;

  for (const row of analyticsRows) {
    const sla = evaluateTicketSla(row, nowMs);
    if (row.status === "completado") {
      completedEvaluated += 1;
      if (sla.state === "cumplido") completedOnTime += 1;
    } else if (sla.isBreached) {
      breachedOpen += 1;
    } else if (sla.isAtRisk) {
      atRiskOpen += 1;
    }
  }

  return {
    counts: {
      total: totalRes.count ?? 0,
      pendiente: pendingRes.count ?? 0,
      en_revision: reviewRes.count ?? 0,
      completado: completedRes.count ?? 0,
      unassigned: unassignedRes.count ?? 0,
    },
    slaSummary: {
      breachedOpen,
      atRiskOpen,
      compliancePct:
        completedEvaluated > 0
          ? Math.round((completedOnTime / completedEvaluated) * 100)
          : null,
      completedEvaluated,
    },
    trendRanges: buildTicketTrendSeries(analyticsRows),
    recentTickets: (recentTicketsRes.data ?? []) as unknown as TicketWithRelations[],
    recentAudit: (recentAuditRes.data ?? []) as unknown as AuditLogWithRelations[],
  };
}

export interface ListTicketsParams {
  status?: "todos" | TicketStatus;
  priority?: "todas" | TicketPriority;
  teamId?: string;
  q?: string;
  page?: number;
  pageSize?: number;
}

export async function listTickets({
  status = "todos",
  priority = "todas",
  teamId = "todos",
  q = "",
  page = 1,
  pageSize = 12,
}: ListTicketsParams) {
  const supabase = await createClient();

  let query = supabase
    .from("tickets")
    .select(TICKET_RELATIONS_SELECT, { count: "exact" })
    .order("updated_at", { ascending: false });

  if (status !== "todos") {
    query = query.eq("status", status);
  }

  if (priority !== "todas") {
    query = query.eq("priority", priority);
  }

  if (teamId !== "todos" && /^[0-9a-f-]{36}$/i.test(teamId)) {
    query = query.eq("team_id", teamId);
  }

  const trimmedQ = q.trim();
  if (trimmedQ) {
    const tkNumberMatch = trimmedQ.match(/^(?:tk-?|#)?(\d+)$/i);
    if (tkNumberMatch) {
      query = query.eq("ticket_number", Number(tkNumberMatch[1]));
    } else {
      const safeTerm = sanitizeLikePattern(trimmedQ);
      if (safeTerm) {
        query = query.or(
          `title.ilike.%${safeTerm}%,category.ilike.%${safeTerm}%`
        );
      }
    }
  }

  const safePage = Math.max(1, page);
  const from = (safePage - 1) * pageSize;
  const to = from + pageSize - 1;

  const [{ data, count }, { data: teams }] = await Promise.all([
    query.range(from, to),
    supabase.from("teams").select("*").order("name", { ascending: true }),
  ]);

  return {
    tickets: (data ?? []) as unknown as TicketWithRelations[],
    totalCount: count ?? 0,
    page: safePage,
    pageSize,
    totalPages: Math.max(1, Math.ceil((count ?? 0) / pageSize)),
    teams: (teams ?? []) as TeamRow[],
  };
}

export async function listActiveTeams(): Promise<TeamRow[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("teams")
    .select("*")
    .order("name", { ascending: true });
  return (data ?? []) as TeamRow[];
}

export async function getTicketWorkspaceById(
  ticketId: string,
  canSupervise: boolean,
  isStaff = false
) {
  const supabase = await createClient();

  const { data: ticketData, error } = await supabase
    .from("tickets")
    .select(TICKET_RELATIONS_SELECT)
    .eq("id", ticketId)
    .single();

  if (error || !ticketData) {
    return null;
  }

  const [
    commentsRes,
    attachmentsRes,
    auditRes,
    authorizationsRes,
    teamsRes,
    staffRes,
    templatesRes,
  ] = await Promise.all([
    supabase
      .from("ticket_comments")
      .select(
        "*, author:user_profiles!ticket_comments_author_id_fkey(id, full_name, email, role, team_id)"
      )
      .eq("ticket_id", ticketId)
      .order("created_at", { ascending: true }),
    supabase
      .from("ticket_attachments")
      .select(
        "*, uploader:user_profiles!ticket_attachments_uploaded_by_fkey(id, full_name, email, role, team_id)"
      )
      .eq("ticket_id", ticketId)
      .order("created_at", { ascending: false }),
    supabase
      .from("audit_logs")
      .select(
        `
        *,
        actor:user_profiles!audit_logs_actor_id_fkey(id, full_name, email, role, team_id),
        target_user:user_profiles!audit_logs_target_user_id_fkey(id, full_name, email, role, team_id),
        ticket:tickets!audit_logs_ticket_id_fkey(id, ticket_number, title)
      `
      )
      .eq("ticket_id", ticketId)
      .order("created_at", { ascending: false }),
    canSupervise
      ? supabase
          .from("ticket_authorizations")
          .select(
            "*, agent:user_profiles!ticket_authorizations_agent_id_fkey(id, full_name, email, role, team_id)"
          )
          .eq("ticket_id", ticketId)
      : Promise.resolve({ data: [] }),
    supabase.from("teams").select("*").order("name", { ascending: true }),
    canSupervise
      ? supabase
          .from("user_profiles")
          .select("id, full_name, email, role, team_id, is_active")
          .in("role", ["agente", "supervisor", "administrador"])
          .eq("is_active", true)
          .order("full_name", { ascending: true })
      : Promise.resolve({ data: [] }),
    isStaff
      ? supabase
          .from("response_templates")
          .select("*")
          .order("title", { ascending: true })
      : Promise.resolve({ data: [] }),
  ]);

  return {
    ticket: ticketData as unknown as TicketWithRelations,
    comments: (commentsRes.data ?? []) as unknown as CommentWithAuthor[],
    attachments: (attachmentsRes.data ?? []) as unknown as AttachmentWithUploader[],
    auditLogs: (auditRes.data ?? []) as unknown as AuditLogWithRelations[],
    authorizedAgents: (authorizationsRes.data ?? []) as unknown as Array<{
      ticket_id: string;
      agent_id: string;
      granted_by: string;
      created_at: string;
      agent: ProfileSummary | null;
    }>,
    teams: (teamsRes.data ?? []) as TeamRow[],
    assignableStaff: (staffRes.data ?? []) as ProfileSummary[],
    responseTemplates: (templatesRes.data ?? []) as ResponseTemplateRow[],
  };
}
