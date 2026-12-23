import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  getAllowedNextStatuses,
  isValidStatusTransition,
  TICKET_STATUS_META,
  TICKET_STATUSES,
} from "../lib/constants.ts";
import {
  buildExportFilename,
  escapeCsvCell,
  serializeCsv,
} from "../lib/security/csv.ts";
import {
  buildTicketTrendSeries,
  evaluateTicketSla,
  expandMacroTemplate,
} from "../lib/sla.ts";
import { escapeHtml, renderTicketEmailHtml } from "../services/email.service.ts";
import {
  evaluateSameOriginHeaders,
  sanitizeRedirectPath,
} from "../lib/security/csrf.ts";
import {
  sanitizeFileName,
  validateAttachmentFile,
} from "../lib/security/file-validator.ts";
import { checkRateLimit } from "../lib/security/rate-limit.ts";
import { strongPasswordSchema } from "../lib/validations/auth.schema.ts";
import { updateTicketStatusSchema } from "../lib/validations/ticket.schema.ts";

describe("1. Sistema de Tickets y 3 Estados Controlados", () => {
  it("define exactamente tres estados con los códigos hexadecimales exigidos", () => {
    assert.deepEqual(TICKET_STATUSES, [
      "pendiente",
      "en_revision",
      "completado",
    ]);
    assert.equal(TICKET_STATUS_META.pendiente.hex, "#FF3030");
    assert.equal(TICKET_STATUS_META.en_revision.hex, "#FF5A00");
    assert.equal(TICKET_STATUS_META.completado.hex, "#B7F000");
    assert.equal(TICKET_STATUS_META.pendiente.label, "Pendiente");
    assert.equal(TICKET_STATUS_META.en_revision.label, "En revisión");
    assert.equal(TICKET_STATUS_META.completado.label, "Completado");
  });

  it("impide que el rol Cliente ejecute transiciones de estado", () => {
    assert.deepEqual(getAllowedNextStatuses("pendiente", "cliente"), []);
    assert.equal(
      isValidStatusTransition("pendiente", "en_revision", "cliente"),
      false
    );
  });

  it("bloquea saltos inválidos directo de Pendiente a Completado", () => {
    assert.equal(
      isValidStatusTransition("pendiente", "completado", "agente"),
      false
    );
    assert.equal(
      isValidStatusTransition("pendiente", "completado", "administrador"),
      false
    );
    assert.equal(
      isValidStatusTransition("pendiente", "en_revision", "agente"),
      true
    );
    assert.equal(
      isValidStatusTransition("en_revision", "completado", "agente"),
      true
    );
  });

  it("restringe la reapertura de tickets Completados solo a Supervisor y Administrador", () => {
    assert.equal(
      isValidStatusTransition("completado", "en_revision", "agente"),
      false
    );
    assert.equal(
      isValidStatusTransition("completado", "en_revision", "supervisor"),
      true
    );
    assert.equal(
      isValidStatusTransition("completado", "en_revision", "administrador"),
      true
    );
  });

  it("rechaza estados inexistentes en la validación Zod", () => {
    const invalid = updateTicketStatusSchema.safeParse({
      ticketId: "550e8400-e29b-41d4-a716-446655440000",
      nextStatus: "cancelado",
    });
    assert.equal(invalid.success, false);
  });
});

describe("2. Seguridad OWASP: Open Redirect, Contraseñas y Rate Limiting", () => {
  it("neutraliza intentos de Open Redirect hacia dominios externos", () => {
    assert.equal(sanitizeRedirectPath("https://attacker.evil/phish"), "/");
    assert.equal(sanitizeRedirectPath("//attacker.evil"), "/");
    assert.equal(sanitizeRedirectPath("/\\attacker.evil"), "/");
    assert.equal(sanitizeRedirectPath("/tickets/nuevo"), "/tickets/nuevo");
  });

  it("bloquea solicitudes CSRF cross-origin mediante verificación Origin/Host y Sec-Fetch-Site", () => {
    assert.equal(
      evaluateSameOriginHeaders({
        origin: "https://evil-site.com",
        host: "localhost:3000",
        secFetchSite: "cross-site",
      }),
      false
    );
    assert.equal(
      evaluateSameOriginHeaders({
        origin: "http://localhost:3000",
        host: "localhost:3000",
        secFetchSite: "same-origin",
      }),
      true
    );
  });

  it("exige contraseñas robustas (10+ caracteres, mayúscula, minúscula, número y símbolo)", () => {
    assert.equal(strongPasswordSchema.safeParse("12345678").success, false);
    assert.equal(strongPasswordSchema.safeParse("SinSimbolo123").success, false);
    assert.equal(
      strongPasswordSchema.safeParse("ClaveSegura#2026").success,
      true
    );
  });

  it("aplica límite de tasa por ventana deslizante", () => {
    const key = `test-rl-${Date.now()}`;
    assert.equal(
      checkRateLimit({ key, limit: 2, windowMs: 60_000 }).allowed,
      true
    );
    assert.equal(
      checkRateLimit({ key, limit: 2, windowMs: 60_000 }).allowed,
      true
    );
    const blocked = checkRateLimit({ key, limit: 2, windowMs: 60_000 });
    assert.equal(blocked.allowed, false);
    assert.ok(blocked.retryAfterSeconds >= 1);
  });
});

describe("3. Protección de Archivos Adjuntos y Firmas Binarias", () => {
  it("acepta un PNG válido verificando magic bytes y calculando SHA-256", async () => {
    const pngSignature = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    const file = new File([pngSignature], "evidencia captura.png", {
      type: "image/png",
    });

    const result = await validateAttachmentFile(file);
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.data.mimeType, "image/png");
      assert.equal(result.data.sha256Hex.length, 64);
    }
  });

  it("bloquea ejecutables MZ (.exe) camuflados con extensión .pdf", async () => {
    const mzExeBytes = new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00]);
    const disguised = new File([mzExeBytes], "comprobante.pdf", {
      type: "application/pdf",
    });

    const result = await validateAttachmentFile(disguised);
    assert.equal(result.ok, false);
  });

  it("bloquea archivos PDF con payloads activos /JavaScript incrustados", async () => {
    const maliciousPdf = new TextEncoder().encode(
      "%PDF-1.7\n1 0 obj << /Type /Action /S /JavaScript /JS (app.alert(1)) >> endobj"
    );
    const file = new File([maliciousPdf], "malicioso.pdf", {
      type: "application/pdf",
    });

    const result = await validateAttachmentFile(file);
    assert.equal(result.ok, false);
  });

  it("bloquea doble extensión ejecutable y payloads <script> en texto plano", async () => {
    const doubleExt = new File(["hola"], "factura.pdf.exe", {
      type: "application/pdf",
    });
    assert.equal((await validateAttachmentFile(doubleExt)).ok, false);

    const xssTxt = new File(["<script>alert(1)</script>"], "nota.txt", {
      type: "text/plain",
    });
    assert.equal((await validateAttachmentFile(xssTxt)).ok, false);
  });

  it("sanitiza nombres de archivo contra traversal ../ y caracteres de control", () => {
    const cleaned = sanitizeFileName("../../etc/passwd\u0000.txt");
    assert.equal(cleaned.includes(".."), false);
    assert.equal(cleaned.includes("/"), false);
  });
});

describe("4. Exportación CSV Segura y Protección contra Formula Injection", () => {
  it("neutraliza fórmulas maliciosas (=, +, -, @) en celdas exportadas", () => {
    assert.equal(escapeCsvCell("=CMD|' /C calc'!A0"), "'=CMD|' /C calc'!A0");
    assert.equal(escapeCsvCell("+1+1"), "'+1+1");
    assert.equal(escapeCsvCell("-2+3"), "'-2+3");
    assert.equal(escapeCsvCell("@SUM(A1:A5)"), "'@SUM(A1:A5)");
  });

  it("serializa CSV con BOM UTF-8 y escapa comas y comillas según RFC 4180", () => {
    const output = serializeCsv(
      ["Código", "Asunto"],
      [["TK-0001", 'Error en "Login", módulo crítico']]
    );
    assert.equal(output.startsWith("\uFEFF"), true);
    assert.equal(
      output.includes('TK-0001,"Error en ""Login"", módulo crítico"'),
      true
    );
  });

  it("genera nombres de archivo deterministas con fecha ISO", () => {
    const name = buildExportFilename(
      "suptix-tickets",
      new Date("2026-12-21T15:00:00Z")
    );
    assert.equal(name, "suptix-tickets-2026-12-21.csv");
  });
});

describe("5. Control de SLA, Macros y Correos Transaccionales Seguros", () => {
  it("evalúa SLA vencido, por vencer y cumplido según prioridad", () => {
    const now = new Date("2026-12-22T12:00:00Z").getTime();

    const breached = evaluateTicketSla(
      {
        status: "pendiente",
        priority: "critica",
        created_at: "2026-12-22T06:00:00Z",
        sla_due_at: "2026-12-22T10:00:00Z",
        completed_at: null,
      },
      now
    );
    assert.equal(breached.state, "vencido");
    assert.equal(breached.isBreached, true);

    const atRisk = evaluateTicketSla(
      {
        status: "en_revision",
        priority: "critica",
        created_at: "2026-12-22T08:30:00Z",
        sla_due_at: "2026-12-22T12:30:00Z",
        completed_at: null,
      },
      now
    );
    assert.equal(atRisk.state, "por_vencer");
    assert.equal(atRisk.isAtRisk, true);

    const met = evaluateTicketSla(
      {
        status: "completado",
        priority: "media",
        created_at: "2026-12-21T10:00:00Z",
        sla_due_at: "2026-12-23T10:00:00Z",
        completed_at: "2026-12-22T09:00:00Z",
      },
      now
    );
    assert.equal(met.state, "cumplido");
    assert.equal(met.isBreached, false);
  });

  it("expande placeholders de plantillas de respuesta y agrupa tendencias reales", () => {
    const expanded = expandMacroTemplate(
      "Hola {solicitante}, revisamos {ticket}.",
      { ticketCode: "TK-0007", requesterName: "Camila" }
    );
    assert.equal(expanded, "Hola Camila, revisamos TK-0007.");

    const ranges = buildTicketTrendSeries(
      [
        {
          created_at: "2026-12-22T10:00:00Z",
          completed_at: "2026-12-22T11:00:00Z",
        },
      ],
      new Date("2026-12-22T15:00:00Z")
    );
    assert.equal(ranges.length, 2);
    assert.equal(ranges[0]!.points[6]!.created, 1);
    assert.equal(ranges[0]!.points[6]!.completed, 1);
  });

  it("escapa HTML malicioso en plantillas de correo transaccional", () => {
    assert.equal(escapeHtml('<script>alert("x")</script>'), "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;");
    const html = renderTicketEmailHtml({
      to: "user@example.com",
      recipientName: "<b>Ana</b>",
      subject: "Test",
      heading: "Actualización",
      ticketCode: "TK-0001",
      ticketTitle: "<img src=x onerror=alert(1)>",
      detail: "Detalle seguro",
      ticketUrl: "https://suptix.example/tickets/1",
    });
    assert.equal(html.includes("<img src=x"), false);
    assert.equal(html.includes("&lt;img src=x"), true);
  });
});
