import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { buildSystemResults2025 } from "../scripts/lib/system-results-2025.mjs";

const root = new URL("../", import.meta.url);
const directory = "data/sources/system-results-2025";
const read = (file) => JSON.parse(readFileSync(new URL(file, root), "utf8"));
const output = read("data/system-results-2025.json");
const cards = read("data/system-entities.json").entities.map((e) => e.code);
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

test("2025 results: every result is reviewed, with page, quote and report", () => {
  assert.ok(output.results.length > 0);
  const sources = new Map(
    output.sources.map((source) => [source.code, source]),
  );
  for (const result of output.results) {
    assert.equal(result.reviewed, true);
    assert.ok(Number.isInteger(result.page) && result.page >= 1, result.id);
    assert.ok(result.quote.length >= 20, result.id);
    assert.ok(result.statement.length > 0, result.id);
    assert.ok(cards.includes(result.code), result.code);
    const source = sources.get(result.code);
    assert.equal(result.reportUrl, source.report.url);
    assert.ok(result.page <= source.report.pdfPages, result.id);
    assert.match(source.report.pdfSha256, /^[0-9a-f]{64}$/);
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
