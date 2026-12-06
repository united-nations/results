/** Parses RFC 4180 CSV text (quoted fields, "" escapes, CRLF or LF) into
 * objects keyed by the header row. Throws on a quote inside an unquoted
 * field, text after a closing quote, an unterminated quote, a duplicate
 * header or a row with the wrong number of fields. */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  /* start: at the start of a field; plain: in an unquoted field;
   * quoted: inside quotes; closed: right after the closing quote. */
  let state = "start";
  let line = 1;
  const source = text.replace(/^﻿/, "");
  const fail = (message) => {
    throw new Error(`CSV line ${line}: ${message}`);
  };
  const endField = () => {
    row.push(field);
    field = "";
    state = "start";
  };
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (state === "quoted") {
      if (char === '"') {
        if (source[i + 1] === '"') {
          field += '"';
          i += 1;
        } else state = "closed";
      } else {
        if (char === "\n") line += 1;
        field += char;
      }
      continue;
    }
    if (char === ",") endField();
    else if (char === "\n" || char === "\r") {
      if (char === "\r" && source[i + 1] === "\n") i += 1;
      endField();
      rows.push(row);
      row = [];
      line += 1;
    } else if (state === "closed") fail("text after a closing quote");
    else if (char === '"') {
      if (state === "plain") fail("quote inside an unquoted field");
      state = "quoted";
    } else {
      field += char;
      state = "plain";
    }
  }
  if (state === "quoted") fail("unterminated quoted field");
  if (state !== "start" || field !== "" || row.length) {
    endField();
    rows.push(row);
  }
  const [header, ...body] = rows;
  if (!header) throw new Error("CSV: no header row");
  if (new Set(header).size !== header.length)
    throw new Error("CSV: duplicate header");
  return body.map((values, index) => {
    if (values.length !== header.length)
      throw new Error(
        `CSV: row ${index + 1} has ${values.length} fields, header has ${header.length}`,
      );
    return Object.fromEntries(header.map((key, k) => [key, values[k]]));
  });
}
