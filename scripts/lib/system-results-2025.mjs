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
  webPageTitles,
} from "./system-results-2025-map.mjs";
import { checkHeadline, organizationAliases } from "./headlines.mjs";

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

/** Decoded start and end text of a text fragment ("start" or
 * "start,end", percent-encoded; https://wicg.github.io/scroll-to-text-fragment/).
 * Throws on a prefix- or -suffix part, which the sources do not use. */
export function textFragmentParts(fragment) {
  const parts = fragment.split(",");
  if (
    parts.length > 2 ||
    parts.some((part) => !part || part.endsWith("-") || part.startsWith("-"))
  )
    throw new Error(`text fragment "${fragment}": not "start" or "start,end"`);
  const [start, end = null] = parts.map((part) => decodeURIComponent(part));
  return { start, end };
}

/* Text fragments match without regard to case or runs of white space. */
const fold = (text) => text.replace(/\s+/g, " ").toLowerCase();

/** `files`: [{ name, text }] sorted by name; `cards`: card codes. A report
 * is a PDF (report.pdfSha256, pdfPages; each result has a PDF page) or a
 * web report (report.webPages; each result has sourceUrl, the web page
 * report.webPages[page - 1], and a textFragment found in its quote). */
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
    const web = Array.isArray(report.webPages);
    if (web) {
      assert.ok(report.webPages.length > 0, `${where}: web pages`);
      report.webPages.forEach((page, index) => {
        assert.equal(page.page, index + 1, `${where}: web page ${index + 1}`);
        assert.match(page.url, /^https:\/\//, `${where}: web page URL`);
        assert.match(page.sha256, /^[0-9a-f]{64}$/, `${where}: page sha256`);
      });
      assert.ok(!(code in noPageLinks), `${where}: noPageLinks on web report`);
    } else {
      assert.match(report.pdfSha256, /^[0-9a-f]{64}$/, `${where}: PDF sha256`);
      assert.ok(
        Number.isInteger(report.pdfPages) && report.pdfPages >= 1,
        `${where}: PDF pages`,
      );
    }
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
        ...(web
          ? {
              webPages: report.webPages.map(({ page, url, sha256 }) => ({
                page,
                url,
                sha256,
              })),
            }
          : { pdfSha256: report.pdfSha256, pdfPages: report.pdfPages }),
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
      const pages = web ? report.webPages.length : report.pdfPages;
      assert.ok(
        Number.isInteger(result.page) &&
          result.page >= 1 &&
          result.page <= pages,
        `${id}: page`,
      );
      assert.ok(result.quote?.trim().length >= 20, `${id}: quote`);
      let citation;
      if (web) {
        const { url } = report.webPages[result.page - 1];
        assert.equal(
          result.sourceUrl,
          url,
          `${id}: sourceUrl is web page ${result.page}`,
        );
        assert.ok(result.textFragment, `${id}: textFragment`);
        const { start, end } = textFragmentParts(result.textFragment);
        const quote = fold(result.quote);
        if (!quote.includes(fold(start)))
          throw new Error(`${id}: text fragment start "${start}" not in quote`);
        if (end !== null && !quote.includes(fold(end)))
          throw new Error(`${id}: text fragment end "${end}" not in quote`);
        if (!(url in webPageTitles))
          throw new Error(`${id}: no webPageTitles entry for ${url}`);
        citation = {
          sourceUrl: url,
          textFragment: result.textFragment,
          sourceTitle: webPageTitles[url],
        };
      } else {
        assert.equal(result.sourceUrl, undefined, `${id}: sourceUrl on a PDF`);
        assert.equal(
          result.textFragment,
          undefined,
          `${id}: textFragment on a PDF`,
        );
        citation = {
          page: result.page,
          ...(code in noPageLinks ? { pageLink: false } : {}),
        };
      }
      assert.ok(result.statement?.trim(), `${id}: statement`);
      if (!levels.includes(result.level))
        throw new Error(`${id}: unknown level "${result.level}"`);
      if (!attributions.includes(result.attribution))
        throw new Error(`${id}: unknown attribution "${result.attribution}"`);
      const label = periodLabel(result, report);
      if (result.headline !== undefined) {
        // Tier 1 only (scripts/lib/headlines.mjs): proven word removal,
        // with who wrote it and who read it ("not yet checked by a
        // person" until someone has).
        assert.ok(result.headlineBy, `${id}: headline without headlineBy`);
        assert.ok(
          result.headlineCheckedBy,
          `${id}: headline without headlineCheckedBy`,
        );
        const check = checkHeadline({
          statement: result.statement.trim(),
          headline: result.headline,
          periodLabel: label,
          aliases: organizationAliases({
            code,
            names: [acronym, file.entity.name],
          }),
        });
        if (!check.ok)
          throw new Error(`${id}: headline is not Tier 1 (${check.reason})`);
      }
      results.push({
        id,
        code,
        rank: result.rank,
        reportUrl: report.url,
        ...citation,
        quote: result.quote.trim(),
        statement: result.statement.trim(),
        ...(result.headline !== undefined ? { headline: result.headline } : {}),
        level: result.level,
        attribution: result.attribution,
        ...(result.partners?.length ? { partners: result.partners } : {}),
        periodLabel: label,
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
      "Extracted from each report with its PDF page and a verbatim quote, then checked by a second reader (pass 'verify'). Only reviewed results are kept. Web reports (no PDF) cite the web page and a text fragment of the quote in place of the PDF page.",
    sources,
    results,
  };
}
