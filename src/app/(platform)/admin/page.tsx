import type { Metadata } from "next";
import { Shield } from "lucide-react";
import { requireRole } from "@/services/auth.service";
import { getAdminOverviewData } from "@/services/admin.service";
import { AdminPanelClient } from "@/components/admin/AdminPanelClient";

export const metadata: Metadata = {
  title: "Panel Administrativo",
};

export default async function AdminPage() {
  const ctx = await requireRole(["administrador"]);
  const data = await getAdminOverviewData();

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#FF5A00] flex items-center gap-1.5">
            <Shield className="h-3.5 w-3.5" />
            <span>Panel Administrativo</span>
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-[#F2F2F2] tracking-tight">
            Administración de Plataforma
          </h1>
          <p className="mt-1 text-sm text-[#8A8A8A]">
            Gestiona roles confiables, equipos operativos y auditoría global de
            seguridad.
          </p>
        </div>
      </div>

      <AdminPanelClient
        currentAdminId={ctx.userId}
        users={data.users}
        teams={data.teams}
        auditLogs={data.auditLogs}
        responseTemplates={data.responseTemplates}
      />
    </div>
  );
}
