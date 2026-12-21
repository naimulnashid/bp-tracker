/**
 * Formula-injection-safe CSV cell formatting shared across all exports.
 *
 * Spreadsheet apps (Excel, LibreOffice Calc, Google Sheets) interpret cells
 * starting with `=`, `+`, `-`, `@`, tab, or carriage return as formulas.
 * Prefixing such strings with a single quote neutralises formula execution.
 */
const FORMULA_PREFIX = /^[\t\r ]*[=+\-@]|^[\t\r]/;

export function sanitizeCsvCell(value: unknown): string {
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  const raw = String(value ?? '');
  return FORMULA_PREFIX.test(raw) ? `'${raw}` : raw;
}

export function csvCell(value: unknown): string {
  const safe = sanitizeCsvCell(value);
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}
