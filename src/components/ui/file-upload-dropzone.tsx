"use client";

import React, { useId, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  AlertCircle,
  Check,
  File as FileIcon,
  FileImage,
  FileSpreadsheet,
  FileText,
  ShieldCheck,
  UploadCloud,
  X,
} from "lucide-react";
import { MAX_ATTACHMENT_BYTES } from "@/lib/constants";
import { cn } from "@/lib/utils";

type FileKind = "image" | "sheet" | "doc" | "other";

interface DropzoneEntry {
  id: string;
  file: File;
  status: "ready" | "error";
  errorMessage?: string;
}

export interface FileUploadDropzoneProps {
  /** Maximum number of valid files allowed. Default 5. */
  maxFiles?: number;
  /** Maximum size per file in bytes. Default 10 MiB. */
  maxFileBytes?: number;
  /** Comma-separated accepted extensions. */
  accept?: string;
  /** Disabled while form is submitting. */
  disabled?: boolean;
  /** Called with the list of valid File objects whenever selection changes. */
  onFilesChange: (files: File[]) => void;
  className?: string;
}

const ALLOWED_EXTENSIONS = new Set([
  "png",
  "jpg",
  "jpeg",
  "webp",
  "pdf",
  "txt",
  "docx",
  "xlsx",
]);

const KIND_STYLES: Record<FileKind, { icon: typeof FileIcon; tile: string }> = {
  image: {
    icon: FileImage,
    tile: "border-[#FF5A00]/30 bg-[#FF5A00]/12 text-[#FF8C52]",
  },
  sheet: {
    icon: FileSpreadsheet,
    tile: "border-[#B7F000]/30 bg-[#B7F000]/12 text-[#CBFA48]",
  },
  doc: {
    icon: FileText,
    tile: "border-sky-400/30 bg-sky-500/12 text-sky-300",
  },
  other: {
    icon: FileIcon,
    tile: "border-white/12 bg-white/[0.06] text-[#C4C4C4]",
  },
};

function kindOf(name: string): FileKind {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  if (["png", "jpg", "jpeg", "webp"].includes(ext)) return "image";
  if (["xlsx"].includes(ext)) return "sheet";
  if (["pdf", "docx", "txt"].includes(ext)) return "doc";
  return "other";
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

let entryCounter = 0;
function makeEntryId(): string {
  entryCounter += 1;
  return `file-${Date.now().toString(36)}-${entryCounter.toString(36)}`;
}

/**
 * Drag-and-drop File Upload Dropzone adapted from 21st.dev
 * (@emiralbayrak038/file-upload-dropzone) to SUPTIX's dark neon-orange tokens
 * and private attachment validation rules.
 */
export function FileUploadDropzone({
  maxFiles = 5,
  maxFileBytes = MAX_ATTACHMENT_BYTES,
  accept = ".png,.jpg,.jpeg,.webp,.pdf,.txt,.docx,.xlsx",
  disabled = false,
  onFilesChange,
  className,
}: FileUploadDropzoneProps) {
  const [entries, setEntries] = useState<DropzoneEntry[]>([]);
  const [dragging, setDragging] = useState(false);
  const [limitNotice, setLimitNotice] = useState<string | null>(null);
  const dragDepth = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const hintId = `${inputId}-hint`;

  const maxSizeMb = Math.round(maxFileBytes / (1024 * 1024));

  function syncEntries(nextEntries: DropzoneEntry[]) {
    setEntries(nextEntries);
    onFilesChange(
      nextEntries.filter((item) => item.status === "ready").map((i) => i.file)
    );
  }

  function addFiles(fileList: FileList | null) {
    if (!fileList?.length || disabled) return;
    setLimitNotice(null);

    const existingKeys = new Set(
      entries.map(
        (e) => `${e.file.name}:${e.file.size}:${e.file.lastModified}`
      )
    );

    let readySlotsLeft =
      maxFiles - entries.filter((e) => e.status === "ready").length;
    const incoming: DropzoneEntry[] = [];
    let skippedByMax = 0;

    for (const file of Array.from(fileList)) {
      const fingerprint = `${file.name}:${file.size}:${file.lastModified}`;
      if (existingKeys.has(fingerprint)) continue;
      existingKeys.add(fingerprint);

      const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
      if (!ALLOWED_EXTENSIONS.has(ext)) {
        incoming.push({
          id: makeEntryId(),
          file,
          status: "error",
          errorMessage: "Formato no permitido",
        });
        continue;
      }

      if (file.size === 0) {
        incoming.push({
          id: makeEntryId(),
          file,
          status: "error",
          errorMessage: "El archivo está vacío",
        });
        continue;
      }

      if (file.size > maxFileBytes) {
        incoming.push({
          id: makeEntryId(),
          file,
          status: "error",
          errorMessage: `Supera el límite de ${maxSizeMb} MB`,
        });
        continue;
      }

      if (readySlotsLeft <= 0) {
        skippedByMax += 1;
        continue;
      }

      readySlotsLeft -= 1;
      incoming.push({
        id: makeEntryId(),
        file,
        status: "ready",
      });
    }

    if (skippedByMax > 0) {
      setLimitNotice(
        `Solo se permiten hasta ${maxFiles} archivos válidos por ticket.`
      );
    }

    if (incoming.length > 0) {
      syncEntries([...entries, ...incoming]);
    }
  }

  function removeEntry(id: string) {
    if (disabled) return;
    setLimitNotice(null);
    syncEntries(entries.filter((e) => e.id !== id));
  }

  const readyEntries = entries.filter((e) => e.status === "ready");
  const totalBytes = readyEntries.reduce((acc, e) => acc + e.file.size, 0);
  const canAddMore = !disabled && readyEntries.length < maxFiles;

  return (
    <MotionConfig reducedMotion="user">
      <div
        className={cn(
          "rounded-[20px] border border-border bg-[#121212] p-4 sm:p-5",
          className
        )}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold tracking-tight text-foreground">
              Adjuntar archivos
            </h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Opcional · respaldos, capturas o documentos de la solicitud.
            </p>
          </div>
          <span className="shrink-0 rounded-full border border-white/10 bg-[#171717] px-2.5 py-1 text-[11px] font-medium tabular-nums text-[#C4C4C4]">
            {readyEntries.length}/{maxFiles} listos
          </span>
        </div>

        {/* Interactive Dropzone */}
        <motion.label
          htmlFor={inputId}
          onDragEnter={(e) => {
            if (disabled) return;
            e.preventDefault();
            dragDepth.current += 1;
            setDragging(true);
          }}
          onDragOver={(e) => {
            if (disabled) return;
            e.preventDefault();
            e.dataTransfer.dropEffect = "copy";
          }}
          onDragLeave={(e) => {
            if (disabled) return;
            e.preventDefault();
            dragDepth.current = Math.max(0, dragDepth.current - 1);
            if (dragDepth.current === 0) setDragging(false);
          }}
          onDrop={(e) => {
            if (disabled) return;
            e.preventDefault();
            dragDepth.current = 0;
            setDragging(false);
            addFiles(e.dataTransfer.files);
          }}
          animate={{ scale: dragging ? 1.012 : 1 }}
          transition={{ type: "spring", stiffness: 420, damping: 28 }}
          className={cn(
            "group relative mt-4 flex flex-col items-center justify-center overflow-hidden rounded-[16px] border-2 border-dashed px-4 py-6 text-center transition-colors",
            "focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 focus-within:ring-offset-[#121212]",
            disabled
              ? "cursor-not-allowed border-white/8 bg-white/[0.02] opacity-60"
              : dragging
                ? "cursor-copy border-[#FF5A00] bg-[#FF5A00]/10"
                : "cursor-pointer border-white/15 bg-[#0D0D0D]/80 hover:border-[#FF5A00]/50 hover:bg-[#171717]/80"
          )}
        >
          <AnimatePresence>
            {dragging && (
              <motion.span
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(255,90,0,0.18),transparent_68%)]"
              />
            )}
          </AnimatePresence>

          <motion.span
            animate={dragging ? { y: [-2, -7, -2] } : { y: 0 }}
            transition={
              dragging
                ? { duration: 1, repeat: Infinity, ease: "easeInOut" }
                : { duration: 0.2 }
            }
            className={cn(
              "relative grid h-11 w-11 place-items-center rounded-xl border shadow-sm transition-colors",
              dragging
                ? "border-[#FF5A00]/50 bg-[#FF5A00]/15 text-[#FF8C52]"
                : "border-white/12 bg-[#171717] text-[#A3A3A3] group-hover:border-[#FF5A00]/40 group-hover:text-[#FF8C52]"
            )}
          >
            <UploadCloud className="h-5 w-5" aria-hidden="true" />
          </motion.span>

          <span className="relative mt-3 text-sm font-medium text-foreground">
            {dragging ? (
              "Suelta los archivos para adjuntar"
            ) : (
              <>
                Arrastra archivos aquí o{" "}
                <span className="text-[#FF5A00] underline-offset-2 group-hover:underline">
                  examina en tu equipo
                </span>
              </>
            )}
          </span>

          <span
            id={hintId}
            className="relative mt-1 text-xs text-muted-foreground"
          >
            PNG, JPEG, WebP, PDF, TXT, DOCX o XLSX · máx. {maxSizeMb} MB c/u
          </span>

          <input
            ref={inputRef}
            id={inputId}
            type="file"
            multiple
            disabled={disabled}
            accept={accept}
            aria-describedby={hintId}
            className="sr-only"
            onChange={(e) => {
              addFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </motion.label>

        {limitNotice && (
          <p
            role="status"
            className="mt-2.5 flex items-center gap-1.5 text-xs text-[#FF8C52]"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{limitNotice}</span>
          </p>
        )}

        {/* Selected File Rows */}
        {entries.length > 0 && (
          <ul
            aria-label="Archivos seleccionados"
            className="mt-4 max-h-[220px] space-y-2 overflow-y-auto pr-0.5 [scrollbar-width:thin]"
          >
            <AnimatePresence initial={false}>
              {entries.map((entry) => {
                const { icon: Icon, tile } = KIND_STYLES[kindOf(entry.file.name)];
                const isError = entry.status === "error";

                return (
                  <motion.li
                    key={entry.id}
                    layout
                    initial={{ opacity: 0, y: -8, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, x: 20, transition: { duration: 0.16 } }}
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                    className={cn(
                      "flex items-center gap-3 rounded-[14px] border p-2.5 pr-2",
                      isError
                        ? "border-[#FF3030]/35 bg-[#FF3030]/[0.08]"
                        : "border-white/10 bg-[#171717]"
                    )}
                  >
                    <span
                      className={cn(
                        "grid h-9 w-9 shrink-0 place-items-center rounded-xl border",
                        isError
                          ? "border-[#FF3030]/35 bg-[#FF3030]/15 text-[#FF7A7A]"
                          : tile
                      )}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p
                          className="truncate text-xs font-medium text-foreground"
                          title={entry.file.name}
                        >
                          {entry.file.name}
                        </p>
                        <span
                          className={cn(
                            "shrink-0 text-[11px] tabular-nums",
                            isError ? "text-[#FF7A7A]" : "text-muted-foreground"
                          )}
                        >
                          {formatSize(entry.file.size)}
                        </span>
                      </div>
                      <p
                        className={cn(
                          "mt-0.5 text-[11px]",
                          isError ? "text-[#FF8E8E]" : "text-[#8A8A8A]"
                        )}
                      >
                        {isError
                          ? entry.errorMessage
                          : "Validado · listo para adjuntar"}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      {isError ? (
                        <span
                          aria-label="Archivo rechazado"
                          className="grid h-5 w-5 place-items-center rounded-full bg-[#FF3030] text-[#F2F2F2]"
                        >
                          <AlertCircle className="h-3 w-3" strokeWidth={2.5} />
                        </span>
                      ) : (
                        <motion.span
                          initial={{ scale: 0, rotate: -90 }}
                          animate={{ scale: 1, rotate: 0 }}
                          transition={{
                            type: "spring",
                            stiffness: 500,
                            damping: 22,
                          }}
                          aria-label="Archivo listo"
                          className="grid h-5 w-5 place-items-center rounded-full bg-[#B7F000] text-[#090909]"
                        >
                          <Check className="h-3 w-3" strokeWidth={3} />
                        </motion.span>
                      )}

                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => removeEntry(entry.id)}
                        aria-label={`Quitar ${entry.file.name}`}
                        className="grid h-7 w-7 cursor-pointer place-items-center rounded-lg text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors hover:bg-white/[0.08] hover:text-foreground disabled:opacity-50"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
        )}

        {/* Footer Summary */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-3">
          <span className="inline-flex items-center gap-1.5 text-[11px] text-[#777777]">
            <ShieldCheck
              className="h-3.5 w-3.5 shrink-0 text-[#FF5A00]"
              aria-hidden="true"
            />
            <span>
              {readyEntries.length > 0
                ? `${readyEntries.length} ${
                    readyEntries.length === 1 ? "archivo" : "archivos"
                  } · ${formatSize(totalBytes)}`
                : "Los adjuntos se almacenan de forma privada y verificada."}
            </span>
          </span>

          {entries.length > 0 && canAddMore && (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="cursor-pointer rounded-lg border border-white/12 bg-[#171717] px-3 py-1.5 text-xs font-medium text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors hover:border-[#FF5A00]/50 hover:bg-[#FF5A00]/10"
            >
              Agregar más
            </button>
          )}
        </div>
      </div>
    </MotionConfig>
  );
}

export default FileUploadDropzone;
