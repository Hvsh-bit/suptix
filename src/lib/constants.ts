import type {
  AppRole,
  AuditAction,
  TicketPriority,
  TicketStatus,
} from "../types/database.types.ts";

/**
 * Exact 3 Ticket States mandated by platform architecture.
 * Do NOT add additional states.
 */
export const TICKET_STATUSES = [
  "pendiente",
  "en_revision",
  "completado",
] as const satisfies readonly TicketStatus[];

export interface TicketStatusMeta {
  value: TicketStatus;
  label: string;
  hex: string;
  dotColorClass: string;
  badgeBgClass: string;
  badgeBorderClass: string;
  textColorClass: string;
  description: string;
}

export const TICKET_STATUS_META: Record<TicketStatus, TicketStatusMeta> = {
  pendiente: {
    value: "pendiente",
    label: "Pendiente",
    hex: "#FF3030",
    dotColorClass: "bg-[#FF3030] shadow-[0_0_8px_rgba(255,48,48,0.65)]",
    badgeBgClass: "bg-[#FF3030]/12",
    badgeBorderClass: "border-[#FF3030]/35",
    textColorClass: "text-[#FF7A7A]",
    description: "Ticket registrado en espera de revisión por el equipo.",
  },
  en_revision: {
    value: "en_revision",
    label: "En revisión",
    hex: "#FF5A00",
    dotColorClass: "bg-[#FF5A00] shadow-[0_0_8px_rgba(255,90,0,0.65)]",
    badgeBgClass: "bg-[#FF5A00]/12",
    badgeBorderClass: "border-[#FF5A00]/40",
    textColorClass: "text-[#FF8547]",
    description: "Ticket en análisis activo o gestión por un responsable.",
  },
  completado: {
    value: "completado",
    label: "Completado",
    hex: "#B7F000",
    dotColorClass: "bg-[#B7F000] shadow-[0_0_8px_rgba(183,240,0,0.6)]",
    badgeBgClass: "bg-[#B7F000]/12",
    badgeBorderClass: "border-[#B7F000]/35",
    textColorClass: "text-[#CBFA48]",
    description: "Solicitud resuelta y cerrada con registro de auditoría.",
  },
};

/**
 * Controlled state transitions enforced identically in UI, Server Actions, and PostgreSQL triggers.
 */
export function getAllowedNextStatuses(
  currentStatus: TicketStatus,
  role: AppRole
): TicketStatus[] {
  if (role === "cliente") {
    return [];
  }

  switch (currentStatus) {
    case "pendiente":
      return ["en_revision"];
    case "en_revision":
      return ["completado", "pendiente"];
    case "completado":
      // Only Supervisor and Administrador can reopen a completed ticket
      return role === "supervisor" || role === "administrador"
        ? ["en_revision"]
        : [];
    default:
      return [];
  }
}

export function isValidStatusTransition(
  from: TicketStatus,
  to: TicketStatus,
  role: AppRole
): boolean {
  if (from === to) return false;
  return getAllowedNextStatuses(from, role).includes(to);
}

export const APP_ROLES = [
  "cliente",
  "agente",
  "supervisor",
  "administrador",
] as const satisfies readonly AppRole[];

export const ROLE_META: Record<
  AppRole,
  { label: string; description: string; defaultHome: string; badgeClass: string }
> = {
  cliente: {
    label: "Cliente",
    description: "Crea tickets propios, adjunta respaldos y consulta su estado.",
    defaultHome: "/tickets",
    badgeClass: "bg-white/6 text-[#F2F2F2] border-white/15",
  },
  agente: {
    label: "Agente",
    description: "Consulta, responde y gestiona únicamente tickets autorizados.",
    defaultHome: "/dashboard",
    badgeClass: "bg-[#FF5A00]/15 text-[#FF8547] border-[#FF5A00]/35",
  },
  supervisor: {
    label: "Supervisor",
    description: "Supervisa, asigna y gestiona todos los tickets de su equipo.",
    defaultHome: "/dashboard",
    badgeClass: "bg-amber-500/15 text-amber-300 border-amber-400/35",
  },
  administrador: {
    label: "Administrador",
    description: "Gestiona usuarios, roles, equipos, configuración y auditoría global.",
    defaultHome: "/dashboard",
    badgeClass: "bg-[#B7F000]/15 text-[#CBFA48] border-[#B7F000]/35",
  },
};

export const TICKET_PRIORITIES = [
  "baja",
  "media",
  "alta",
  "critica",
] as const satisfies readonly TicketPriority[];

export const PRIORITY_META: Record<
  TicketPriority,
  { label: string; badgeClass: string }
> = {
  baja: {
    label: "Baja",
    badgeClass: "bg-white/5 text-[#A8A8A8] border-white/12",
  },
  media: {
    label: "Media",
    badgeClass: "bg-sky-500/12 text-sky-300 border-sky-400/25",
  },
  alta: {
    label: "Alta",
    badgeClass: "bg-[#FF5A00]/14 text-[#FF8547] border-[#FF5A00]/35",
  },
  critica: {
    label: "Crítica",
    badgeClass: "bg-[#FF3030]/16 text-[#FF7A7A] border-[#FF3030]/40",
  },
};

export const TICKET_CATEGORIES = [
  { value: "soporte-acceso", label: "Acceso y Autenticación" },
  { value: "incidencia-tecnica", label: "Incidencia Técnica" },
  { value: "facturacion", label: "Facturación y Pagos" },
  { value: "requerimiento", label: "Requerimiento Operativo" },
  { value: "seguridad", label: "Seguridad y Permisos" },
  { value: "general", label: "Consulta General" },
] as const;

export const AUDIT_ACTION_LABELS: Record<AuditAction, string> = {
  creacion_ticket: "Creación de ticket",
  modificacion: "Modificación de campos",
  cambio_estado: "Cambio de estado",
  asignacion: "Asignación de responsable",
  respuesta: "Respuesta registrada",
  cierre: "Cierre de ticket",
  cambio_permisos: "Cambio de rol / permisos",
};

export const PRIVATE_STORAGE_BUCKET = "ticket-attachments";
export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024; // 10 MiB
export const SIGNED_URL_EXPIRES_SECONDS = 120; // 2 minutes strict expiry

export const ALLOWED_ATTACHMENT_TYPES: Record<
  string,
  { extensions: readonly string[]; label: string }
> = {
  "image/png": { extensions: [".png"], label: "Imagen PNG" },
  "image/jpeg": { extensions: [".jpg", ".jpeg"], label: "Imagen JPEG" },
  "image/webp": { extensions: [".webp"], label: "Imagen WebP" },
  "application/pdf": { extensions: [".pdf"], label: "Documento PDF" },
  "text/plain": { extensions: [".txt"], label: "Texto plano" },
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": {
    extensions: [".docx"],
    label: "Documento Word (DOCX)",
  },
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": {
    extensions: [".xlsx"],
    label: "Planilla Excel (XLSX)",
  },
};

export function formatTicketCode(ticketNumber: number): string {
  return `TK-${String(ticketNumber).padStart(4, "0")}`;
}
