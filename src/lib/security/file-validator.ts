import {
  ALLOWED_ATTACHMENT_TYPES,
  MAX_ATTACHMENT_BYTES,
} from "../constants.ts";

const FORBIDDEN_DOUBLE_EXTENSION_REGEX =
  /\.(exe|bat|cmd|com|scr|pif|msi|sh|bash|zsh|ps1|vbs|js|mjs|cjs|jar|php|py|rb|pl|dll|so|dylib|html|htm|svg|xhtml)(\.[a-z0-9]+)?$/i;

export interface ValidatedAttachment {
  safeFileName: string;
  mimeType: string;
  byteSize: number;
  sha256Hex: string;
  bytes: Uint8Array;
}

export function sanitizeFileName(rawName: string): string {
  const base = rawName
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/[\\/]+/g, "_")
    .trim();

  const normalized = base
    .normalize("NFKD")
    .replace(/\.{2,}/g, ".")
    .replace(/[^\w.\- ()]/g, "_")
    .replace(/_{2,}/g, "_")
    .replace(/^\.+/, "");

  return normalized.slice(0, 140) || "adjunto.txt";
}

function startsWithBytes(bytes: Uint8Array, signature: number[]): boolean {
  if (bytes.length < signature.length) return false;
  for (let i = 0; i < signature.length; i++) {
    if (bytes[i] !== signature[i]) return false;
  }
  return true;
}

function matchesMagicSignature(mimeType: string, bytes: Uint8Array): boolean {
  // Block executable binaries immediately (MZ/PE, ELF, Mach-O)
  if (
    startsWithBytes(bytes, [0x4d, 0x5a]) ||
    startsWithBytes(bytes, [0x7f, 0x45, 0x4c, 0x46]) ||
    startsWithBytes(bytes, [0xcf, 0xfa, 0xed, 0xfe]) ||
    startsWithBytes(bytes, [0xfe, 0xed, 0xfa, 0xcf])
  ) {
    return false;
  }

  switch (mimeType) {
    case "image/png":
      return startsWithBytes(
        bytes,
        [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
      );
    case "image/jpeg":
      return startsWithBytes(bytes, [0xff, 0xd8, 0xff]);
    case "image/webp":
      return (
        bytes.length >= 12 &&
        startsWithBytes(bytes, [0x52, 0x49, 0x46, 0x46]) &&
        bytes[8] === 0x57 &&
        bytes[9] === 0x45 &&
        bytes[10] === 0x42 &&
        bytes[11] === 0x50
      );
    case "application/pdf": {
      if (!startsWithBytes(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) {
        return false;
      }
      // Inspect PDF body for active embedded JavaScript triggers
      const preview = new TextDecoder("latin1").decode(
        bytes.subarray(0, Math.min(bytes.length, 65536))
      );
      if (/\/(?:JavaScript|JS|Launch|RichMedia)\b/i.test(preview)) {
        return false;
      }
      return true;
    }
    case "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
    case "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":
      return startsWithBytes(bytes, [0x50, 0x4b, 0x03, 0x04]);
    case "text/plain": {
      // Reject binary null bytes and disguised HTML/SVG/Script payloads
      const sampleLen = Math.min(bytes.length, 16384);
      for (let i = 0; i < sampleLen; i++) {
        if (bytes[i] === 0x00) return false;
      }
      const textPreview = new TextDecoder("utf-8", { fatal: true });
      try {
        const decoded = textPreview.decode(bytes.subarray(0, sampleLen));
        if (/<(script|svg|iframe|object|embed)\b/i.test(decoded)) {
          return false;
        }
        return true;
      } catch {
        return false;
      }
    }
    default:
      return false;
  }
}

async function computeSha256Hex(bytes: Uint8Array): Promise<string> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = await crypto.subtle.digest("SHA-256", copy.buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function validateAttachmentFile(
  file: File
): Promise<
  | { ok: true; data: ValidatedAttachment }
  | { ok: false; error: string }
> {
  if (!file || typeof file.arrayBuffer !== "function") {
    return { ok: false, error: "No se recibió un archivo válido." };
  }

  if (file.size <= 0) {
    return { ok: false, error: "El archivo adjunto está vacío." };
  }

  if (file.size > MAX_ATTACHMENT_BYTES) {
    return {
      ok: false,
      error: "El archivo supera el tamaño máximo permitido de 10 MB.",
    };
  }

  const rawName = file.name || "";
  if (FORBIDDEN_DOUBLE_EXTENSION_REGEX.test(rawName)) {
    return {
      ok: false,
      error:
        "Tipo de archivo bloqueado por seguridad: no se permiten ejecutables ni scripts.",
    };
  }

  const safeFileName = sanitizeFileName(rawName);
  const dotIdx = safeFileName.lastIndexOf(".");
  const ext = dotIdx >= 0 ? safeFileName.slice(dotIdx).toLowerCase() : "";

  const allowedSpec = ALLOWED_ATTACHMENT_TYPES[file.type];
  if (!allowedSpec) {
    return {
      ok: false,
      error:
        "Formato MIME no permitido. Usa PNG, JPEG, WebP, PDF, TXT, DOCX o XLSX.",
    };
  }

  if (!allowedSpec.extensions.includes(ext)) {
    return {
      ok: false,
      error: `La extensión "${ext || "(sin extensión)"}" no coincide con el tipo declarado (${allowedSpec.label}).`,
    };
  }

  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);

  if (!matchesMagicSignature(file.type, bytes)) {
    return {
      ok: false,
      error:
        "El contenido binario del archivo no coincide con su formato declarado o contiene elementos potencialmente peligrosos.",
    };
  }

  const sha256Hex = await computeSha256Hex(bytes);

  return {
    ok: true,
    data: {
      safeFileName,
      mimeType: file.type,
      byteSize: bytes.byteLength,
      sha256Hex,
      bytes,
    },
  };
}
