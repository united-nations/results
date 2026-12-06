import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { nameMap } from "../scripts/lib/un-impacts-map.mjs";
import {
  cardCodes,
  docTypes,
  expectedRows,
  statuses,
  urlKinds,
} from "../scripts/lib/annual-report-map.mjs";

const read = (path) =>
  JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), "utf8"));
const impacts = read("data/un-impacts-2024.json");
const reports = read("data/annual-reports-2025.json");
const cards = new Set(
  read("data/system-entities.json").entities.map((e) => e.code),
);

test("un-impacts: 126 hand-written 2024 records with source and attribution", () => {
  assert.equal(impacts.records.length, 126);
  assert.equal(impacts.reportYear, 2024);
  assert.match(impacts.source.revision, /^[0-9a-f]{40}$/);
  assert.match(impacts.source.sha256, /^[0-9a-f]{64}$/);
  assert.ok(impacts.source.url.includes(impacts.source.revision));
  assert.equal(
    impacts.attribution,
    "Compiled by Lennart Klein, impacts.unfck.org",
  );
  const ids = impacts.records.map((record) => record.id);
  assert.equal(new Set(ids).size, ids.length, "duplicate id");
});

test("un-impacts: every record maps through the explicit name map", () => {
  for (const record of impacts.records) {
    const target = nameMap[record.entity];
    assert.ok(target, `unmapped ${record.entity}`);
    assert.equal(record.code, target.code);
    assert.equal(record.report, target.report);
    assert.equal(record.department, target.department);
    if (record.code !== null) assert.ok(cards.has(record.code), record.code);
    assert.ok(record.text.startsWith(record.highlight));
    assert.equal(record.text, record.text.trim());
    assert.doesNotMatch(record.searchText, /[‐‑A-Z]/);
  }
});

test("un-impacts: Secretariat departments show under the Secretariat cards", () => {
  const departments = impacts.records.filter((record) => record.department);
  assert.equal(departments.length, 32);
  for (const record of departments)
    assert.ok(
      ["UN Secretariat", "Peacekeeping Operations"].includes(record.code),
    );
  assert.equal(nameMap.UNMAS.code, "Peacekeeping Operations");
  assert.equal(nameMap.UNODC.code, "UN Secretariat");
  assert.equal(nameMap.ITC.code, null);
  assert.equal(nameMap["Spotlight Initiative"].code, null);
});

test("annual reports: one row per body, every card covered once", () => {
  assert.equal(reports.reports.length, expectedRows);
  const acronyms = reports.reports.map((report) => report.acronym);
  assert.equal(new Set(acronyms).size, acronyms.length);
  const codes = reports.reports.map((report) => report.code).filter(Boolean);
  assert.equal(new Set(codes).size, codes.length);
  assert.deepEqual(new Set(codes), cards);
  for (const [acronym, code] of Object.entries(cardCodes))
    assert.equal(
      reports.reports.find((report) => report.acronym === acronym)?.code,
      code,
    );
  for (const target of Object.values(nameMap))
    assert.ok(acronyms.includes(target.report), target.report);
  const csv = readFileSync(
    new URL(`../${reports.source.file}`, import.meta.url),
  );
  assert.equal(
    createHash("sha256").update(csv).digest("hex"),
    reports.source.sha256,
    "data/annual-reports-2025.json is older than its CSV: rerun the script",
  );
});

test("annual reports: statuses, kinds and URLs follow the rules", () => {
  for (const report of reports.reports) {
    assert.ok(statuses.includes(report.status), report.status);
    assert.ok(docTypes.includes(report.docType ?? ""), report.docType);
    assert.ok(urlKinds.includes(report.urlKind ?? ""), report.urlKind);
    assert.equal(report.url === null, report.urlKind === null);
    if (report.url) assert.match(report.url, /^https:\/\//);
    if (report.status === "not_found") assert.equal(report.url, null);
    // Unverified candidate URLs stay in the CSV notes, not in the site data.
    assert.equal("notes" in report, false);
  }
  const text = JSON.stringify(reports);
  assert.doesNotMatch(text, /UNVERIFIED/);
});
