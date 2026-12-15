import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parseCsv } from "../scripts/lib/csv.mjs";
import { featured, nameMap } from "../scripts/lib/un-impacts-map.mjs";
import { buildUnImpacts } from "../scripts/lib/un-impacts.mjs";
import {
  cardCodes,
  docTypes,
  expectedRows,
  reviewNote,
  statuses,
  urlKinds,
  withheld,
} from "../scripts/lib/annual-report-map.mjs";
import { buildAnnualReports, columns } from "../scripts/lib/annual-reports.mjs";

const path = (file) => new URL(`../${file}`, import.meta.url);
const read = (file) => JSON.parse(readFileSync(path(file), "utf8"));
const impacts = read("data/un-impacts-2024.json");
const reports = read("data/annual-reports-2025.json");
/* The data files keep the codes of their own sources: the cards, the CEB
 * rows that are part of a card (Peacekeeping Operations, UNODC) and the
 * organizations that left the page. The page maps them (cardOf in
 * src/lib/system-results.ts). */
const snapshot = read("data/system-entities.json");
const cards = [
  ...snapshot.entities.map((e) => e.code),
  ...Object.keys(snapshot.mergedInto),
  ...snapshot.removed.map((row) => row.code),
];
const csvFile = reports.source.file;
const csvText = readFileSync(path(csvFile), "utf8");
const csvRows = parseCsv(csvText);

const cell = (value) =>
  /[",\n\r]/.test(String(value))
    ? `"${String(value).replaceAll('"', '""')}"`
    : String(value);
const toCsv = (header, rows) =>
  [header, ...rows.map((row) => header.map((key) => row[key]))]
    .map((values) => values.map(cell).join(","))
    .join("\n") + "\n";

/* impacts.csv rebuilt from the committed records (same fields). */
const impactsRows = impacts.records.map((record) => ({
  id: String(record.id),
  entity: record.entity,
  highlight: record.highlight,
  impact: record.text,
}));
const impactsCsv = (rows) =>
  toCsv(["id", "entity", "highlight", "impact"], rows);
const revision = impacts.source.revision;

test("csv: quoted fields parse; stray quotes and broken rows throw", () => {
  assert.deepEqual(parseCsv('a,b\n"x,""y""",2\r\n3,\n'), [
    { a: 'x,"y"', b: "2" },
    { a: "3", b: "" },
  ]);
  assert.throws(() => parseCsv('a\nx"y\n'), /quote inside an unquoted/);
  assert.throws(() => parseCsv('a\n"x"y\n'), /text after a closing quote/);
  assert.throws(() => parseCsv('a\n"x\n'), /unterminated/);
  assert.throws(() => parseCsv("a,b\n1\n"), /fields/);
  assert.throws(() => parseCsv("a,a\n1,2\n"), /duplicate header/);
});

test("un-impacts: 126 records with source, attribution and card leads", () => {
  assert.equal(impacts.records.length, 126);
  assert.equal(impacts.reportYear, 2024);
  assert.match(revision, /^[0-9a-f]{40}$/);
  assert.ok(impacts.source.url.includes(revision));
  assert.equal(
    impacts.attribution,
    "Compiled by Lennart Klein, impacts.unfck.org",
  );
  const ids = impacts.records.map((record) => record.id);
  assert.equal(new Set(ids).size, ids.length, "duplicate id");
  // Hand-picked leads win over the rule; one lead per card or body.
  for (const [id] of featured) assert.ok(impacts.leads.includes(id), id);
  const leadOwners = impacts.records
    .filter((record) => impacts.leads.includes(record.id))
    .map((record) => record.code ?? record.report);
  assert.equal(new Set(leadOwners).size, leadOwners.length);
  // Rebuilding from the same text gives the committed file.
  const rebuilt = buildUnImpacts({
    text: impactsCsv(impactsRows),
    revision,
    cards,
  });
  assert.deepEqual(
    { ...rebuilt, source: undefined },
    { ...impacts, source: undefined },
  );
});

test("un-impacts: every record maps through the explicit name map", () => {
  for (const record of impacts.records) {
    const target = nameMap[record.entity];
    assert.ok(target, `unmapped ${record.entity}`);
    assert.equal(record.code, target.code);
    assert.equal(record.report, target.report);
    assert.equal(record.department, target.department);
    if (record.code !== null) assert.ok(cards.includes(record.code));
    assert.ok(record.text.startsWith(record.highlight));
    assert.doesNotMatch(record.searchText, /[‐‑A-Z]/);
  }
  const departments = impacts.records.filter((record) => record.department);
  assert.equal(departments.length, 32);
  assert.equal(nameMap.UNMAS.code, "Peacekeeping Operations");
  assert.equal(nameMap.UNODC.code, "UN Secretariat");
  assert.equal(nameMap.ITC.code, null);
});

test("un-impacts: unknown names, duplicate ids, counts and revisions throw", () => {
  const changed = (index, patch) =>
    impactsRows.map((row, i) => (i === index ? { ...row, ...patch } : row));
  const build = (rows, rev = revision) =>
    buildUnImpacts({ text: impactsCsv(rows), revision: rev, cards });
  assert.throws(() => build(changed(3, { entity: "UNXYZ" })), /Unmapped/);
  assert.throws(() => build(changed(3, { id: "1" })), /Duplicate id/);
  assert.throws(() => build(impactsRows.slice(1)), /Record count/);
  assert.throws(() => build(impactsRows, "HEAD"), /full commit/);
});

test("annual reports: rebuilt from the committed CSV; every card once", () => {
  assert.equal(
    createHash("sha256").update(csvText).digest("hex"),
    reports.source.sha256,
    "data/annual-reports-2025.json is older than its CSV: rerun the script",
  );
  assert.deepEqual(
    buildAnnualReports({ text: csvText, file: csvFile, cards }),
    reports,
  );
  assert.equal(reports.reports.length, expectedRows);
  const codes = reports.reports.map((report) => report.code).filter(Boolean);
  assert.deepEqual(new Set(codes), new Set(cards));
  assert.equal(codes.length, cards.length);
  for (const [acronym, code] of Object.entries(cardCodes))
    assert.equal(
      reports.reports.find((report) => report.acronym === acronym)?.code,
      code,
    );
});

test("annual reports: each URL is the CSV url cell; no URL from notes", () => {
  const byAcronym = new Map(csvRows.map((row) => [row.acronym, row]));
  const urlCells = new Set(csvRows.map((row) => row.url).filter(Boolean));
  for (const report of reports.reports) {
    const row = byAcronym.get(report.acronym);
    assert.equal(
      report.url,
      report.acronym in withheld ? null : row.url || null,
      report.acronym,
    );
  }
  const json = JSON.stringify(reports);
  for (const row of csvRows)
    for (const url of row.notes.match(/https?:\/\/[^\s;,)]+/g) ?? [])
      if (!urlCells.has(url))
        assert.ok(!json.includes(url), `${row.acronym}: notes URL ${url}`);
  assert.doesNotMatch(json, /UNVERIFIED/);
  assert.equal("notes" in reports.reports[0], false);
});

test("annual reports: DPO/UNMAS PDF is withheld", () => {
  const dpo = reports.reports.find((report) => report.acronym === "DPO");
  assert.equal(dpo.url, null);
  assert.equal(dpo.title, null);
  assert.ok(dpo.withheld);
});

test("annual reports: values, period labels and titles carry no review notes", () => {
  for (const report of reports.reports) {
    assert.ok(statuses.includes(report.status), report.status);
    assert.ok(docTypes.includes(report.docType ?? ""), report.docType);
    assert.ok(urlKinds.includes(report.urlKind ?? ""), report.urlKind);
    assert.equal(report.url === null, report.urlKind === null);
    for (const value of [report.title, report.period])
      if (value) assert.doesNotMatch(value, reviewNote, report.acronym);
    if (report.covers2025) assert.equal(report.period, "2025");
  }
  const unicef = reports.reports.find((report) => report.acronym === "UNICEF");
  assert.equal(unicef.covers2025, true);
  const who = reports.reports.find((report) => report.acronym === "WHO");
  assert.equal(who.covers2025, false);
  assert.equal(who.period, "2024–25 biennium");
  const unesco = reports.reports.find((report) => report.acronym === "UNESCO");
  assert.doesNotMatch(unesco.title, /latest found/);
});

test("annual reports: bad values throw", () => {
  const build = (mutate) => {
    const rows = csvRows.map((row) => ({ ...row }));
    mutate(rows);
    return buildAnnualReports({
      text: toCsv(columns, rows),
      file: csvFile,
      cards,
    });
  };
  const at = (acronym, rows) => rows.find((row) => row.acronym === acronym);
  assert.throws(
    () => build((rows) => (at("UNICEF", rows).status = "pdf_2026")),
    /unknown status/,
  );
  assert.throws(
    () => build((rows) => (at("UNICEF", rows).doc_type = "brochure")),
    /unknown doc_type/,
  );
  assert.throws(
    () => build((rows) => (at("UNICEF", rows).period_covered = "sometime")),
    /unmapped period/,
  );
  assert.throws(
    () =>
      build(
        (rows) => (at("UNICEF", rows).report_title += " (believed to be X)"),
      ),
    /review note/,
  );
  assert.throws(
    () => build((rows) => (at("UNDP", rows).acronym = "UNICEF")),
    /duplicate acronym/,
  );
  assert.throws(
    () => build((rows) => (at("WTO", rows).acronym = "WTO2")),
    /Cards without a report row/,
  );
});
