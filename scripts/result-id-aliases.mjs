// Old result links (?result=<id>) keep working after an import (F7).
//
// Until December 2026 a result id was the sha256 of the whole result
// record with its office and programme ([entity, subprogramme id, section
// name, section source, kind, record]), so every import that added a
// field to a record, or moved a result to another office, gave it a new
// id. The id is now the sha256 of what names the result in the budget
// (src/lib/budget-result-index.ts `budgetResultId`).
//
// This script reads an earlier snapshot of data/ppb-2027.json, computes
// the ids its site gave (the old formula), finds each result in the
// current snapshot by record kind, fascicle, printed label and title, and
// writes data/result-id-aliases-2027.json: { "<old id>": "<current id>" }.
// Entries already in the file are kept. A result of the old snapshot that
// is not exactly once in the current one stops the script.
//
// Usage: node scripts/result-id-aliases.mjs <earlier ppb-2027.json>
//   e.g. git show 9cace86:data/ppb-2027.json > /tmp/ppb-old.json
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const [oldFile] = process.argv.slice(2);
if (!oldFile)
  throw new Error(
    "Usage: node scripts/result-id-aliases.mjs <earlier ppb-2027.json>",
  );
const sha = (value) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");
const currentFile = new URL("../data/ppb-2027.json", import.meta.url);
const aliasFile = new URL(
  "../data/result-id-aliases-2027.json",
  import.meta.url,
);

/** Every result record with the office and programme it stands under. */
function records(snapshot) {
  return snapshot.entities.flatMap((entity) =>
    [
      ...entity.overview.map((section) => ({
        section,
        subprogrammeId: undefined,
      })),
      ...entity.subprogrammes.flatMap((programme) =>
        programme.sections.map((section) => ({
          section,
          subprogrammeId: programme.id,
        })),
      ),
    ].flatMap(({ section, subprogrammeId }) =>
      ["performance", "planned"].flatMap((kind) =>
        section[kind].map((result) => ({
          entity: entity.id,
          subprogrammeId,
          section,
          kind,
          result,
        })),
      ),
    ),
  );
}
/** The id before December 2026 (whole record). */
const oldId = ({ entity, subprogrammeId, section, kind, result }) =>
  sha([entity, subprogrammeId, section.name, section.source, kind, result]);
/** The id now: src/lib/budget-result-index.ts budgetResultId. */
const newId = ({ kind, result }) =>
  sha(["ppb-result", kind, result.symbol, result.label, result.title]);
const nameKey = ({ kind, result }) =>
  JSON.stringify([kind, result.symbol, result.label, result.title]);

const old = records(JSON.parse(readFileSync(oldFile, "utf8")));
const current = Map.groupBy(
  records(JSON.parse(readFileSync(currentFile, "utf8"))),
  nameKey,
);
const aliases = existsSync(aliasFile)
  ? JSON.parse(readFileSync(aliasFile, "utf8"))
  : {};
let added = 0;
for (const record of old) {
  const found = current.get(nameKey(record)) ?? [];
  assert.equal(
    found.length,
    1,
    `${found.length} current results for ${record.result.symbol} ${record.kind} "${record.result.title}"`,
  );
  const from = oldId(record);
  const to = newId(found[0]);
  if (from === to) continue;
  if (aliases[from] !== undefined)
    assert.equal(aliases[from], to, `Alias ${from} changes its target`);
  else added += 1;
  aliases[from] = to;
}
// Every target is a current result.
const ids = new Set([...current.values()].flat().map(newId));
for (const [from, to] of Object.entries(aliases))
  assert(ids.has(to), `Alias ${from} points to no current result`);
writeFileSync(
  aliasFile,
  JSON.stringify(Object.fromEntries(Object.entries(aliases).sort())) + "\n",
);
console.log(
  `Result id aliases: ${added} added, ${Object.keys(aliases).length} in data/result-id-aliases-2027.json.`,
);
