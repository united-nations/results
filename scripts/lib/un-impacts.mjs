// Builds data/un-impacts-2024.json from the text of impacts.csv
// (scripts/prepare-un-impacts.mjs; tests/system-results-data.test.mjs).
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { parseCsv } from "./csv.mjs";
import { featured, leadRule, nameMap } from "./un-impacts-map.mjs";

export const impactsFile = "data/input/impacts.csv";
export const expectedRecords = 126;

/** `cards`: the card codes of data/system-entities.json. Throws on an
 * unknown name, a duplicate id, a changed record count or columns. */
export function buildUnImpacts({ text, revision, cards }) {
  assert.match(revision, /^[0-9a-f]{40}$/, "revision must be a full commit");
  const known = new Set(cards);
  const rows = parseCsv(text);
  assert.deepEqual(
    Object.keys(rows[0] ?? {}),
    ["id", "entity", "highlight", "impact"],
    "Unexpected columns in impacts.csv",
  );
  assert.equal(rows.length, expectedRecords, "Record count changed");

  const seen = new Set();
  const records = rows.map((row) => {
    const id = Number(row.id);
    assert.ok(Number.isInteger(id) && id > 0, `Bad id: ${row.id}`);
    assert.ok(!seen.has(id), `Duplicate id: ${id}`);
    seen.add(id);
    const target = nameMap[row.entity];
    if (!target) throw new Error(`Unmapped entity name: ${row.entity}`);
    if (target.code !== null && !known.has(target.code))
      throw new Error(`Mapped to an unknown card: ${target.code}`);
    const display = row.impact.trim();
    const highlight = row.highlight.trim();
    assert.ok(display, `Empty sentence: ${id}`);
    assert.ok(
      display.startsWith(highlight),
      `Sentence ${id} does not start with its highlight`,
    );
    return {
      id,
      entity: row.entity,
      code: target.code,
      ...(target.department ? { department: target.department } : {}),
      report: target.report,
      highlight,
      text: display,
      searchText: display
        .replace(/[‐‑]/g, "-")
        .replace(/\s+/g, " ")
        .toLowerCase(),
    };
  });
  records.sort((a, b) => a.id - b.id);
  const unused = Object.keys(nameMap).filter(
    (name) => !records.some((record) => record.entity === name),
  );
  assert.deepEqual(unused, [], `Map names without records: ${unused}`);

  const chosen = new Map(
    featured.map(([id, code]) => {
      const record = records.find((item) => item.id === id);
      if (!record) throw new Error(`Featured id ${id} not in the source`);
      assert.equal(record.code, code, `Featured id ${id} is not ${code}`);
      return [code, record];
    }),
  );
  assert.equal(chosen.size, featured.length, "Two featured ids for a card");
  /* One lead sentence per card (and per body without a card). */
  const groups = new Map();
  for (const record of records) {
    const key = record.code ?? `body:${record.report}`;
    groups.set(key, [...(groups.get(key) ?? []), record]);
  }
  const leads = [...groups]
    .map(([key, group]) => chosen.get(key) ?? leadRule(group))
    .map((record) => record.id)
    .sort((a, b) => a - b);

  return {
    title: "UN Impacts",
    site: "https://impacts.unfck.org",
    compiledBy: "Lennart Klein",
    attribution: "Compiled by Lennart Klein, impacts.unfck.org",
    method:
      "Sentences selected and written by hand from the organizations' 2024 annual reports. No page reference per sentence.",
    licence:
      "Not stated in the source repository; to be confirmed with the author.",
    reportYear: 2024,
    source: {
      repository: "kleinlennart/un-impacts",
      file: impactsFile,
      revision,
      url: `https://github.com/kleinlennart/un-impacts/blob/${revision}/${impactsFile}`,
      sha256: createHash("sha256").update(text).digest("hex"),
    },
    leads,
    records,
  };
}
