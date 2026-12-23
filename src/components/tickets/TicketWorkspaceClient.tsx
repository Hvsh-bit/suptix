"use client";

import React, { useState, useTransition } from "react";
import {
  Clock,
  Download,
  FileText,
  History,
  Lock,
  MessageSquare,
  Paperclip,
  Pencil,
  RefreshCw,
  Send,
  Shield,
  Sparkles,
  Upload,
  UserPlus,
  X,
} from "lucide-react";
import {
  addTicketCommentAction,
  editTicketDetailsAction,
  getAttachmentDownloadUrlAction,
  grantTicketAgentAccessAction,
  revokeTicketAgentAccessAction,
  transitionTicketStatusAction,
  updateTicketManagementAction,
  uploadTicketFilesAction,
} from "@/actions/tickets.actions";
import {
  ALLOWED_ATTACHMENT_TYPES,
  formatTicketCode,
  getAllowedNextStatuses,
  PRIORITY_META,
  ROLE_META,
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  TICKET_STATUS_META,
} from "@/lib/constants";
import { formatDateTime } from "@/lib/date";
import { evaluateTicketSla, expandMacroTemplate } from "@/lib/sla";
import type {
  AppRole,
  ResponseTemplateRow,
  TeamRow,
  TicketPriority,
  TicketStatus,
} from "@/types/database.types";
import type {
  AttachmentWithUploader,
  AuditLogWithRelations,
  CommentWithAuthor,
  ProfileSummary,
  TicketWithRelations,
} from "@/services/tickets.service";
import { AuditTimeline } from "@/components/tickets/AuditTimeline";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Dialog } from "@/components/ui/Dialog";
import { FileUploadDropzone } from "@/components/ui/file-upload-dropzone";
import { useSnackbar } from "@/components/ui/Snackbar";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Tabs } from "@/components/ui/Tabs";
import {
  SelectField,
  TextAreaField,
  TextField,
} from "@/components/ui/TextField";

interface TicketWorkspaceClientProps {
  viewerId: string;
  viewerRole: AppRole;
  ticket: TicketWithRelations;
  comments: CommentWithAuthor[];
  attachments: AttachmentWithUploader[];
  auditLogs: AuditLogWithRelations[];
  authorizedAgents: Array<{
    ticket_id: string;
    agent_id: string;
    granted_by: string;
    created_at: string;
    agent: ProfileSummary | null;
  }>;
  teams: TeamRow[];
  assignableStaff: ProfileSummary[];
  responseTemplates?: ResponseTemplateRow[];
}

export function TicketWorkspaceClient({
  viewerId,
  viewerRole,
  ticket,
  comments,
  attachments,
  auditLogs,
  authorizedAgents,
  teams,
  assignableStaff,
  responseTemplates = [],
}: TicketWorkspaceClientProps) {
  const { showSnackbar } = useSnackbar();
  const [activeTab, setActiveTab] = useState<
    "conversacion" | "archivos" | "auditoria"
  >("conversacion");

  // Controlled State Transition Dialog
  const [targetStatus, setTargetStatus] = useState<TicketStatus | null>(null);
  const [transitionNote, setTransitionNote] = useState("");
  const [isTransitioning, startTransitioning] = useTransition();

  // Comment Composer
  const [commentBody, setCommentBody] = useState("");
  const [isInternalNote, setIsInternalNote] = useState(false);
  const [isCommenting, startCommenting] = useTransition();

  // Attachment Upload (Drag & Drop) / Signed Download
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [uploadFiles, setUploadFiles] = useState<File[]>([]);
  const [dropzoneResetKey, setDropzoneResetKey] = useState(0);
  const [isUploading, startUploading] = useTransition();

  // Controlled Ticket Edit Dialog
  const [editOpen, setEditOpen] = useState(false);
  const [editTitle, setEditTitle] = useState(ticket.title);
  const [editCategory, setEditCategory] = useState(ticket.category);
  const [editDescription, setEditDescription] = useState(ticket.description);
  const [isEditingTicket, startEditingTicket] = useTransition();

  // Supervisor / Admin Management Panel
  const [assignedTo, setAssignedTo] = useState(ticket.assigned_to ?? "");
  const [teamId, setTeamId] = useState(ticket.team_id);
  const [priority, setPriority] = useState<TicketPriority>(ticket.priority);
  const [extraAgentId, setExtraAgentId] = useState("");
  const [isManaging, startManaging] = useTransition();

  const code = formatTicketCode(ticket.ticket_number);
  const canSupervise =
    viewerRole === "supervisor" || viewerRole === "administrador";
  const isStaff = viewerRole !== "cliente";
  const allowedNextStatuses = getAllowedNextStatuses(ticket.status, viewerRole);
  const isCompletedLocked =
    ticket.status === "completado" && !canSupervise;
  const canEditDetails =
    (viewerRole === "cliente" &&
      ticket.created_by === viewerId &&
      ticket.status === "pendiente") ||
    (isStaff && ticket.status !== "completado");

  const sla = evaluateTicketSla(ticket);
  const requesterDisplayName =
    ticket.creator?.full_name || ticket.creator?.email || "Cliente";

  const categoryLabel =
    TICKET_CATEGORIES.find((c) => c.value === ticket.category)?.label ??
    ticket.category;

  function handleConfirmStatusChange() {
    if (!targetStatus) return;
    startTransitioning(async () => {
      const res = await transitionTicketStatusAction({
        ticketId: ticket.id,
        nextStatus: targetStatus,
        note: transitionNote.trim() || undefined,
      });
      if (res.ok) {
        showSnackbar(res.message ?? "Estado actualizado.", "success");
        setTargetStatus(null);
        setTransitionNote("");
      } else {
        showSnackbar(res.error ?? "Error al cambiar el estado.", "error");
      }
    });
  }

  function handleCommentSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const formData = new FormData(formEl);
    formData.set("ticketId", ticket.id);
    formData.set("isInternal", isInternalNote ? "true" : "false");

    startCommenting(async () => {
      const res = await addTicketCommentAction(formData);
      if (res.ok) {
        setCommentBody("");
        setIsInternalNote(false);
        formEl.reset();
        if (res.data?.warnings?.length) {
          showSnackbar(
            `Respuesta enviada con observaciones: ${res.data.warnings.join("; ")}`,
            "info"
          );
        } else {
          showSnackbar(res.message ?? "Respuesta registrada.", "success");
        }
      } else {
        showSnackbar(res.error ?? "No se pudo enviar la respuesta.", "error");
      }
    });
  }

  function handleStandaloneUpload(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (uploadFiles.length === 0) {
      showSnackbar("Arrastra o selecciona al menos un archivo válido.", "error");
      return;
    }

    const formData = new FormData();
    formData.set("ticketId", ticket.id);
    for (const file of uploadFiles) {
      formData.append("attachments", file);
    }

    startUploading(async () => {
      const res = await uploadTicketFilesAction(formData);
      if (res.ok) {
        setUploadFiles([]);
        setDropzoneResetKey((k) => k + 1);
        showSnackbar(res.message ?? "Archivo subido.", "success");
      } else {
        showSnackbar(res.error ?? "Error al subir el archivo.", "error");
      }
    });
  }

  function handleSaveTicketEdit() {
    startEditingTicket(async () => {
      const res = await editTicketDetailsAction({
        ticketId: ticket.id,
        title: editTitle,
        category: editCategory,
        description: editDescription,
      });
      if (res.ok) {
        setEditOpen(false);
        showSnackbar(res.message ?? "Ticket actualizado.", "success");
      } else {
        showSnackbar(res.error ?? "No se pudo actualizar el ticket.", "error");
      }
    });
  }

  function handleInsertMacro(template: ResponseTemplateRow) {
    const expanded = expandMacroTemplate(template.body, {
      ticketCode: code,
      requesterName: requesterDisplayName,
    });
    setCommentBody((prev) =>
      prev.trim().length > 0 ? `${prev.trimEnd()}\n\n${expanded}` : expanded
    );
    showSnackbar(`Plantilla "${template.title}" insertada.`, "info");
  }

  async function handleSignedDownload(attachmentId: string) {
    setDownloadingId(attachmentId);
    try {
      const res = await getAttachmentDownloadUrlAction(attachmentId);
      if (!res.ok || !res.data) {
        showSnackbar(
          res.error ?? "No tienes permisos para descargar este archivo.",
          "error"
        );
        return;
      }
      window.open(res.data.signedUrl, "_blank", "noopener,noreferrer");
      showSnackbar(
        `Enlace temporal firmado generado (expira en ${res.data.expiresIn}s).`,
        "info"
      );
    } finally {
      setDownloadingId(null);
    }
  }

  function handleSaveManagement(e: React.FormEvent) {
    e.preventDefault();
    startManaging(async () => {
      const res = await updateTicketManagementAction({
        ticketId: ticket.id,
        assignedTo: assignedTo || null,
        teamId,
        priority,
      });
      if (res.ok) {
        showSnackbar(res.message ?? "Configuración guardada.", "success");
      } else {
        showSnackbar(res.error ?? "Error al actualizar asignación.", "error");
      }
    });
  }

  function handleGrantExtraAgent() {
    if (!extraAgentId) return;
    startManaging(async () => {
      const res = await grantTicketAgentAccessAction({
        ticketId: ticket.id,
        agentId: extraAgentId,
      });
      if (res.ok) {
        setExtraAgentId("");
        showSnackbar(res.message ?? "Agente autorizado.", "success");
      } else {
        showSnackbar(res.error ?? "Error al autorizar agente.", "error");
      }
    });
  }

  function handleRevokeExtraAgent(agentId: string) {
    startManaging(async () => {
      const res = await revokeTicketAgentAccessAction({
        ticketId: ticket.id,
        agentId,
      });
      if (res.ok) {
        showSnackbar(res.message ?? "Autorización revocada.", "info");
      } else {
        showSnackbar(res.error ?? "Error al revocar acceso.", "error");
      }
    });
  }

  const secondaryAgentCandidates = assignableStaff.filter(
    (s) =>
      s.role === "agente" &&
      s.id !== ticket.assigned_to &&
      !authorizedAgents.some((a) => a.agent_id === s.id)
  );

  return (
    <div className="space-y-6">
      {/* Top Ticket Header Card */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono text-sm font-semibold text-[#FF5A00]">
                {code}
              </span>
              <StatusBadge status={ticket.status} />
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                  PRIORITY_META[ticket.priority].badgeClass
                }`}
              >
                Prioridad {PRIORITY_META[ticket.priority].label}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs bg-white/5 border border-white/10 text-[#A3A3A3]">
                {categoryLabel}
              </span>
              <span
                title={sla.detail}
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${sla.badgeClass}`}
              >
                <Clock className="h-3 w-3" aria-hidden="true" />
                <span>{sla.label}</span>
              </span>
            </div>

            <h1 className="text-xl sm:text-2xl font-semibold text-[#F2F2F2] tracking-tight">
              {ticket.title}
            </h1>
          </div>

          {/* Controlled Edit + State Transition Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            {canEditDetails && (
              <Button
                variant="outlined"
                size="sm"
                leftIcon={<Pencil className="h-3.5 w-3.5" />}
                onClick={() => {
                  setEditTitle(ticket.title);
                  setEditCategory(ticket.category);
                  setEditDescription(ticket.description);
                  setEditOpen(true);
                }}
              >
                Editar
              </Button>
            )}

            {allowedNextStatuses.map((nextSt) => (
              <Button
                key={nextSt}
                variant={nextSt === "completado" ? "filled" : "tonal"}
                size="sm"
                leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                onClick={() => setTargetStatus(nextSt)}
              >
                Pasar a {TICKET_STATUS_META[nextSt].label}
              </Button>
            ))}
          </div>
        </div>

        <div className="rounded-[16px] bg-[#111111] border border-white/8 p-4 text-sm text-[#D8D8D8] whitespace-pre-wrap leading-relaxed">
          {ticket.description}
        </div>
      </Card>

      {/* Workspace Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Tabs Area */}
        <div className="lg:col-span-8 space-y-5">
          <Tabs
            ariaLabel="Secciones del ticket"
            activeTab={activeTab}
            onChange={setActiveTab}
            tabs={[
              {
                id: "conversacion",
                label: "Respuestas",
                count: comments.length,
                icon: <MessageSquare className="h-4 w-4" />,
              },
              {
                id: "archivos",
                label: "Archivos Privados",
                count: attachments.length,
                icon: <Paperclip className="h-4 w-4" />,
              },
              {
                id: "auditoria",
                label: "Historial y Auditoría",
                count: auditLogs.length,
                icon: <History className="h-4 w-4" />,
              },
            ]}
          />

          {/* TAB 1: CONVERSATION */}
          {activeTab === "conversacion" && (
            <div className="space-y-4">
              {comments.length === 0 ? (
                <Card className="text-center py-8 text-xs text-[#8A8A8A]">
                  Todavía no hay respuestas registradas en este ticket.
                </Card>
              ) : (
                <div className="space-y-3">
                  {comments.map((comment) => {
                    const authorRole = comment.author?.role ?? "cliente";
                    return (
                      <Card
                        key={comment.id}
                        padding="sm"
                        className={
                          comment.is_internal
                            ? "border-amber-400/35 bg-amber-950/15"
                            : ""
                        }
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-semibold text-[#F2F2F2]">
                              {comment.author?.full_name ||
                                comment.author?.email ||
                                "Usuario"}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${ROLE_META[authorRole].badgeClass}`}
                            >
                              {ROLE_META[authorRole].label}
                            </span>
                            {comment.is_internal && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-400/30">
                                <Lock className="h-2.5 w-2.5" />
                                Nota interna (solo equipo)
                              </span>
                            )}
                          </div>
                          <time className="text-[11px] text-[#777777]">
                            {formatDateTime(comment.created_at)}
                          </time>
                        </div>
                        <p className="text-sm text-[#E0E0E0] whitespace-pre-wrap leading-relaxed">
                          {comment.body}
                        </p>
                      </Card>
                    );
                  })}
                </div>
              )}

              {/* Reply Composer */}
              {isCompletedLocked ? (
                <Card padding="sm" className="text-xs text-[#8A8A8A] text-center">
                  Este ticket se encuentra en estado{" "}
                  <strong className="text-[#CBFA48]">Completado</strong>. Para
                  añadir nuevos antecedentes, solicita su reapertura o crea un
                  nuevo ticket.
                </Card>
              ) : (
                <Card className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#F2F2F2]">
                      Añadir respuesta
                    </h3>
                    {isStaff && responseTemplates.length > 0 && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#8A8A8A]">
                        <Sparkles
                          className="h-3 w-3 text-[#FF5A00]"
                          aria-hidden="true"
                        />
                        <span>Respuestas rápidas</span>
                      </span>
                    )}
                  </div>

                  {isStaff && responseTemplates.length > 0 && (
                    <div
                      aria-label="Plantillas de respuesta rápida"
                      className="flex flex-wrap gap-1.5"
                    >
                      {responseTemplates.map((tpl) => (
                        <button
                          key={tpl.id}
                          type="button"
                          disabled={isCommenting}
                          onClick={() => handleInsertMacro(tpl)}
                          title={tpl.body}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/10 bg-[#121212] px-2.5 py-1 text-[11px] font-medium text-[#D4D4D4] transition-colors hover:border-[#FF5A00]/50 hover:bg-[#FF5A00]/12 hover:text-[#F2F2F2] disabled:opacity-50"
                        >
                          <span className="font-mono text-[10px] text-[#FF8C52]">
                            /{tpl.shortcut}
                          </span>
                          <span>{tpl.title}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  <form onSubmit={handleCommentSubmit} className="space-y-4">
                    <TextAreaField
                      name="body"
                      label="Mensaje"
                      rows={4}
                      required
                      value={commentBody}
                      onChange={(e) => setCommentBody(e.target.value)}
                      disabled={isCommenting}
                      placeholder={
                        isInternalNote
                          ? "Escribe una nota técnica interna visible solo para agentes, supervisores y administradores..."
                          : "Escribe una respuesta clara para el seguimiento del ticket..."
                      }
                    />

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-2">
                        <input
                          name="attachments"
                          type="file"
                          multiple
                          disabled={isCommenting}
                          accept=".png,.jpg,.jpeg,.webp,.pdf,.txt,.docx,.xlsx"
                          aria-label="Adjuntar archivos a la respuesta"
                          className="block text-xs text-[#A3A3A3] file:mr-2.5 file:py-1 file:px-2.5 file:rounded-[8px] file:border-0 file:text-xs file:font-medium file:bg-white/8 file:text-[#F2F2F2] hover:file:bg-white/14 file:cursor-pointer"
                        />

                        {isStaff && (
                          <label className="inline-flex items-center gap-2 text-xs text-[#C4C4C4] cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={isInternalNote}
                              onChange={(e) =>
                                setIsInternalNote(e.target.checked)
                              }
                              className="rounded border-white/20 accent-[#FF5A00]"
                            />
                            <span>
                              Registrar como nota interna (visible solo para el
                              equipo)
                            </span>
                          </label>
                        )}
                      </div>

                      <Button
                        type="submit"
                        variant="filled"
                        loading={isCommenting}
                        leftIcon={<Send className="h-3.5 w-3.5" />}
                      >
                        {isInternalNote
                          ? "Guardar nota interna"
                          : "Enviar respuesta"}
                      </Button>
                    </div>
                  </form>
                </Card>
              )}
            </div>
          )}

          {/* TAB 2: PRIVATE ATTACHMENTS */}
          {activeTab === "archivos" && (
            <div className="space-y-4">
              {!isCompletedLocked && (
                <form onSubmit={handleStandaloneUpload} className="space-y-3">
                  <FileUploadDropzone
                    key={dropzoneResetKey}
                    maxFiles={5}
                    disabled={isUploading}
                    onFilesChange={setUploadFiles}
                  />
                  {uploadFiles.length > 0 && (
                    <div className="flex justify-end">
                      <Button
                        type="submit"
                        variant="filled"
                        size="sm"
                        loading={isUploading}
                        leftIcon={<Upload className="h-3.5 w-3.5" />}
                      >
                        Subir{" "}
                        {uploadFiles.length === 1
                          ? "1 archivo"
                          : `${uploadFiles.length} archivos`}
                      </Button>
                    </div>
                  )}
                </form>
              )}

              {attachments.length === 0 ? (
                <Card className="text-center py-8 text-xs text-[#8A8A8A]">
                  Este ticket no contiene archivos adjuntos.
                </Card>
              ) : (
                <div className="space-y-2.5">
                  {attachments.map((att) => {
                    const typeLabel =
                      ALLOWED_ATTACHMENT_TYPES[att.mime_type]?.label ??
                      att.mime_type;
                    return (
                      <Card
                        key={att.id}
                        padding="sm"
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="h-9 w-9 rounded-[10px] bg-[#FF5A00]/14 text-[#FF8C52] flex items-center justify-center shrink-0">
                            <FileText className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[#F2F2F2] truncate">
                              {att.file_name}
                            </p>
                            <p className="text-[11px] text-[#8A8A8A]">
                              {typeLabel} · {(att.byte_size / 1024).toFixed(1)}{" "}
                              KB · Subido por{" "}
                              {att.uploader?.full_name ||
                                att.uploader?.email ||
                                "Usuario"}
                            </p>
                          </div>
                        </div>

                        <Button
                          variant="outlined"
                          size="sm"
                          loading={downloadingId === att.id}
                          leftIcon={<Download className="h-3.5 w-3.5" />}
                          onClick={() => handleSignedDownload(att.id)}
                        >
                          Descargar (URL firmada)
                        </Button>
                      </Card>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: IMMUTABLE AUDIT LOG */}
          {activeTab === "auditoria" && (
            <Card className="space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-[#F2F2F2]">
                  Trazabilidad completa del ticket
                </h3>
                <p className="text-xs text-[#777777]">
                  Registro cronológico e inmutable de todos los cambios del
                  ticket.
                </p>
              </div>
              <AuditTimeline logs={auditLogs} />
            </Card>
          )}
        </div>

        {/* Right Metadata & Supervisor Management Column */}
        <aside className="lg:col-span-4 space-y-5">
          <Card className="space-y-3.5">
            <h2 className="text-sm font-semibold text-[#F2F2F2]">
              Ficha del Ticket
            </h2>
            <dl className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#777777]">Estado actual</dt>
                <dd>
                  <StatusBadge status={ticket.status} size="sm" />
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#777777]">Solicitante</dt>
                <dd className="text-[#F2F2F2] font-medium text-right">
                  {ticket.creator?.full_name || ticket.creator?.email}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#777777]">Área operativa</dt>
                <dd className="text-[#D4D4D4] text-right">
                  {ticket.team?.name ?? "General"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#777777]">Responsable</dt>
                <dd className="text-[#D4D4D4] text-right">
                  {ticket.assignee?.full_name || "Sin asignar"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#777777]">Creado</dt>
                <dd className="text-[#A3A3A3]">
                  {formatDateTime(ticket.created_at)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#777777]">Objetivo SLA</dt>
                <dd className="text-right">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${sla.badgeClass}`}
                  >
                    {sla.detail}
                  </span>
                </dd>
              </div>
              {ticket.completed_at && (
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[#777777]">Completado</dt>
                  <dd className="text-[#CBFA48]">
                    {formatDateTime(ticket.completed_at)}
                  </dd>
                </div>
              )}
            </dl>
          </Card>

          {/* Supervisor & Admin Ticket Management Panel */}
          {canSupervise && (
            <Card className="space-y-4">
              <div className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-[#FF5A00]" />
                <h2 className="text-sm font-semibold text-[#F2F2F2]">
                  Supervisión y Asignación
                </h2>
              </div>

              <form onSubmit={handleSaveManagement} className="space-y-3.5">
                <SelectField
                  label="Responsable principal"
                  value={assignedTo}
                  disabled={isManaging}
                  onChange={(e) => setAssignedTo(e.target.value)}
                  options={[
                    { value: "", label: "— Sin asignar —" },
                    ...assignableStaff.map((staff) => ({
                      value: staff.id,
                      label: `${staff.full_name || staff.email} (${ROLE_META[staff.role].label})`,
                    })),
                  ]}
                />

                <SelectField
                  label="Equipo operativo"
                  value={teamId}
                  disabled={isManaging}
                  onChange={(e) => setTeamId(e.target.value)}
                  options={teams.map((t) => ({ value: t.id, label: t.name }))}
                />

                <SelectField
                  label="Prioridad"
                  value={priority}
                  disabled={isManaging}
                  onChange={(e) =>
                    setPriority(e.target.value as TicketPriority)
                  }
                  options={TICKET_PRIORITIES.map((p) => ({
                    value: p,
                    label: PRIORITY_META[p].label,
                  }))}
                />

                <Button
                  type="submit"
                  variant="tonal"
                  size="sm"
                  loading={isManaging}
                  className="w-full"
                >
                  Guardar asignación
                </Button>
              </form>

              {/* Collaborative Agent Authorizations */}
              <div className="pt-4 border-t border-white/10 space-y-3">
                <p className="text-xs font-semibold text-[#D4D4D4]">
                  Agentes colaboradores autorizados
                </p>

                {authorizedAgents.length === 0 ? (
                  <p className="text-[11px] text-[#777777]">
                    Solo el responsable principal tiene acceso directo como
                    Agente.
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {authorizedAgents.map((auth) => (
                      <li
                        key={auth.agent_id}
                        className="flex items-center justify-between gap-2 rounded-[10px] bg-white/[0.04] px-2.5 py-1.5 text-xs"
                      >
                        <span className="truncate text-[#F2F2F2]">
                          {auth.agent?.full_name || auth.agent?.email}
                        </span>
                        <button
                          type="button"
                          aria-label="Revocar autorización"
                          disabled={isManaging}
                          onClick={() => handleRevokeExtraAgent(auth.agent_id)}
                          className="p-1 text-[#8A8A8A] hover:text-[#FF3030] cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                {secondaryAgentCandidates.length > 0 && (
                  <div className="flex items-center gap-2">
                    <select
                      aria-label="Seleccionar agente colaborador"
                      value={extraAgentId}
                      onChange={(e) => setExtraAgentId(e.target.value)}
                      className="flex-1 h-8 rounded-[10px] bg-[#121212] border border-white/12 px-2.5 text-xs text-[#F2F2F2]"
                    >
                      <option value="">Autorizar otro agente...</option>
                      {secondaryAgentCandidates.map((ag) => (
                        <option key={ag.id} value={ag.id}>
                          {ag.full_name || ag.email}
                        </option>
                      ))}
                    </select>
                    <Button
                      variant="outlined"
                      size="sm"
                      disabled={!extraAgentId || isManaging}
                      leftIcon={<UserPlus className="h-3.5 w-3.5" />}
                      onClick={handleGrantExtraAgent}
                    >
                      Autorizar
                    </Button>
                  </div>
                )}
              </div>
            </Card>
          )}
        </aside>
      </div>

      {/* Controlled Ticket Edit Dialog */}
      <Dialog
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title={`Editar ticket ${code}`}
        description="Los cambios realizados quedarán registrados automáticamente en el historial del ticket."
        confirmLabel="Guardar cambios"
        loading={isEditingTicket}
        onConfirm={handleSaveTicketEdit}
      >
        <div className="space-y-3.5">
          <TextField
            label="Asunto"
            value={editTitle}
            maxLength={160}
            required
            disabled={isEditingTicket}
            onChange={(e) => setEditTitle(e.target.value)}
          />
          <SelectField
            label="Categoría"
            value={editCategory}
            disabled={isEditingTicket}
            onChange={(e) => setEditCategory(e.target.value)}
            options={TICKET_CATEGORIES}
          />
          <TextAreaField
            label="Descripción detallada"
            rows={5}
            maxLength={8000}
            required
            disabled={isEditingTicket}
            value={editDescription}
            onChange={(e) => setEditDescription(e.target.value)}
          />
        </div>
      </Dialog>

      {/* Confirmation Dialog for Controlled State Transition */}
      <Dialog
        open={Boolean(targetStatus)}
        onClose={() => {
          setTargetStatus(null);
          setTransitionNote("");
        }}
        title="Confirmar transición de estado"
        description={
          targetStatus
            ? targetStatus === "en_revision" && !ticket.assigned_to
              ? `Cambiarás el estado de ${code} a "En revisión" y quedarás asignado automáticamente como responsable del ticket.`
              : `Cambiarás el estado de ${code} desde "${TICKET_STATUS_META[ticket.status].label}" hacia "${TICKET_STATUS_META[targetStatus].label}".`
            : undefined
        }
        confirmLabel="Confirmar cambio"
        loading={isTransitioning}
        onConfirm={handleConfirmStatusChange}
      >
        <TextAreaField
          label="Comentario de respaldo (opcional)"
          rows={3}
          value={transitionNote}
          onChange={(e) => setTransitionNote(e.target.value)}
          placeholder="Ej. Se validaron registros y se entrega solución definitiva al cliente..."
        />
      </Dialog>
    </div>
  );
}
