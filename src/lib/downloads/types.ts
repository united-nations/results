/* Data downloads: the shape every set has, whatever its format. A set is
 * an About block and tables; the writers (formats.ts for CSV and JSON, xlsx.ts) turn
 * one set into one file. Pure types: no data imports. */

/** How a column is written. "list" cells hold arrays ("; " in CSV and
 * Excel, arrays in JSON); "url" cells become links in Excel; "usd" cells
 * get a thousands format in Excel (the value stays the raw number). */
export type ColumnType =
  "id" | "text" | "longtext" | "number" | "usd" | "year" | "url" | "list";

export type Column = {
  /** JSON key (camelCase). */
  key: string;
  /** Header in Excel and CSV: plain English, unit in brackets. */
  header: string;
  description: string;
  type: ColumnType;
};

export type Cell = string | number | boolean | null | readonly string[];
export type Row = Record<string, Cell>;

export type Table = {
  /** JSON key of the table (camelCase), e.g. "results". */
  key: string;
  /** Excel sheet name (31 characters at most). */
  sheet: string;
  /** One sentence: what one row is. */
  description: string;
  columns: Column[];
  rows: Row[];
  /** Long tables for analysts: in the JSON file only (not in Excel or
   * CSV). */
  jsonOnly?: true;
};

export type About = {
  title: string;
  /** One or two sentences: what the file holds. */
  summary: string;
  source: string;
  licence: string;
  dataVersion: string;
  /** The data date (ISO), not the build clock: a rebuild without a data
   * change gives the same text. */
  generated: string;
  /** How the data was made, what it does not hold, how to read it. */
  notes: string[];
};

export type DownloadSet = {
  about: About;
  tables: Table[];
  /** Key of the table that the plain CSV holds. */
  main: string;
};
