import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import {
  buildSystemResults2025,
  textFragmentParts,
} from "../scripts/lib/system-results-2025.mjs";
import { noPageLinks } from "../scripts/lib/system-results-2025-map.mjs";

const root = new URL("../", import.meta.url);
const directory = "data/sources/system-results-2025";
const read = (file) => JSON.parse(readFileSync(new URL(file, root), "utf8"));
const output = read("data/system-results-2025.json");
/* The source files keep their organizations, also those that left the
 * page (snapshot.removed); the page leaves their results out (cardOf in
 * src/lib/system-results.ts). */
const snapshot = read("data/system-entities.json");
const cards = [
  ...snapshot.entities.map((e) => e.code),
  ...Object.keys(snapshot.mergedInto),
  ...snapshot.removed.map((row) => row.code),
];
const files = readdirSync(new URL(directory, root))
  .filter((name) => name.endsWith(".json"))
  .sort()
  .map((name) => ({
    name,
    text: readFileSync(new URL(`${directory}/${name}`, root), "utf8"),
  }));
const build = (list = files) =>
  buildSystemResults2025({ files: list, cards, directory });

test("2025 results: rebuilt from the committed sources", () => {
  assert.deepEqual(build(), output);
  assert.equal(output.sources.length, files.length);
});

test("2025 results: every result is reviewed, with quote and report", () => {
  assert.ok(output.results.length > 0);
  const sources = new Map(
    output.sources.map((source) => [source.code, source]),
  );
  for (const result of output.results) {
    assert.equal(result.reviewed, true);
    assert.ok(result.quote.length >= 20, result.id);
    assert.ok(result.statement.length > 0, result.id);
    assert.ok(cards.includes(result.code), result.code);
    const source = sources.get(result.code);
    assert.equal(result.reportUrl, source.report.url);
  }
  assert.ok(output.results.some((result) => result.code === "UN Secretariat"));
  const ids = output.results.map((result) => result.id);
  assert.equal(new Set(ids).size, ids.length);
});

test("2025 results: unreviewed results never reach the output", () => {
  const file = JSON.parse(files[0].text);
  const [first, ...rest] = file.results;
  file.results = [{ ...first, id: `${first.id}x`, reviewed: false }, ...rest];
  const text = JSON.stringify(file);
  const rebuilt = build([{ name: files[0].name, text }, ...files.slice(1)]);
  assert.ok(!rebuilt.results.some((result) => result.id === `${first.id}x`));
  assert.equal(rebuilt.results.length, output.results.length - 1);
});

test("2025 results: unverified files, unknown organizations and periods throw", () => {
  const changed = (mutate) => {
    const file = JSON.parse(files[0].text);
    mutate(file);
    return [
      { name: files[0].name, text: JSON.stringify(file) },
      ...files.slice(1),
    ];
  };
  assert.throws(
    () => build(changed((file) => (file.extraction.pass = "extract"))),
    /not verify/,
  );
  assert.throws(
    () => build(changed((file) => (file.entity.code = "XYZ"))),
    /unknown organization/,
  );
  assert.throws(
    () =>
      build(
        changed((file) => {
          const result = file.results.find((item) => item.reviewed);
          result.flags = ["period_differs_from_2025"];
          result.metrics = [{ ...result.metrics[0], period: "some time" }];
        }),
      ),
    /unmapped period/,
  );
});

/* Text fragments match without regard to case or runs of white space. */
const fold = (text) => text.replace(/\s+/g, " ").toLowerCase();

test("2025 results: every result has a literal quote and a working citation link", () => {
  const sources = new Map(
    output.sources.map((source) => [source.code, source]),
  );
  const noLink = new Set();
  let web = 0;
  for (const result of output.results) {
    const { report } = sources.get(result.code);
    assert.equal(typeof result.quote, "string", result.id);
    assert.ok(result.quote.trim().length > 0, result.id);
    if (report.webPages) {
      web += 1;
      // Web result: web page of the report and a text fragment of the quote.
      assert.equal(result.page, undefined, result.id);
      assert.equal(result.pageLink, undefined, result.id);
      assert.ok(
        report.webPages.some((page) => page.url === result.sourceUrl),
        result.id,
      );
      assert.match(result.sourceUrl, /^https:\/\/[^#]+$/, result.id);
      assert.match(result.textFragment, /^[^#\s]+$/, result.id);
      assert.ok(result.sourceTitle?.trim(), result.id);
      const { start, end } = textFragmentParts(result.textFragment);
      assert.ok(fold(result.quote).includes(fold(start)), result.id);
      if (end !== null)
        assert.ok(fold(result.quote).includes(fold(end)), result.id);
    } else {
      // PDF result: a page of the PDF, linked as url#page=N unless the
      // report's server cannot open at a page (noPageLinks).
      assert.equal(result.sourceUrl, undefined, result.id);
      assert.equal(result.textFragment, undefined, result.id);
      assert.match(report.pdfSha256, /^[0-9a-f]{64}$/, result.id);
      assert.ok(Number.isInteger(report.pdfPages), result.code);
      assert.ok(
        Number.isInteger(result.page) &&
          result.page >= 1 &&
          result.page <= report.pdfPages,
        result.id,
      );
      assert.match(result.reportUrl, /^https:\/\/[^#]+$/, result.id);
      if (result.code in noPageLinks) {
        assert.equal(result.pageLink, false, result.id);
        noLink.add(result.code);
      } else assert.equal(result.pageLink, undefined, result.id);
    }
  }
  assert.deepEqual([...noLink].sort(), ["IMO", "UNEP"]);
  assert.ok(web > 0);
});

test("2025 results: text fragments decode; web and PDF citations cannot mix", () => {
  assert.deepEqual(textFragmentParts("a%20b,c%2Cd"), {
    start: "a b",
    end: "c,d",
  });
  assert.deepEqual(textFragmentParts("only"), { start: "only", end: null });
  assert.throws(() => textFragmentParts("pre-,a,b"), /not "start"/);
  const index = files.findIndex((file) =>
    Array.isArray(JSON.parse(file.text).report.webPages),
  );
  assert.ok(index >= 0);
  const changed = (i, mutate) => {
    const file = JSON.parse(files[i].text);
    mutate(
      file,
      file.results.find((item) => item.reviewed),
    );
    return files.map((entry, j) =>
      j === i ? { name: entry.name, text: JSON.stringify(file) } : entry,
    );
  };
  assert.throws(
    () =>
      build(
        changed(index, (file, result) => (result.textFragment = "not%20there")),
      ),
    /not in quote/,
  );
  assert.throws(
    () => build(changed(index, (file, result) => delete result.sourceUrl)),
    /sourceUrl/,
  );
  const pdf = files.findIndex((file) => !JSON.parse(file.text).report.webPages);
  assert.throws(
    () =>
      build(
        changed(pdf, (file, result) => (result.sourceUrl = "https://x.org/")),
      ),
    /sourceUrl on a PDF/,
  );
  assert.throws(
    () => build(changed(pdf, (file) => delete file.report.pdfSha256)),
    /PDF sha256/,
  );
});

test("2025 results: headlines are Tier 1 and never touch statement or quote", () => {
  // The statement and quote of every result, as verified (fixture of
  // 8 Dec 2026, made before the headlines were added).
  const fixture = read(
    "tests/fixtures/system-results-2025-verified-text.json",
  ).results;
  const digest = (result) =>
    createHash("sha256")
      .update(JSON.stringify([result.statement, result.quote]))
      .digest("hex");
  let headlines = 0;
  for (const { text } of files)
    for (const result of JSON.parse(text).results) {
      assert.equal(digest(result), fixture[result.id], result.id);
      if (result.headline === undefined) continue;
      headlines += 1;
      assert.ok(result.headlineBy, result.id);
      assert.ok(result.headlineCheckedBy, result.id);
    }
  assert.equal(
    Object.keys(fixture).length,
    files.reduce((sum, file) => sum + JSON.parse(file.text).results.length, 0),
  );
  // 136 since review V6 #5 (the name stays before "'s" or a noun).
  assert.ok(headlines > 130, `${headlines} headlines`);
  // The output carries the headline; a headline that is not Tier 1, or
  // one without its checker, fails the build.
  assert.ok(output.results.some((result) => result.headline));
  const changed = (mutate) => {
    const index = files.findIndex((file) =>
      JSON.parse(file.text).results.some((result) => result.headline),
    );
    const file = JSON.parse(files[index].text);
    mutate(file.results.find((result) => result.headline));
    return files.map((entry, j) =>
      j === index ? { name: entry.name, text: JSON.stringify(file) } : entry,
    );
  };
  assert.throws(
    () => build(changed((result) => (result.headline += " More."))),
    /not Tier 1/,
  );
  assert.throws(
    () => build(changed((result) => delete result.headlineCheckedBy)),
    /headlineCheckedBy/,
  );
});
