/* CSV and JSON writers of a download set (pure; no data imports). The
 * Excel writer is xlsx.ts (it needs exceljs, which only routes load). */
import type { Cell, DownloadSet, Table } from "./types";

/** Excel's limit for the text of one cell. */
export const maxCellLength = 32_767;

/** The text of a cell in CSV and Excel: lists joined by "; ", empty
 * values empty. */
export function cellText(value: Cell): string {
  if (value === null) return "";
  if (Array.isArray(value)) return value.join("; ");
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return String(value);
}

const quote = (text: string) =>
  /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;

/** RFC 4180 CSV: UTF-8 with a byte order mark (Excel then reads accents
 * such as "Türkiye" correctly), comma, CRLF, one header row. */
export function toCsv(table: Table): Uint8Array {
  const lines = [
    table.columns.map(({ header }) => quote(header)).join(","),
    ...table.rows.map((row) =>
      table.columns
        .map(({ key }) => {
          if (!(key in row))
            throw new Error(`${table.sheet}: a row has no "${key}"`);
          return quote(cellText(row[key]));
        })
        .join(","),
    ),
  ];
  return new TextEncoder().encode("﻿" + lines.join("\r\n") + "\r\n");
}

export function mainTable(set: DownloadSet) {
  const table = set.tables.find(({ key }) => key === set.main);
  if (!table) throw new Error(`${set.about.title}: no table "${set.main}"`);
  return table;
}

/** One JSON object: "about" (with the fields of each table) and one array
 * of rows per table. Minified: the host compresses JSON. */
export function toJson(set: DownloadSet): Uint8Array {
  const document: Record<string, unknown> = {
    about: {
      ...set.about,
      tables: set.tables.map(({ key, sheet, description, columns, rows }) => ({
        key,
        name: sheet,
        description,
        rows: rows.length,
        fields: columns.map(({ key, header, description }) => ({
          key,
          header,
          description,
        })),
      })),
    },
  };
  for (const table of set.tables) {
    if (table.key === "about") throw new Error('A table cannot be "about"');
    document[table.key] = table.rows.map((row) =>
      Object.fromEntries(table.columns.map(({ key }) => [key, row[key]])),
    );
  }
  return new TextEncoder().encode(JSON.stringify(document));
}

/** The rows of the About sheet (and of nothing else: JSON has `about`). */
export function aboutRows(set: DownloadSet): [string, string][] {
  const { about } = set;
  return [
    ["Title", about.title],
    ["What the file holds", about.summary],
    ...set.tables.map(
      ({ sheet, rows, description, jsonOnly }): [string, string] =>
        jsonOnly
          ? [`JSON only: “${sheet}”`, `${rows.length} rows. ${description}`]
          : [`Sheet “${sheet}”`, `${rows.length} rows. ${description}`],
    ),
    ["Sheet “Columns”", "What each column of each sheet holds."],
    ["Source", about.source],
    ["Licence", about.licence],
    ["Data version", about.dataVersion],
    ["Data date", about.generated],
    ...about.notes.map((note): [string, string] => ["Note", note]),
  ];
}
