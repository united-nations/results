/** Parses RFC 4180 CSV text (quoted fields, "" escapes, CRLF or LF) into
 * objects keyed by the header row. Throws on a row with the wrong number
 * of fields or an unterminated quote. */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  let i = 0;
  const source = text.replace(/^﻿/, "");
  while (i < source.length) {
    const char = source[i];
    if (quoted) {
      if (char === '"' && source[i + 1] === '"') {
        field += '"';
        i += 2;
        continue;
      }
      if (char === '"') quoted = false;
      else field += char;
      i += 1;
      continue;
    }
    if (char === '"' && field === "") quoted = true;
    else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && source[i + 1] === "\n") i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += char;
    i += 1;
  }
  if (quoted) throw new Error("CSV: unterminated quoted field");
  if (field !== "" || row.length) {
    row.push(field);
    rows.push(row);
  }
  const [header, ...body] = rows;
  if (!header) throw new Error("CSV: no header row");
  return body.map((values, index) => {
    if (values.length !== header.length)
      throw new Error(
        `CSV: row ${index + 1} has ${values.length} fields, header has ${header.length}`,
      );
    return Object.fromEntries(header.map((key, k) => [key, values[k]]));
  });
}
