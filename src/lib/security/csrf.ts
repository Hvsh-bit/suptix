/**
 * Prevents Open Redirect vulnerabilities (OWASP A01).
 * Only permits single-slash internal application paths.
 */
export function sanitizeRedirectPath(
  next: string | null | undefined,
  fallback = "/"
): string {
  if (!next || typeof next !== "string") return fallback;
  const trimmed = next.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    trimmed.includes("://")
  ) {
    return fallback;
  }
  return trimmed;
}

export function evaluateSameOriginHeaders({
  origin,
  host,
  secFetchSite,
}: {
  origin: string | null;
  host: string | null;
  secFetchSite: string | null;
}): boolean {
  if (
    secFetchSite &&
    secFetchSite !== "same-origin" &&
    secFetchSite !== "none"
  ) {
    return false;
  }

  if (!origin || !host) {
    return true;
  }

  try {
    const originHost = new URL(origin).host;
    return originHost === host;
  } catch {
    return false;
  }
}

/**
 * Verifies same-origin headers on state-mutating requests (CSRF defense-in-depth).
 */
export async function verifySameOriginRequest(): Promise<boolean> {
  try {
    const { headers } = await import("next/headers");
    const hdrs = await headers();
    return evaluateSameOriginHeaders({
      origin: hdrs.get("origin"),
      host: hdrs.get("x-forwarded-host") ?? hdrs.get("host"),
      secFetchSite: hdrs.get("sec-fetch-site"),
    });
  } catch {
    return false;
  }
}
