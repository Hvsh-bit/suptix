const DATE_TIME_PARTS = new Intl.DateTimeFormat("es-CL", {
  timeZone: "America/Santiago",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

const DATE_ONLY_PARTS = new Intl.DateTimeFormat("es-CL", {
  timeZone: "America/Santiago",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

function partsMap(
  formatter: Intl.DateTimeFormat,
  iso: string
): Record<string, string> {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return {};
  const map: Record<string, string> = {};
  for (const part of formatter.formatToParts(date)) {
    map[part.type] = part.value;
  }
  return map;
}

/**
 * Deterministic 24-hour date/time formatter identical on Node.js SSR and all browsers.
 * Prevents React hydration mismatches caused by ICU "p. m." vs "p.m." differences.
 */
export function formatDateTime(iso: string): string {
  const p = partsMap(DATE_TIME_PARTS, iso);
  if (!p.day || !p.month || !p.year) return iso;
  const hour = p.hour === "24" ? "00" : p.hour;
  return `${p.day}-${p.month}-${p.year}, ${hour}:${p.minute}`;
}

export function formatDateOnly(iso: string): string {
  const p = partsMap(DATE_ONLY_PARTS, iso);
  if (!p.day || !p.month || !p.year) return iso;
  return `${p.day}-${p.month}-${p.year}`;
}
