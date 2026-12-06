// Builds data/system-results-2025.json from the verified extraction files
// in data/sources/system-results-2025/ (one per organization; schema and
// method in the extraction notes). Used by
// scripts/prepare-system-results-2025.mjs and its tests.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  attributions,
  cardCodes,
  levels,
  noPageLinks,
  periodLabels,
} from "./system-results-2025-map.mjs";

const periodFlags = ["period_differs_from_2025", "cumulative_multi_year"];

/** Short period label of a result, or null when it covers 2025. */
export function periodLabel(result, report) {
  const flags = new Set(result.flags);
  if (!periodFlags.some((flag) => flags.has(flag))) return null;
  const other = result.metrics.find((metric) => metric.period !== "2025");
  const key = other ? other.period : `report:${report.periodCovered}`;
  if (!(key in periodLabels))
    throw new Error(`${result.id}: unmapped period "${key}"`);
  return (
    periodLabels[key] ??
    (flags.has("cumulative_multi_year") ? "Several years" : "Not only 2025")
  );
}

/** `files`: [{ name, text }] sorted by name; `cards`: card codes. */
export function buildSystemResults2025({ files, cards, directory }) {
  const known = new Set(cards);
  const seenCodes = new Set();
  const seenIds = new Set();
  const sources = [];
  const results = [];
  for (const { name, text } of files) {
    const file = JSON.parse(text);
    const where = name;
    assert.equal(file.schemaVersion, "0.1", `${where}: schema version`);
    if (file.extraction?.pass !== "verify")
      throw new Error(
        `${where}: pass is "${file.extraction?.pass}", not verify`,
      );
    const acronym = file.entity.code;
    const code = cardCodes[acronym] ?? acronym;
    if (!known.has(code))
      throw new Error(`${where}: unknown organization "${acronym}"`);
    assert.ok(!seenCodes.has(code), `${where}: second file for ${code}`);
    seenCodes.add(code);
    const { report } = file;
    assert.match(report.url, /^https:\/\//, `${where}: report URL`);
    assert.match(report.pdfSha256, /^[0-9a-f]{64}$/, `${where}: PDF sha256`);
    sources.push({
      code,
      acronym,
      file: `${directory}/${name}`,
      sha256: createHash("sha256").update(text).digest("hex"),
      report: {
        title: report.title,
        symbol: report.symbol ?? null,
        url: report.url,
        periodCovered: report.periodCovered,
        pdfSha256: report.pdfSha256,
        pdfPages: report.pdfPages,
      },
      extraction: {
        extractor: file.extraction.extractor,
        verifier: file.extraction.verifier ?? null,
        verifiedOn: file.extraction.verifiedOn ?? null,
      },
    });
    for (const result of file.results) {
      if (result.reviewed !== true) continue;
      const id = result.id;
      assert.ok(!seenIds.has(id), `${where}: duplicate id ${id}`);
      seenIds.add(id);
      assert.ok(
        Number.isInteger(result.page) &&
          result.page >= 1 &&
          result.page <= report.pdfPages,
        `${id}: page`,
      );
      assert.ok(result.quote?.trim().length >= 20, `${id}: quote`);
      assert.ok(result.statement?.trim(), `${id}: statement`);
      if (!levels.includes(result.level))
        throw new Error(`${id}: unknown level "${result.level}"`);
      if (!attributions.includes(result.attribution))
        throw new Error(`${id}: unknown attribution "${result.attribution}"`);
      results.push({
        id,
        code,
        rank: result.rank,
        reportUrl: report.url,
        page: result.page,
        ...(code in noPageLinks ? { pageLink: false } : {}),
        quote: result.quote.trim(),
        statement: result.statement.trim(),
        level: result.level,
        attribution: result.attribution,
        ...(result.partners?.length ? { partners: result.partners } : {}),
        periodLabel: periodLabel(result, report),
        flags: result.flags,
        metrics: result.metrics,
        confidence: result.confidence,
        sdgs: result.sdgs,
        reviewed: true,
      });
    }
  }
  for (const code of Object.keys(noPageLinks))
    assert.ok(known.has(code), `noPageLinks: unknown organization ${code}`);
  results.sort((a, b) =>
    a.code === b.code ? a.rank - b.rank : a.code.localeCompare(b.code),
  );
  return {
    title: "Results from the 2025 annual reports of UN system organizations",
    method:
      "Extracted from each report with its PDF page and a verbatim quote, then checked by a second reader (pass 'verify'). Only reviewed results are kept.",
    sources,
    results,
  };
}
