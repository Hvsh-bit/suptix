import { createClient } from "@/lib/supabase/server";
import type {
  ResponseTemplateRow,
  TeamRow,
  UserProfileRow,
} from "@/types/database.types";
import type { AuditLogWithRelations, TeamSummary } from "@/services/tickets.service";

export interface UserProfileWithTeam extends UserProfileRow {
  team: TeamSummary | null;
}

export async function getAdminOverviewData() {
  const supabase = await createClient();

  const [usersRes, teamsRes, auditRes, templatesRes] = await Promise.all([
    supabase
      .from("user_profiles")
      .select("*, team:teams!user_profiles_team_id_fkey(id, name, slug)")
      .order("created_at", { ascending: false }),
    supabase.from("teams").select("*").order("name", { ascending: true }),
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
      .limit(80),
    supabase
      .from("response_templates")
      .select("*")
      .order("created_at", { ascending: false }),
  ]);

  return {
    users: (usersRes.data ?? []) as unknown as UserProfileWithTeam[],
    teams: (teamsRes.data ?? []) as TeamRow[],
    auditLogs: (auditRes.data ?? []) as unknown as AuditLogWithRelations[],
    responseTemplates: (templatesRes.data ?? []) as ResponseTemplateRow[],
  };
}
