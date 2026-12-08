/* The Excel writer of a download set. exceljs runs only in the download
 * route at build time (next.config.ts: serverExternalPackages); no page
 * imports this file. */
import ExcelJS from "exceljs";
import { aboutRows, cellText, maxCellLength } from "./formats";
import type { Column, DownloadSet } from "./types";

/** UN blue for text (--color-un-blue-text): white on it is 4.9:1 (WCAG AA);
 * white on the brand blue #009EDB is only 3.0:1. */
const headerFill = "FF0077B8";
const maxHyperlinks = 65_530;

const widths: Record<Column["type"], number> = {
  id: 16,
  text: 32,
  longtext: 60,
  number: 14,
  usd: 18,
  year: 10,
  url: 40,
  list: 32,
};

function addSheet(
  book: ExcelJS.Workbook,
  name: string,
  columns: { header: string; width: number; wrap: boolean }[],
) {
  if (name.length > 31)
    throw new Error(`Sheet name over 31 characters: ${name}`);
  const sheet = book.addWorksheet(name, {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  sheet.columns = columns.map(({ header, width, wrap }) => ({
    header,
    width,
    style: wrap ? { alignment: { wrapText: true, vertical: "top" } } : {},
  }));
  const head = sheet.getRow(1);
  head.font = { bold: true, color: { argb: "FFFFFFFF" } };
  head.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: headerFill },
  };
  head.alignment = { vertical: "top", wrapText: true };
  return sheet;
}

const checkLength = (sheet: string, text: string) => {
  if (text.length > maxCellLength)
    throw new Error(`${sheet}: a cell has ${text.length} characters`);
};

/** Workbook: "About" first, then one sheet per table, then "Columns".
 * Header row bold white on UN blue, frozen, with an auto filter; links
 * are real links; long text wraps. */
export async function toXlsx(set: DownloadSet): Promise<Uint8Array> {
  const book = new ExcelJS.Workbook();
  // The data date, not the build clock (same text for the same data).
  const date = new Date(`${set.about.generated}T00:00:00Z`);
  if (Number.isNaN(date.getTime()))
    throw new Error(`Data date "${set.about.generated}" is not a date`);
  book.creator = "UN Results website";
  book.created = date;
  book.modified = date;
  book.title = set.about.title;

  const about = addSheet(book, "About", [
    { header: "Field", width: 28, wrap: false },
    { header: "Value", width: 110, wrap: true },
  ]);
  for (const [field, value] of aboutRows(set)) {
    checkLength("About", value);
    about.addRow([field, value]);
  }

  const sheetTables = set.tables.filter(({ jsonOnly }) => !jsonOnly);
  for (const table of sheetTables) {
    const sheet = addSheet(
      book,
      table.sheet,
      table.columns.map(({ header, type }) => ({
        header,
        width: widths[type],
        wrap: type === "longtext" || type === "list" || type === "text",
      })),
    );
    let links = 0;
    for (const row of table.rows) {
      const added = sheet.addRow(
        table.columns.map(({ key, type }) => {
          const value = row[key];
          if (value === undefined)
            throw new Error(`${table.sheet}: a row has no "${key}"`);
          if (value === null) return null;
          if (type === "url") {
            if (typeof value !== "string" || !/^https?:\/\//.test(value))
              throw new Error(`${table.sheet}.${key}: not a link: ${value}`);
            if (++links > maxHyperlinks)
              throw new Error(
                `${table.sheet}: more than ${maxHyperlinks} links`,
              );
            return { text: value, hyperlink: value };
          }
          if (typeof value === "number") return value;
          const text = cellText(value);
          checkLength(table.sheet, text);
          return text;
        }),
      );
      table.columns.forEach(({ type }, index) => {
        const cell = added.getCell(index + 1);
        if (type === "usd") cell.numFmt = "#,##0";
        if (type === "url")
          cell.font = { color: { argb: headerFill }, underline: true };
      });
    }
    sheet.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: table.rows.length + 1, column: table.columns.length },
    };
  }

  const columns = addSheet(book, "Columns", [
    { header: "Sheet", width: 22, wrap: false },
    { header: "Column", width: 34, wrap: true },
    { header: "What it holds", width: 100, wrap: true },
  ]);
  for (const table of sheetTables)
    for (const { header, description } of table.columns)
      columns.addRow([table.sheet, header, description]);

  const sheets = book.worksheets.map(({ name }) => name);
  if (new Set(sheets).size !== sheets.length)
    throw new Error(`Duplicate sheet names: ${sheets.join(", ")}`);
  return withZipDates(new Uint8Array(await book.xlsx.writeBuffer()), date);
}

/** exceljs (JSZip) stamps each zip entry with the build clock. Set every
 * entry's DOS time and date to the data date, so the same data gives the
 * same bytes: local headers (bytes 10–13) and central directory entries
 * (bytes 12–15), walked from the central directory. */
export function withZipDates(zip: Uint8Array, date: Date): Uint8Array {
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  let end = zip.byteLength - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error("xlsx: no end of central directory");
  const entries = view.getUint16(end + 10, true);
  const dosDate =
    ((date.getUTCFullYear() - 1980) << 9) |
    ((date.getUTCMonth() + 1) << 5) |
    date.getUTCDate();
  let offset = view.getUint32(end + 16, true);
  for (let i = 0; i < entries; i++) {
    if (view.getUint32(offset, true) !== 0x02014b50)
      throw new Error(`xlsx: no central directory entry at ${offset}`);
    view.setUint16(offset + 12, 0, true);
    view.setUint16(offset + 14, dosDate, true);
    const local = view.getUint32(offset + 42, true);
    if (view.getUint32(local, true) !== 0x04034b50)
      throw new Error(`xlsx: no local header at ${local}`);
    view.setUint16(local + 10, 0, true);
    view.setUint16(local + 12, dosDate, true);
    offset +=
      46 +
      view.getUint16(offset + 28, true) +
      view.getUint16(offset + 30, true) +
      view.getUint16(offset + 32, true);
  }
  return zip;
}
