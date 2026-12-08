// Headlines of the 2025 results (scripts/lib/headlines.mjs).
//
//   node scripts/check-headlines.mjs            check every headline in the
//                                               source files; exit 1 on a
//                                               headline that is not Tier 1
//   node scripts/check-headlines.mjs --write-review
//                                               write the owner's review
//                                               list (statement vs headline)
//                                               to data/sources/
//   node scripts/check-headlines.mjs --write-tier1
//                                               add (or update) the Tier 1
//                                               headline of each result,
//                                               then check
//
// --write-tier1 inserts three lines after each "statement" line of
// data/sources/system-results-2025/<ORG>.json (headline, headlineBy,
// headlineCheckedBy). It never changes another line; it throws when the
// statement or quote of any result would change. Run
// scripts/prepare-system-results-2025.mjs after it.
import assert from "node:assert/strict";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import {
  checkHeadline,
  organizationAliases,
  tier1Headline,
} from "./lib/headlines.mjs";
import { periodLabel } from "./lib/system-results-2025.mjs";
import { cardCodes } from "./lib/system-results-2025-map.mjs";

const directory = "data/sources/system-results-2025";
const write = process.argv.includes("--write-tier1");
const review = process.argv.includes("--write-review");
const reviewFile = "data/sources/system-results-2025-headlines-review.json";
const reviewRows = [];
const by = "scripts/check-headlines.mjs --write-tier1 (Tier 1: words removed)";
// The script proves only that words were removed and the numbers are
// unchanged, not that the meaning is the same: a person must read each
// headline and then write their name here.
const checkedBy = "not yet checked by a person";

let written = 0;
let checked = 0;
const failed = [];
for (const name of readdirSync(directory)
  .filter((file) => file.endsWith(".json"))
  .sort()) {
  const path = `${directory}/${name}`;
  let text = readFileSync(path, "utf8");
  const file = JSON.parse(text);
  const acronym = file.entity.code;
  const code = cardCodes[acronym] ?? acronym;
  const aliases = organizationAliases({
    code,
    names: [acronym, file.entity.name],
  });
  for (const result of file.results) {
    if (result.reviewed !== true) continue;
    const label = periodLabel(result, file.report);
    const statement = result.statement.trim();
    if (write) {
      const headline = tier1Headline({
        statement,
        periodLabel: label,
        aliases,
      });
      const line = `      "statement": ${JSON.stringify(result.statement)},\n`;
      const at = text.indexOf(line);
      assert.ok(at >= 0, `${result.id}: statement line not found`);
      assert.equal(
        text.indexOf(line, at + 1),
        -1,
        `${result.id}: statement line twice`,
      );
      // Drop earlier headline lines of this result, then add the new ones.
      const after = at + line.length;
      const old = /^(?: {6}"headline(?:By|CheckedBy)?": .*\n)*/.exec(
        text.slice(after),
      )[0];
      const lines = headline
        ? [
            `      "headline": ${JSON.stringify(headline)},\n`,
            `      "headlineBy": ${JSON.stringify(by)},\n`,
            `      "headlineCheckedBy": ${JSON.stringify(checkedBy)},\n`,
          ].join("")
        : "";
      text = text.slice(0, after) + lines + text.slice(after + old.length);
      if (headline) written += 1;
      result.headline = headline ?? undefined;
    }
    if (result.headline === undefined) continue;
    checked += 1;
    reviewRows.push({
      id: result.id,
      statement,
      headline: result.headline,
      checkedBy: result.headlineCheckedBy,
      verdict: null,
    });
    const check = checkHeadline({
      statement,
      headline: result.headline,
      periodLabel: label,
      aliases,
    });
    if (!check.ok) failed.push(`${result.id}: ${check.reason}`);
  }
  if (write) {
    // Every other field stays as it was.
    const before = JSON.parse(readFileSync(path, "utf8"));
    const after = JSON.parse(text);
    const strip = (item) =>
      Object.fromEntries(
        Object.entries(item).filter(([key]) => !key.startsWith("headline")),
      );
    assert.deepEqual(
      { ...after, results: after.results.map(strip) },
      { ...before, results: before.results.map(strip) },
      `${name}: a field other than the headline changed`,
    );
    writeFileSync(path, text);
  }
}
if (review)
  writeFileSync(
    reviewFile,
    `${JSON.stringify(
      {
        status:
          "Tier 1 headlines for a person to read. The Organizations page shows them in place of the statement (owner decision, 8 Dec 2026), but no person has read them yet. The script proves only that words were removed (the organization as subject, the plain “in 2025”) and that the numbers are unchanged; it does not prove the same meaning. For each row, set verdict to “ok” or a reason, then write your name in headlineCheckedBy of the source file.",
        made: "node scripts/check-headlines.mjs --write-review",
        headlines: reviewRows,
      },
      null,
      2,
    )}\n`,
  );
if (failed.length) {
  console.error(`Headlines that are not Tier 1:\n${failed.join("\n")}`);
  process.exit(1);
}
console.log(
  `${checked} headlines checked${write ? `, ${written} Tier 1 headlines written` : ""}.`,
);
