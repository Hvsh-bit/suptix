import { z } from "zod";
import {
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
} from "../constants.ts";

const categoryValues = TICKET_CATEGORIES.map((c) => c.value) as [
  string,
  ...string[],
];

export const createTicketSchema = z.object({
  title: z
    .string()
    .trim()
    .min(5, "El asunto debe tener al menos 5 caracteres.")
    .max(160, "El asunto no puede exceder 160 caracteres."),
  description: z
    .string()
    .trim()
    .min(10, "Describe el caso con al menos 10 caracteres.")
    .max(8000, "La descripción no puede exceder 8000 caracteres."),
  category: z.enum(categoryValues, {
    error: "Selecciona una categoría válida.",
  }),
  priority: z.enum(TICKET_PRIORITIES, {
    error: "Selecciona una prioridad válida.",
  }),
  teamId: z.string().uuid("Selecciona un área operativa válida.").optional(),
});

export const updateTicketStatusSchema = z.object({
  ticketId: z.string().uuid("ID de ticket inválido."),
  nextStatus: z.enum(TICKET_STATUSES, {
    error: "Estado de ticket no permitido.",
  }),
  note: z
    .string()
    .trim()
    .max(1000, "La nota de transición no puede exceder 1000 caracteres.")
    .optional(),
});

export const assignTicketSchema = z.object({
  ticketId: z.string().uuid("ID de ticket inválido."),
  assignedTo: z
    .string()
    .uuid("Responsable inválido.")
    .nullable()
    .or(z.literal("").transform(() => null)),
  teamId: z.string().uuid("Área operativa inválida."),
  priority: z.enum(TICKET_PRIORITIES, {
    error: "Prioridad inválida.",
  }),
});

export const createCommentSchema = z.object({
  ticketId: z.string().uuid("ID de ticket inválido."),
  body: z
    .string()
    .trim()
    .min(2, "Escribe una respuesta de al menos 2 caracteres.")
    .max(5000, "La respuesta no puede exceder 5000 caracteres."),
  isInternal: z.boolean().default(false),
});

export const authorizeTicketAgentSchema = z.object({
  ticketId: z.string().uuid("ID de ticket inválido."),
  agentId: z.string().uuid("Selecciona un agente válido."),
});

export const ticketFiltersSchema = z.object({
  status: z.enum(["todos", ...TICKET_STATUSES]).default("todos"),
  priority: z.enum(["todas", ...TICKET_PRIORITIES]).default("todas"),
  teamId: z.string().default("todos"),
  q: z.string().trim().max(100).default(""),
  page: z.coerce.number().int().min(1).default(1),
});

export const editTicketDetailsSchema = z.object({
  ticketId: z.string().uuid("ID de ticket inválido."),
  title: z
    .string()
    .trim()
    .min(5, "El asunto debe tener al menos 5 caracteres.")
    .max(160, "El asunto no puede exceder 160 caracteres."),
  description: z
    .string()
    .trim()
    .min(10, "Describe el caso con al menos 10 caracteres.")
    .max(8000, "La descripción no puede exceder 8000 caracteres."),
  category: z.enum(categoryValues, {
    error: "Selecciona una categoría válida.",
  }),
});

export const createResponseTemplateSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "El título debe tener al menos 3 caracteres.")
    .max(80, "El título no puede exceder 80 caracteres."),
  shortcut: z
    .string()
    .trim()
    .toLowerCase()
    .regex(
      /^[a-z0-9-]{2,32}$/,
      "El atajo solo permite minúsculas, números y guiones (2-32 caracteres)."
    ),
  body: z
    .string()
    .trim()
    .min(5, "El texto de la plantilla debe tener al menos 5 caracteres.")
    .max(3000, "La plantilla no puede exceder 3000 caracteres."),
  teamId: z
    .string()
    .uuid("Equipo inválido.")
    .nullable()
    .or(z.literal("").transform(() => null))
    .default(null),
});
