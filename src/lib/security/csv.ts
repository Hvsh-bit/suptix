const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

/**
 * Escapes a single CSV cell per RFC 4180 while defending against
 * spreadsheet CSV Formula Injection (=, +, -, @, tab, CR prefixes).
 */
export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }

  let text = String(value).replace(/\u0000/g, "");

  if (FORMULA_PREFIX_RE.test(text)) {
    text = `'${text}`;
  }

  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }

  return text;
}

/**
 * Serializes tabular data to UTF-8 CSV with BOM for seamless Excel compatibility.
 */
export function serializeCsv(
  headers: readonly string[],
  rows: ReadonlyArray<ReadonlyArray<unknown>>
): string {
  const headerLine = headers.map((h) => escapeCsvCell(h)).join(",");
  const dataLines = rows.map((row) =>
    row.map((cell) => escapeCsvCell(cell)).join(",")
  );
  return `\uFEFF${[headerLine, ...dataLines].join("\r\n")}\r\n`;
}

export function buildExportFilename(
  prefix: string,
  now: Date = new Date()
): string {
  const safePrefix = prefix.replace(/[^a-z0-9-_]/gi, "-").toLowerCase();
  const datePart = now.toISOString().slice(0, 10);
  return `${safePrefix}-${datePart}.csv`;
}
