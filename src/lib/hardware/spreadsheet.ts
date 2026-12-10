import * as XLSX from "xlsx";

import { DEFAULT_HARDWARE_CATEGORY } from "@/lib/hardware/categories";

export type ParsedHardwareRow = {
  name: string;
  count: number;
  category: string;
  binNumber: number | null;
  notes: string | null;
  uid: string | null;
  link: string | null;
};

export type SpreadsheetParseResult =
  | { ok: true; items: ParsedHardwareRow[]; skipped: number }
  | { ok: false; error: string };

function normalizeHeader(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function cellText(value: unknown): string {
  if (value == null) return "";
  return String(value).replace(/\r?\n/g, " ").trim();
}

function parseNonNegativeInt(value: unknown): number | null {
  if (value == null || value === "") return null;
  if (typeof value === "number" && Number.isFinite(value)) {
    const rounded = Math.round(value);
    return rounded >= 0 ? rounded : null;
  }
  const text = cellText(value);
  if (!text) return null;
  const parsed = Number(text);
  if (!Number.isFinite(parsed)) return null;
  const rounded = Math.round(parsed);
  return rounded >= 0 ? rounded : null;
}

/**
 * Parse a hardware inventory `.xlsx` or `.csv` buffer into rows ready for
 * `hardware_items`. Matches the HUM XIV spreadsheet columns:
 * `Name`, `Quantity`, `Category`, `Bin Number`, `Missing/Comments`
 * (plus optional `UID` and `Link`).
 *
 * Preserves duplicate names across different bins and does NOT auto-subtract
 * `Missing/Comments` from `Quantity` since comments mix counts and prose.
 */
export function parseHardwareSpreadsheet(
  data: ArrayBuffer | Uint8Array,
): SpreadsheetParseResult {
  let workbook: XLSX.WorkBook;
  try {
    workbook = XLSX.read(data, { type: "array" });
  } catch {
    return { ok: false, error: "Could not read that file. Upload an .xlsx or .csv spreadsheet." };
  }

  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    return { ok: false, error: "The spreadsheet has no sheets." };
  }

  const sheet = workbook.Sheets[firstSheetName];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: null,
    blankrows: false,
  });

  let headerIndex = -1;
  let colName = -1;
  let colQty = -1;
  let colCategory = -1;
  let colBin = -1;
  let colNotes = -1;
  let colUid = -1;
  let colLink = -1;

  for (let i = 0; i < Math.min(rows.length, 10); i++) {
    const headers = rows[i].map(normalizeHeader);
    const nameIdx = headers.findIndex((h) => h === "name" || h === "hardware item");
    const qtyIdx = headers.findIndex((h) => h === "quantity" || h === "qty" || h === "count");
    if (nameIdx >= 0 && qtyIdx >= 0) {
      headerIndex = i;
      colName = nameIdx;
      colQty = qtyIdx;
      colCategory = headers.findIndex((h) => h === "category");
      colBin = headers.findIndex((h) => h === "bin number" || h === "bin" || h === "location");
      colNotes = headers.findIndex(
        (h) => h === "missing/comments" || h === "notes" || h === "comments",
      );
      colUid = headers.findIndex((h) => h === "uid" || h === "barcode");
      colLink = headers.findIndex((h) => h === "link" || h === "url");
      break;
    }
  }

  if (headerIndex < 0) {
    return {
      ok: false,
      error: "Missing required columns. Expected a header row with 'Name' and 'Quantity'.",
    };
  }

  const items: ParsedHardwareRow[] = [];
  let skipped = 0;

  for (let i = headerIndex + 1; i < rows.length; i++) {
    const row = rows[i];
    if (!Array.isArray(row)) continue;

    const name = cellText(row[colName]);
    if (!name) {
      skipped++;
      continue;
    }

    const count = parseNonNegativeInt(row[colQty]) ?? 0;
    const category =
      (colCategory >= 0 ? cellText(row[colCategory]) : "") || DEFAULT_HARDWARE_CATEGORY;
    const binNumber = colBin >= 0 ? parseNonNegativeInt(row[colBin]) : null;
    const notesText = colNotes >= 0 ? cellText(row[colNotes]) : "";
    const uidText = colUid >= 0 ? cellText(row[colUid]) : "";
    const linkText = colLink >= 0 ? cellText(row[colLink]) : "";

    items.push({
      name,
      count,
      category,
      binNumber,
      notes: notesText || null,
      uid: uidText || null,
      link: linkText || null,
    });
  }

  if (items.length === 0) {
    return { ok: false, error: "No hardware items found below the header row." };
  }

  return { ok: true, items, skipped };
}
