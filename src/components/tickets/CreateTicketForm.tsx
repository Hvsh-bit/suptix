"use client";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Send } from "lucide-react";
import { createTicketAction } from "@/actions/tickets.actions";
import {
  PRIORITY_META,
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
} from "@/lib/constants";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FileUploadDropzone } from "@/components/ui/file-upload-dropzone";
import { useSnackbar } from "@/components/ui/Snackbar";
import { StatusBadge } from "@/components/ui/StatusBadge";
import {
  SelectField,
  TextAreaField,
  TextField,
} from "@/components/ui/TextField";

export function CreateTicketForm() {
  const router = useRouter();
  const { showSnackbar } = useSnackbar();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    formData.delete("attachments");
    for (const file of selectedFiles) {
      formData.append("attachments", file);
    }
    setError(null);
    setFieldErrors({});

    startTransition(async () => {
      const res = await createTicketAction(formData);
      if (!res.ok || !res.data) {
        setError(res.error ?? "No se pudo crear el ticket.");
        setFieldErrors(res.fieldErrors ?? {});
        return;
      }

      if (res.data.warnings.length > 0) {
        showSnackbar(
          `Ticket creado con advertencias en adjuntos: ${res.data.warnings.join("; ")}`,
          "info"
        );
      } else {
        showSnackbar("Ticket registrado exitosamente.", "success");
      }
      router.push(`/tickets/${res.data.ticketId}`);
    });
  }

  return (
    <Card className="max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
        <div>
          <h2 className="text-lg font-semibold text-[#F2F2F2]">
            Formulario de Solicitud
          </h2>
          <p className="text-xs text-[#8A8A8A]">
            Todo nuevo ticket se inicializa de manera controlada en estado
            Pendiente.
          </p>
        </div>
        <StatusBadge status="pendiente" size="sm" />
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-[14px] border border-[#FF3030]/40 bg-[#FF3030]/12 px-4 py-3 text-xs text-[#FF8E8E] flex items-start gap-2.5"
        >
          <AlertCircle className="h-4 w-4 text-[#FF3030] shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        <TextField
          name="title"
          label="Asunto del ticket"
          placeholder="Ej. Error al generar reporte mensual de facturación"
          maxLength={160}
          required
          disabled={isPending}
          error={fieldErrors.title}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <SelectField
            name="category"
            label="Categoría"
            required
            disabled={isPending}
            defaultValue="incidencia-tecnica"
            error={fieldErrors.category}
            options={TICKET_CATEGORIES}
          />

          <SelectField
            name="priority"
            label="Nivel de prioridad"
            required
            disabled={isPending}
            defaultValue="media"
            error={fieldErrors.priority}
            options={TICKET_PRIORITIES.map((p) => ({
              value: p,
              label: PRIORITY_META[p].label,
            }))}
          />
        </div>

        <TextAreaField
          name="description"
          label="Descripción detallada"
          placeholder="Describe el contexto, pasos para reproducir o requerimiento específico..."
          rows={6}
          maxLength={8000}
          required
          disabled={isPending}
          error={fieldErrors.description}
          helperText="Entre 10 y 8.000 caracteres. No incluyas contraseñas ni claves privadas."
        />

        {/* Drag & Drop Private Attachments */}
        <FileUploadDropzone
          maxFiles={5}
          disabled={isPending}
          onFilesChange={setSelectedFiles}
        />

        <div className="flex items-center justify-end gap-3 pt-2">
          <Button
            variant="outlined"
            disabled={isPending}
            onClick={() => router.back()}
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            variant="filled"
            loading={isPending}
            leftIcon={<Send className="h-4 w-4" />}
          >
            Registrar Ticket
          </Button>
        </div>
      </form>
    </Card>
  );
}
