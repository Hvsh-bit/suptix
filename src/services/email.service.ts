/**
 * Transactional email dispatcher for SUPTIX.
 * Sends real emails via Resend API when RESEND_API_KEY and EMAIL_FROM are configured.
 * Never simulates delivery when unconfigured.
 */

export function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export interface TicketEmailPayload {
  to: string;
  recipientName?: string | null;
  subject: string;
  heading: string;
  ticketCode: string;
  ticketTitle: string;
  detail: string;
  ticketUrl: string;
  accentHex?: string;
}

export function renderTicketEmailHtml(payload: TicketEmailPayload): string {
  const safeName = escapeHtml(payload.recipientName?.trim() || "Hola");
  const safeHeading = escapeHtml(payload.heading);
  const safeCode = escapeHtml(payload.ticketCode);
  const safeTitle = escapeHtml(payload.ticketTitle);
  const safeDetail = escapeHtml(payload.detail);
  const safeUrl = escapeHtml(payload.ticketUrl);
  const accent = /^#[0-9a-f]{6}$/i.test(payload.accentHex ?? "")
    ? payload.accentHex!
    : "#FF5A00";

  return `<!doctype html>
<html lang="es">
  <body style="margin:0;padding:24px;background:#090909;color:#F2F2F2;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#171717;border:1px solid #2A2A2A;border-radius:16px;overflow:hidden;">
      <tr>
        <td style="padding:20px 24px;border-bottom:1px solid #262626;">
          <span style="display:inline-block;font-size:12px;font-weight:700;letter-spacing:0.14em;color:#FF5A00;">SUPTIX</span>
          <h1 style="margin:8px 0 0;font-size:18px;line-height:1.35;color:#F2F2F2;">${safeHeading}</h1>
        </td>
      </tr>
      <tr>
        <td style="padding:20px 24px;">
          <p style="margin:0 0 14px;font-size:14px;color:#C4C4C4;">Hola ${safeName},</p>
          <div style="background:#111111;border:1px solid #262626;border-left:3px solid ${accent};border-radius:10px;padding:14px 16px;margin-bottom:16px;">
            <div style="font-family:monospace;font-size:12px;font-weight:700;color:${accent};">${safeCode}</div>
            <div style="margin-top:4px;font-size:15px;font-weight:600;color:#F2F2F2;">${safeTitle}</div>
            <p style="margin:8px 0 0;font-size:13px;line-height:1.5;color:#A3A3A3;">${safeDetail}</p>
          </div>
          <a href="${safeUrl}" style="display:inline-block;background:#FF5A00;color:#090909;text-decoration:none;font-weight:600;font-size:13px;padding:10px 18px;border-radius:999px;">Ver ticket en SUPTIX</a>
        </td>
      </tr>
      <tr>
        <td style="padding:14px 24px;border-top:1px solid #262626;font-size:11px;color:#777777;">
          Puedes administrar tus preferencias de correo desde Seguridad en tu cuenta SUPTIX.
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export function isEmailDeliveryConfigured(): boolean {
  return Boolean(
    process.env.RESEND_API_KEY?.trim() && process.env.EMAIL_FROM?.trim()
  );
}

export async function sendTicketNotificationEmail(
  payload: TicketEmailPayload & { enabled?: boolean }
): Promise<{ sent: boolean; reason?: string }> {
  if (payload.enabled === false) {
    return { sent: false, reason: "user_opted_out" };
  }

  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();

  if (!apiKey || !from) {
    return { sent: false, reason: "not_configured" };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [payload.to],
        subject: payload.subject,
        html: renderTicketEmailHtml(payload),
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      return { sent: false, reason: `provider_http_${res.status}` };
    }
    return { sent: true };
  } catch {
    return { sent: false, reason: "network_error" };
  } finally {
    clearTimeout(timer);
  }
}
