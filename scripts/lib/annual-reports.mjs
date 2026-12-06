// Builds data/annual-reports-2025.json from the reviewed CSV
// (scripts/prepare-annual-reports.mjs; tests/system-results-data.test.mjs).
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { parseCsv } from "./csv.mjs";
import {
  cardCodes,
  docTypes,
  expectedRows,
  periods,
  reviewNote,
  statuses,
  titleNotes,
  urlKinds,
  withheld,
} from "./annual-report-map.mjs";
import { nameMap } from "./un-impacts-map.mjs";

export const columns = [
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
];

/** `cards`: the card codes of data/system-entities.json. Throws on an
 * unknown status, doc_type, URL kind or period, a duplicate row, a card
 * without a row and a review note in a title. `expected`: row count. */
export function buildAnnualReports({
  text,
  file,
  cards,
  expected = expectedRows,
  impactsMap = nameMap,
}) {
  const known = new Set(cards);
  for (const [acronym, code] of Object.entries(cardCodes))
    if (!known.has(code))
      throw new Error(`cardCodes: ${acronym} → unknown card ${code}`);
  const rows = parseCsv(text);
  assert.deepEqual(Object.keys(rows[0] ?? {}), columns, "Unexpected columns");
  assert.equal(rows.length, expected, "Row count changed");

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
    const csvUrl = row.url.trim() || null;
    let title = row.report_title.trim() || null;
    assert.equal(Boolean(csvUrl), Boolean(row.url_kind), `${where}: url_kind`);
    if (csvUrl) assert.match(csvUrl, /^https:\/\//, `${where}: not https`);
    // doc_type is empty only for rows that name no document at all.
    if (!row.doc_type)
      assert.ok(!title && !csvUrl, `${where}: doc_type missing`);
    else assert.ok(title || csvUrl, `${where}: doc_type without a document`);
    // Two no_own_report rows link a web page without a document title.
    if (csvUrl && !title)
      assert.equal(row.status, "no_own_report", `${where}: URL without title`);
    if (row.status === "not_found")
      assert.ok(!csvUrl && !title, `${where}: not_found names a document`);
    if (row.status === "landing_2025" && csvUrl)
      assert.equal(row.url_kind, "landing", `${where}: landing_2025 kind`);
    if (row.status === "not_yet_2025")
      assert.ok(title, `${where}: not_yet_2025 without the latest report`);
    assert.match(row.checked_on, /^\d{4}-\d{2}-\d{2}$/, `${where}: date`);

    const rawPeriod = row.period_covered.trim();
    let period = null;
    if (rawPeriod) {
      if (!(rawPeriod in periods))
        throw new Error(`${where}: unmapped period "${rawPeriod}"`);
      period = periods[rawPeriod];
    }
    for (const note of titleNotes) if (title) title = title.replace(note, "");
    const hidden = acronym in withheld;
    if (hidden) title = null;
    for (const value of [title, period?.[0]])
      if (value && reviewNote.test(value))
        throw new Error(`${where}: review note in "${value}"`);

    const code =
      cardCodes[acronym] ??
      (known.has(acronym) && !Object.values(cardCodes).includes(acronym)
        ? acronym
        : null);
    return {
      acronym,
      code,
      name: row.entity.trim(),
      status: row.status,
      title,
      period: hidden ? null : (period?.[0] ?? null),
      covers2025: hidden ? false : (period?.[1] ?? false),
      url: hidden ? null : csvUrl,
      urlKind: hidden ? null : row.url_kind || null,
      docType: hidden ? null : row.doc_type || null,
      publisher: hidden ? null : row.publisher.trim() || null,
      ...(hidden ? { withheld: withheld[acronym] } : {}),
      checkedOn: row.checked_on,
    };
  });
  for (const acronym of Object.keys(withheld))
    assert.ok(seen.has(acronym), `withheld: no row ${acronym}`);

  const covered = new Set(reports.map((report) => report.code).filter(Boolean));
  const missing = cards.filter((code) => !covered.has(code));
  assert.deepEqual(missing, [], `Cards without a report row: ${missing}`);
  assert.equal(
    reports.filter((report) => report.code).length,
    known.size,
    "A card has two report rows",
  );
  for (const target of Object.values(impactsMap))
    assert.ok(seen.has(target.report), `No report row for ${target.report}`);

  return {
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
}
