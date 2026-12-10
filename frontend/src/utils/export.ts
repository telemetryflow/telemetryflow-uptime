/**
 * Export utilities for data tables
 */

import dayjs from "dayjs";

/**
 * Convert data array to CSV string
 */
export function convertToCSV<T extends Record<string, unknown>>(
  data: T[],
  columns?: { key: string; title: string }[],
): string {
  if (data.length === 0) return "";

  // Guard against CSV formula injection: a cell that a spreadsheet would
  // interpret as a formula (leads with = + - @, tab, or CR) is neutralized
  // with a leading single quote so it is treated as literal text.
  const FORMULA_TRIGGERS = ["=", "+", "-", "@", "\t", "\r"];
  const neutralizeFormula = (cell: string): string =>
    FORMULA_TRIGGERS.includes(cell.charAt(0)) ? `'${cell}` : cell;

  // Get headers from columns or from first data item
  const headers = columns
    ? columns.map((col) => col.key)
    : Object.keys(data[0]);

  const headerTitles = columns ? columns.map((col) => col.title) : headers;

  // Create CSV content
  const csvRows: string[] = [];

  // Add header row
  csvRows.push(headerTitles.map((h) => `"${h}"`).join(","));

  // Add data rows
  for (const row of data) {
    const values = headers.map((header) => {
      const value = row[header];
      // Handle different value types
      if (value === null || value === undefined) return '""';
      const raw =
        typeof value === "object" ? JSON.stringify(value) : String(value);
      const safe = neutralizeFormula(raw);
      return `"${safe.replace(/"/g, '""')}"`;
    });
    csvRows.push(values.join(","));
  }

  return csvRows.join("\n");
}

/**
 * Convert data array to JSON string
 */
export function convertToJSON<T>(data: T[], pretty = true): string {
  return pretty ? JSON.stringify(data, null, 2) : JSON.stringify(data);
}

/**
 * Download content as a file
 */
export function downloadFile(
  content: string,
  filename: string,
  mimeType: string,
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Export data as CSV file
 */
export function exportToCSV<T extends Record<string, unknown>>(
  data: T[],
  filename: string,
  columns?: { key: string; title: string }[],
): void {
  const csv = convertToCSV(data, columns);
  const filenameWithExt = filename.endsWith(".csv")
    ? filename
    : `${filename}.csv`;
  downloadFile(csv, filenameWithExt, "text/csv;charset=utf-8;");
}

/**
 * Export data as JSON file
 */
export function exportToJSON<T>(data: T[], filename: string): void {
  const json = convertToJSON(data);
  const filenameWithExt = filename.endsWith(".json")
    ? filename
    : `${filename}.json`;
  downloadFile(json, filenameWithExt, "application/json");
}

/**
 * Sanitize a server/user-derived string for safe use as a download filename.
 *
 * Slugifies to lowercase and strips everything outside `[a-z0-9-_]`, so path
 * separators, `..`, null bytes, and other crafted characters in a server value
 * (e.g. a report/table title) can never shape the saved filename.
 */
export function sanitizeFilename(name: string, fallback = "export"): string {
  const safe = String(name)
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9\-_]/g, "");
  return safe || fallback;
}

/**
 * Get current timestamp for filename
 */
export function getExportFilename(prefix: string): string {
  const timestamp = dayjs().format("YYYY-MM-DD HH:mm:ss").replace(/[: ]/g, "-");
  return `${prefix}-${timestamp}`;
}

/** A cell value in an XLS sheet. Type is inferred: number → Number, Date →
 *  DateTime, everything else → String. */
export type XlsCell = string | number | Date | null | undefined;

/** One worksheet as an array-of-arrays (rows of cells). */
export interface XlsSheet {
  name: string;
  rows: XlsCell[][];
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function xlsCellXml(value: XlsCell): string {
  if (value === null || value === undefined || value === "") {
    return '<Cell><Data ss:Type="String"></Data></Cell>';
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return `<Cell><Data ss:Type="Number">${value}</Data></Cell>`;
  }
  if (value instanceof Date) {
    // SpreadsheetML DateTime is local ISO WITHOUT the trailing Z.
    const iso = value.toISOString().replace(/Z$/, "");
    return `<Cell><Data ss:Type="DateTime">${iso}</Data></Cell>`;
  }
  return `<Cell><Data ss:Type="String">${escapeXml(String(value))}</Data></Cell>`;
}

/**
 * Build a SpreadsheetML 2003 (`.xls`) workbook string from one or more sheets.
 *
 * Dependency-free (no SheetJS/ExcelJS): produces a single XML document Excel,
 * LibreOffice and Google Sheets open natively, with real typed cells (numbers
 * stay numeric, dates stay dates). Consistent with the hand-rolled CSV/JSON
 * exporters above — no new runtime dependency, no bundle cost.
 */
export function convertToSpreadsheetML(sheets: XlsSheet[]): string {
  const worksheets = sheets
    .map((sheet) => {
      const rows = sheet.rows
        .map((row) => `<Row>${row.map(xlsCellXml).join("")}</Row>`)
        .join("");
      // Excel forbids : \ / ? * [ ] in sheet names and caps them at 31 chars.
      const name = escapeXml(
        sheet.name.replace(/[:\\/?*[\]]/g, " ").trim().slice(0, 31) || "Sheet",
      );
      return `<Worksheet ss:Name="${name}"><Table>${rows}</Table></Worksheet>`;
    })
    .join("");
  return (
    '<?xml version="1.0"?>\n' +
    '<?mso-application progid="Excel.Sheet"?>\n' +
    '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" ' +
    'xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">' +
    worksheets +
    "</Workbook>"
  );
}

/** Download one or more sheets as a SpreadsheetML (`.xls`) workbook. */
export function exportToXLS(sheets: XlsSheet[], filename: string): void {
  const xml = convertToSpreadsheetML(sheets);
  const filenameWithExt = filename.endsWith(".xls")
    ? filename
    : `${filename}.xls`;
  downloadFile(xml, filenameWithExt, "application/vnd.ms-excel");
}
