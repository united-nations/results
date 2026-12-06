// The latest annual report of every UN system body, as found and reviewed
// by hand on the date in `checked_on` (one CSV row per body). Only URLs in
// the `url` column were verified; candidate URLs in `notes` were not, so
// the notes stay in the CSV and do not go to the site.
// Usage: node scripts/prepare-annual-reports.mjs [data/sources/annual-report-links-2025.csv]
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { parseCsv } from "./lib/csv.mjs";
import {
  cardCodes,
  docTypes,
  expectedRows,
  statuses,
  urlKinds,
} from "./lib/annual-report-map.mjs";
import { nameMap } from "./lib/un-impacts-map.mjs";

const [file = "data/sources/annual-report-links-2025.csv"] =
  process.argv.slice(2);
const text = readFileSync(file, "utf8");
const rows = parseCsv(text);
assert.deepEqual(Object.keys(rows[0]), [
  "acronym",
  "entity",
  "status",
  "report_title",
  "period_covered",
  "url",
  "doc_type",
  "url_kind",
  "publisher",
  "checked_on",
  "notes",
]);
assert.equal(rows.length, expectedRows, "Row count changed");

const cards = new Set(
  JSON.parse(readFileSync("data/system-entities.json", "utf8")).entities.map(
    (entity) => entity.code,
  ),
);
for (const [acronym, code] of Object.entries(cardCodes))
  if (!cards.has(code))
    throw new Error(`cardCodes: ${acronym} → unknown card ${code}`);

const seen = new Set();
const reports = rows.map((row, index) => {
  const where = `row ${index + 1} (${row.acronym})`;
  const acronym = row.acronym.trim();
  assert.ok(acronym, `${where}: no acronym`);
  assert.ok(!seen.has(acronym), `${where}: duplicate acronym`);
  seen.add(acronym);
  if (!statuses.includes(row.status))
    throw new Error(`${where}: unknown status "${row.status}"`);
  if (!docTypes.includes(row.doc_type))
    throw new Error(`${where}: unknown doc_type "${row.doc_type}"`);
  if (!urlKinds.includes(row.url_kind))
    throw new Error(`${where}: unknown url_kind "${row.url_kind}"`);
  const url = row.url.trim() || null;
  const title = row.report_title.trim() || null;
  assert.equal(Boolean(url), Boolean(row.url_kind), `${where}: url/url_kind`);
  if (url) assert.match(url, /^https:\/\//, `${where}: not an https URL`);
  // doc_type is empty only for rows that name no document at all.
  if (!row.doc_type) assert.ok(!title && !url, `${where}: doc_type missing`);
  else assert.ok(title || url, `${where}: doc_type without a document`);
  // Two no_own_report rows link a web page without a document title.
  if (url && !title)
    assert.equal(row.status, "no_own_report", `${where}: URL without title`);
  if (row.status === "not_found")
    assert.ok(!url && !title, `${where}: not_found names a document`);
  if (row.status === "landing_2025" && url)
    assert.equal(row.url_kind, "landing", `${where}: landing_2025 kind`);
  if (row.status === "not_yet_2025")
    assert.ok(title, `${where}: not_yet_2025 without the latest report`);
  assert.match(row.checked_on, /^\d{4}-\d{2}-\d{2}$/, `${where}: checked_on`);
  const code =
    cardCodes[acronym] ??
    (cards.has(acronym) && !Object.values(cardCodes).includes(acronym)
      ? acronym
      : null);
  return {
    acronym,
    code,
    name: row.entity.trim(),
    status: row.status,
    title,
    period: row.period_covered.trim() || null,
    url,
    urlKind: row.url_kind || null,
    docType: row.doc_type || null,
    publisher: row.publisher.trim() || null,
    checkedOn: row.checked_on,
  };
});

const covered = new Set(reports.map((report) => report.code).filter(Boolean));
const missing = [...cards].filter((code) => !covered.has(code));
assert.deepEqual(missing, [], `Cards without a report row: ${missing}`);
assert.equal(
  reports.filter((report) => report.code).length,
  cards.size,
  "A card has two report rows",
);
for (const target of Object.values(nameMap))
  assert.ok(seen.has(target.report), `No report row for ${target.report}`);

const output = {
  title: "Annual reports for 2025 of UN system bodies",
  reportYear: 2025,
  method:
    "Found and reviewed by hand. Only the URL of each row was checked; a row without a URL names a document that could not be verified.",
  source: {
    file,
    review: file.replace(/\.csv$/, ".review.md"),
    sha256: createHash("sha256").update(text).digest("hex"),
  },
  reports,
};
writeFileSync(
  "data/annual-reports-2025.json",
  `${JSON.stringify(output, null, 2)}\n`,
);
const count = (rule) => reports.filter(rule).length;
console.log(`${reports.length} rows, ${covered.size} cards`);
for (const status of statuses)
  console.log(
    `${String(count((r) => r.status === status)).padStart(4)}  ${status} (${count((r) => r.status === status && r.url)} with URL)`,
  );
