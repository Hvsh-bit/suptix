"use client";

import React, { useMemo, useState, useTransition } from "react";
import {
  Building2,
  Download,
  History,
  Plus,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import {
  createResponseTemplateAction,
  createTeamAction,
  deleteResponseTemplateAction,
  updateUserPermissionsAction,
} from "@/actions/admin.actions";
import {
  APP_ROLES,
  AUDIT_ACTION_LABELS,
  ROLE_META,
} from "@/lib/constants";
import type {
  AppRole,
  AuditAction,
  ResponseTemplateRow,
  TeamRow,
} from "@/types/database.types";
import type { UserProfileWithTeam } from "@/services/admin.service";
import type { AuditLogWithRelations } from "@/services/tickets.service";
import { AuditTimeline } from "@/components/tickets/AuditTimeline";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Dialog } from "@/components/ui/Dialog";
import { useSnackbar } from "@/components/ui/Snackbar";
import { Tabs } from "@/components/ui/Tabs";
import {
  SelectField,
  TextAreaField,
  TextField,
} from "@/components/ui/TextField";

interface AdminPanelClientProps {
  currentAdminId: string;
  users: UserProfileWithTeam[];
  teams: TeamRow[];
  auditLogs: AuditLogWithRelations[];
  responseTemplates?: ResponseTemplateRow[];
}

export function AdminPanelClient({
  currentAdminId,
  users,
  teams,
  auditLogs,
  responseTemplates = [],
}: AdminPanelClientProps) {
  const { showSnackbar } = useSnackbar();
  const [tab, setTab] = useState<
    "usuarios" | "equipos" | "plantillas" | "auditoria"
  >("usuarios");
  const [userSearch, setUserSearch] = useState("");
  const [auditFilter, setAuditFilter] = useState<"todas" | AuditAction>(
    "todas"
  );

  // Edit User Modal State
  const [editingUser, setEditingUser] = useState<UserProfileWithTeam | null>(
    null
  );
  const [editRole, setEditRole] = useState<AppRole>("cliente");
  const [editTeamId, setEditTeamId] = useState<string>("");
  const [editActive, setEditActive] = useState(true);
  const [editRequireMfa, setEditRequireMfa] = useState(false);
  const [isSavingUser, startSavingUser] = useTransition();

  // Create Team State
  const [teamName, setTeamName] = useState("");
  const [teamSlug, setTeamSlug] = useState("");
  const [teamDesc, setTeamDesc] = useState("");
  const [isCreatingTeam, startCreatingTeam] = useTransition();

  // Create Macro Template State
  const [tplTitle, setTplTitle] = useState("");
  const [tplShortcut, setTplShortcut] = useState("");
  const [tplBody, setTplBody] = useState("");
  const [tplTeamId, setTplTeamId] = useState("");
  const [isSavingTemplate, startSavingTemplate] = useTransition();

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.email.toLowerCase().includes(q) ||
        u.full_name.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q)
    );
  }, [users, userSearch]);

  const filteredAudit = useMemo(() => {
    if (auditFilter === "todas") return auditLogs;
    return auditLogs.filter((l) => l.action === auditFilter);
  }, [auditLogs, auditFilter]);

  function openEditUser(user: UserProfileWithTeam) {
    setEditingUser(user);
    setEditRole(user.role);
    setEditTeamId(user.team_id ?? "");
    setEditActive(user.is_active);
    setEditRequireMfa(user.require_mfa);
  }

  function handleConfirmUserUpdate() {
    if (!editingUser) return;
    startSavingUser(async () => {
      const res = await updateUserPermissionsAction({
        targetUserId: editingUser.id,
        role: editRole,
        teamId: editTeamId || null,
        isActive: editActive,
        requireMfa: editRequireMfa,
      });
      if (res.ok) {
        showSnackbar(res.message ?? "Permisos actualizados.", "success");
        setEditingUser(null);
      } else {
        showSnackbar(res.error ?? "Error al actualizar permisos.", "error");
      }
    });
  }

  function handleCreateTeam(e: React.FormEvent) {
    e.preventDefault();
    startCreatingTeam(async () => {
      const res = await createTeamAction({
        name: teamName,
        slug: teamSlug,
        description: teamDesc,
      });
      if (res.ok) {
        setTeamName("");
        setTeamSlug("");
        setTeamDesc("");
        showSnackbar(res.message ?? "Equipo creado.", "success");
      } else {
        showSnackbar(res.error ?? "Error al crear equipo.", "error");
      }
    });
  }

  function handleCreateTemplate(e: React.FormEvent) {
    e.preventDefault();
    startSavingTemplate(async () => {
      const res = await createResponseTemplateAction({
        title: tplTitle,
        shortcut: tplShortcut,
        body: tplBody,
        teamId: tplTeamId || null,
      });
      if (res.ok) {
        setTplTitle("");
        setTplShortcut("");
        setTplBody("");
        setTplTeamId("");
        showSnackbar(res.message ?? "Plantilla creada.", "success");
      } else {
        showSnackbar(res.error ?? "Error al crear plantilla.", "error");
      }
    });
  }

  function handleDeleteTemplate(id: string) {
    startSavingTemplate(async () => {
      const res = await deleteResponseTemplateAction(id);
      if (res.ok) {
        showSnackbar(res.message ?? "Plantilla eliminada.", "info");
      } else {
        showSnackbar(res.error ?? "Error al eliminar plantilla.", "error");
      }
    });
  }

  return (
    <div className="space-y-6">
      <Tabs
        ariaLabel="Secciones de administración"
        activeTab={tab}
        onChange={setTab}
        tabs={[
          {
            id: "usuarios",
            label: "Usuarios y Roles",
            count: users.length,
            icon: <Users className="h-4 w-4" />,
          },
          {
            id: "equipos",
            label: "Equipos Operativos",
            count: teams.length,
            icon: <Building2 className="h-4 w-4" />,
          },
          {
            id: "plantillas",
            label: "Plantillas",
            count: responseTemplates.length,
            icon: <Sparkles className="h-4 w-4" />,
          },
          {
            id: "auditoria",
            label: "Auditoría Global",
            count: auditLogs.length,
            icon: <History className="h-4 w-4" />,
          },
        ]}
      />

      {/* TAB 1: USERS & ROLES */}
      {tab === "usuarios" && (
        <div className="space-y-4">
          <div className="relative max-w-md">
            <Search className="h-4 w-4 text-[#777777] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Buscar por nombre, correo o rol..."
              aria-label="Buscar usuarios"
              className="w-full h-10 rounded-[12px] bg-[#171717] border border-white/12 pl-10 pr-3.5 text-sm text-[#F2F2F2] placeholder:text-[#777777] focus:border-[#FF5A00] focus:outline-none"
            />
          </div>

          <div className="space-y-2.5">
            {filteredUsers.map((u) => (
              <Card
                key={u.id}
                padding="sm"
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[#F2F2F2]">
                      {u.full_name || "Sin nombre"}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${ROLE_META[u.role].badgeClass}`}
                    >
                      {ROLE_META[u.role].label}
                    </span>
                    {!u.is_active && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#FF3030]/20 text-[#FF7A7A] border border-[#FF3030]/35">
                        Desactivado
                      </span>
                    )}
                    {u.require_mfa && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] bg-[#FF5A00]/12 text-[#FF8C52] border border-[#FF5A00]/30">
                        <ShieldCheck className="h-3 w-3" />
                        MFA requerido
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#8A8A8A]">
                    {u.email}
                    {u.team ? ` · Equipo: ${u.team.name}` : " · Sin equipo"}
                  </p>
                </div>

                <Button
                  variant="outlined"
                  size="sm"
                  leftIcon={<Settings2 className="h-3.5 w-3.5" />}
                  onClick={() => openEditUser(u)}
                >
                  Gestionar permisos
                </Button>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: OPERATIONAL TEAMS */}
      {tab === "equipos" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-3">
            {teams.map((t) => (
              <Card key={t.id} padding="sm" className="space-y-1">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#F2F2F2]">
                    {t.name}
                  </h3>
                  <span className="font-mono text-[11px] text-[#FF8C52]">
                    {t.slug}
                  </span>
                </div>
                <p className="text-xs text-[#8A8A8A]">
                  {t.description || "Área operativa activa."}
                </p>
              </Card>
            ))}
          </div>

          <Card className="lg:col-span-5 space-y-4">
            <h3 className="text-base font-semibold text-[#F2F2F2]">
              Crear nuevo equipo
            </h3>
            <form onSubmit={handleCreateTeam} className="space-y-3.5">
              <TextField
                label="Nombre del equipo"
                placeholder="Ej. Ciberseguridad SOC"
                value={teamName}
                required
                disabled={isCreatingTeam}
                onChange={(e) => {
                  const val = e.target.value;
                  setTeamName(val);
                  setTeamSlug(
                    val
                      .toLowerCase()
                      .normalize("NFD")
                      .replace(/[\u0300-\u036f]/g, "")
                      .replace(/[^a-z0-9]+/g, "-")
                      .replace(/^-|-$/g, "")
                  );
                }}
              />
              <TextField
                label="Identificador (slug)"
                placeholder="ciberseguridad-soc"
                value={teamSlug}
                required
                disabled={isCreatingTeam}
                onChange={(e) => setTeamSlug(e.target.value)}
              />
              <TextAreaField
                label="Descripción"
                rows={3}
                value={teamDesc}
                disabled={isCreatingTeam}
                onChange={(e) => setTeamDesc(e.target.value)}
                placeholder="Alcance operativo del equipo..."
              />
              <Button
                type="submit"
                variant="filled"
                loading={isCreatingTeam}
                leftIcon={<Plus className="h-4 w-4" />}
                className="w-full"
              >
                Registrar equipo
              </Button>
            </form>
          </Card>
        </div>
      )}

      {/* TAB 3: RESPONSE TEMPLATES (MACROS) */}
      {tab === "plantillas" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-3">
            {responseTemplates.length === 0 ? (
              <Card padding="sm" className="text-center py-8 text-xs text-[#8A8A8A]">
                Aún no hay plantillas registradas.
              </Card>
            ) : (
              responseTemplates.map((tpl) => {
                const team = teams.find((t) => t.id === tpl.team_id);
                return (
                  <Card key={tpl.id} padding="sm" className="space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-semibold text-[#F2F2F2]">
                            {tpl.title}
                          </h3>
                          <span className="rounded-md bg-[#FF5A00]/14 px-2 py-0.5 font-mono text-[11px] text-[#FF8C52]">
                            /{tpl.shortcut}
                          </span>
                          <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] text-[#A3A3A3]">
                            {team ? team.name : "Global"}
                          </span>
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={isSavingTemplate}
                        aria-label={`Eliminar plantilla ${tpl.title}`}
                        onClick={() => handleDeleteTemplate(tpl.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-[#FF7A7A]" />
                      </Button>
                    </div>
                    <p className="text-xs leading-relaxed text-[#A3A3A3] whitespace-pre-wrap">
                      {tpl.body}
                    </p>
                  </Card>
                );
              })
            )}
          </div>

          <Card className="lg:col-span-5 space-y-4">
            <div>
              <h3 className="text-base font-semibold text-[#F2F2F2]">
                Nueva respuesta rápida
              </h3>
              <p className="mt-0.5 text-xs text-[#8A8A8A]">
                Usa <code className="text-[#FF8C52]">{"{ticket}"}</code> y{" "}
                <code className="text-[#FF8C52]">{"{solicitante}"}</code> para
                autocompletar datos al insertar.
              </p>
            </div>
            <form onSubmit={handleCreateTemplate} className="space-y-3.5">
              <TextField
                label="Nombre de la plantilla"
                placeholder="Ej. Confirmación de acceso restablecido"
                value={tplTitle}
                required
                disabled={isSavingTemplate}
                onChange={(e) => {
                  const val = e.target.value;
                  setTplTitle(val);
                  setTplShortcut(
                    val
                      .toLowerCase()
                      .normalize("NFD")
                      .replace(/[\u0300-\u036f]/g, "")
                      .replace(/[^a-z0-9]+/g, "-")
                      .replace(/^-|-$/g, "")
                      .slice(0, 32)
                  );
                }}
              />
              <TextField
                label="Atajo"
                placeholder="acceso-restablecido"
                value={tplShortcut}
                required
                disabled={isSavingTemplate}
                onChange={(e) => setTplShortcut(e.target.value)}
              />
              <SelectField
                label="Alcance"
                value={tplTeamId}
                disabled={isSavingTemplate}
                onChange={(e) => setTplTeamId(e.target.value)}
                options={[
                  { value: "", label: "Global (todos los equipos)" },
                  ...teams.map((t) => ({ value: t.id, label: t.name })),
                ]}
              />
              <TextAreaField
                label="Texto de respuesta"
                rows={4}
                required
                value={tplBody}
                disabled={isSavingTemplate}
                onChange={(e) => setTplBody(e.target.value)}
                placeholder="Hola {solicitante}, respecto a tu ticket {ticket}..."
              />
              <Button
                type="submit"
                variant="filled"
                loading={isSavingTemplate}
                leftIcon={<Plus className="h-4 w-4" />}
                className="w-full"
              >
                Guardar plantilla
              </Button>
            </form>
          </Card>
        </div>
      )}

      {/* TAB 4: GLOBAL AUDIT TRAIL */}
      {tab === "auditoria" && (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#F2F2F2]">
                Registro Global de Auditoría
              </h2>
              <p className="text-xs text-[#777777]">
                Trazabilidad inmutable de tickets, estados, asignaciones y
                cambios de permisos.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                aria-label="Filtrar eventos de auditoría"
                value={auditFilter}
                onChange={(e) =>
                  setAuditFilter(e.target.value as "todas" | AuditAction)
                }
                className="h-9 rounded-[10px] bg-[#121212] border border-white/12 px-3 text-xs text-[#F2F2F2]"
              >
                <option value="todas">Todas las acciones</option>
                {(Object.keys(AUDIT_ACTION_LABELS) as AuditAction[]).map(
                  (act) => (
                    <option key={act} value={act}>
                      {AUDIT_ACTION_LABELS[act]}
                    </option>
                  )
                )}
              </select>

              <a
                href={
                  auditFilter === "todas"
                    ? "/api/export/audit"
                    : `/api/export/audit?action=${encodeURIComponent(auditFilter)}`
                }
                download
              >
                <Button
                  variant="outlined"
                  size="sm"
                  leftIcon={<Download className="h-3.5 w-3.5" />}
                >
                  Exportar CSV
                </Button>
              </a>
            </div>
          </div>

          <AuditTimeline logs={filteredAudit} showTicketLink />
        </Card>
      )}

      {/* Edit User Role & Permissions Dialog */}
      <Dialog
        open={Boolean(editingUser)}
        onClose={() => setEditingUser(null)}
        title="Modificar permisos de usuario"
        description={
          editingUser
            ? `Configurando acceso para ${editingUser.full_name || editingUser.email}. Todo cambio queda registrado en auditoría.`
            : undefined
        }
        confirmLabel="Aplicar permisos"
        loading={isSavingUser}
        onConfirm={handleConfirmUserUpdate}
      >
        {editingUser && (
          <div className="space-y-4">
            <SelectField
              label="Rol en la plataforma"
              value={editRole}
              disabled={editingUser.id === currentAdminId || isSavingUser}
              onChange={(e) => {
                const nextRole = e.target.value as AppRole;
                setEditRole(nextRole);
                if (
                  nextRole === "supervisor" ||
                  nextRole === "administrador"
                ) {
                  setEditRequireMfa(true);
                }
              }}
              options={APP_ROLES.map((r) => ({
                value: r,
                label: `${ROLE_META[r].label} — ${ROLE_META[r].description}`,
              }))}
            />

            <SelectField
              label="Equipo operativo asignado"
              value={editTeamId}
              disabled={isSavingUser}
              onChange={(e) => setEditTeamId(e.target.value)}
              options={[
                { value: "", label: "— Sin equipo asignado —" },
                ...teams.map((t) => ({ value: t.id, label: t.name })),
              ]}
            />

            <div className="space-y-2 pt-1">
              <label className="flex items-center gap-2.5 text-xs text-[#D4D4D4] cursor-pointer">
                <input
                  type="checkbox"
                  checked={editRequireMfa}
                  onChange={(e) => setEditRequireMfa(e.target.checked)}
                  className="accent-[#FF5A00]"
                />
                <span>Requerir configuración de MFA (TOTP)</span>
              </label>

              <label className="flex items-center gap-2.5 text-xs text-[#D4D4D4] cursor-pointer">
                <input
                  type="checkbox"
                  checked={editActive}
                  disabled={editingUser.id === currentAdminId}
                  onChange={(e) => setEditActive(e.target.checked)}
                  className="accent-[#FF5A00]"
                />
                <span>Cuenta habilitada para operar</span>
              </label>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
