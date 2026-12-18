// The reviewed tag corrections (data/result-tag-overrides.json) apply at
// load time on top of the raw tags (data/oict-result-tags-2027.json), which
// stay unchanged. This test checks the apply rule (one match, unchanged raw
// value, loud failure otherwise), checks every stored override against the
// current data and result text, and checks that the site loader uses it.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  applyTagOverrides,
  tagKeyText,
} from "../src/lib/result-tag-overrides.ts";

const read = (path) =>
  JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), "utf8"));
const snapshot = read("data/ppb-2027.json");
const tags = read("data/oict-result-tags-2027.json");
const { overrides } = read("data/result-tag-overrides.json");

/** Every budget result with its stable key. */
const results = snapshot.entities.flatMap((entity) =>
  [
    ...entity.overview.map((unit) => ({ unit, subprogramme: null })),
    ...entity.subprogrammes.flatMap((programme) =>
      programme.sections.map((unit) => ({
        unit,
        subprogramme: programme.number,
      })),
    ),
  ].flatMap(({ unit, subprogramme }) =>
    ["performance", "planned"].flatMap((partKind) =>
      unit[partKind].map((result) => ({
        entity: entity.id,
        result,
        key: {
          symbol: unit.symbol,
          section: unit.section,
          subprogramme,
          partKind,
          title: result.title,
        },
      })),
    ),
  ),
);

/** Every budget result with its raw tag row, or null when it has none. */
const tagByResult = new Map();
for (const tag of tags) {
  const [match, ...more] = results.filter(
    ({ entity, key }) =>
      entity === tag.entity &&
      key.symbol === tag.symbol &&
      key.partKind === tag.kind &&
      key.title === tag.title,
  );
  assert.ok(match && more.length === 0, `tag ${tag.id} resolves once`);
  assert.ok(!tagByResult.has(match), `tag ${tag.id} is the only row`);
  tagByResult.set(match, {
    beneficiaries: tag.beneficiaries,
    locations: tag.locations,
  });
}
const rows = results.map((match) => ({
  key: match.key,
  result: match.result,
  tag: tagByResult.get(match) ?? null,
}));

const key = (title, subprogramme = 1) => ({
  symbol: "A/81/6 (Sect. 99)",
  section: "99",
  subprogramme,
  partKind: "planned",
  title,
});
const sample = [
  {
    key: key("one"),
    tag: { beneficiaries: ["Youth"], locations: ["FR", "PY"] },
  },
  { key: key("two"), tag: { beneficiaries: [], locations: "global" } },
  { key: key("two"), tag: { beneficiaries: [], locations: "global" } },
];
const override = (over) => ({
  key: key("one"),
  field: "locations",
  raw: ["FR", "PY"],
  corrected: ["PY"],
  reason: "test",
  quote: "test",
  reviewedBy: "test",
  date: "2026-12-07",
  ...over,
});

test("an override replaces one tag value and leaves the input unchanged", () => {
  const out = applyTagOverrides(sample.slice(0, 2), [override()]);
  assert.deepEqual(out[0].locations, ["PY"]);
  assert.deepEqual(out[0].beneficiaries, ["Youth"]);
  assert.equal(out[1].locations, "global");
  assert.deepEqual(sample[0].tag.locations, ["FR", "PY"]);
  const removed = applyTagOverrides(sample.slice(0, 1), [
    override({ field: "beneficiaries", raw: ["Youth"], corrected: null }),
  ]);
  assert.deepEqual(removed[0].beneficiaries, []);
});

test("an override with raw null adds a tag to a result without a tag row", () => {
  const untagged = [...sample.slice(0, 2), { key: key("three"), tag: null }];
  const add = override({ key: key("three"), raw: null, corrected: ["SD"] });
  const out = applyTagOverrides(untagged, [add]);
  assert.deepEqual(out[2], { beneficiaries: [], locations: ["SD"] });
  assert.equal(applyTagOverrides(untagged, [])[2], null);
  assert.throws(
    () => applyTagOverrides(untagged, [override({ key: key("three") })]),
    /has no tag row/,
  );
  assert.throws(
    () => applyTagOverrides(untagged, [override({ raw: null })]),
    /raw tag changed/,
  );
  assert.throws(
    () => applyTagOverrides(untagged, [{ ...add, corrected: null }]),
    /equals the raw value|needs a value/,
  );
});

test("an override fails loudly unless it matches exactly one unchanged tag", () => {
  assert.throws(
    () => applyTagOverrides(sample, [override({ key: key("none") })]),
    /matches 0 results/,
  );
  assert.throws(
    () =>
      applyTagOverrides(sample, [
        override({ key: key("two"), raw: "global", corrected: ["PY"] }),
      ]),
    /matches 2 results/,
  );
  assert.throws(
    () => applyTagOverrides(sample, [override({ key: key("one", 2) })]),
    /matches 0 results/,
  );
  assert.throws(
    () => applyTagOverrides(sample, [override({ raw: ["PY"] })]),
    /raw tag changed/,
  );
  assert.throws(
    () => applyTagOverrides(sample, [override(), override()]),
    /more than one override/,
  );
  assert.throws(
    () => applyTagOverrides(sample, [override({ corrected: ["py"] })]),
    /two-letter codes/,
  );
  assert.throws(
    () => applyTagOverrides(sample, [override({ corrected: ["FR", "PY"] })]),
    /equals the raw value/,
  );
});

test("every stored override applies to the current tags and quotes its result", () => {
  const out = applyTagOverrides(rows, overrides);
  const byKey = new Map(rows.map((row, i) => [tagKeyText(row.key), i]));
  for (const item of overrides) {
    const label = tagKeyText(item.key);
    for (const field of ["reason", "quote", "reviewedBy", "date"])
      assert.ok(item[field]?.trim(), `${label} has a ${field}`);
    assert.match(item.date, /^\d{4}-\d{2}-\d{2}$/);
    const i = byKey.get(label);
    assert.notEqual(i, undefined, label);
    assert.deepEqual(out[i]?.[item.field], item.corrected ?? []);
    // The quote is the result's own text (title, narrative or a measure).
    const { result } = rows[i];
    const text = [
      result.title,
      result.narrative,
      ...(result.measures ?? []).map(({ value }) => value),
    ]
      .filter(Boolean)
      .join("\n");
    // A quote may join passages with " … "; each passage must be there.
    for (const passage of item.quote.replace(/ …$/, "").split(" … "))
      assert.ok(
        text.includes(passage),
        `${label}: quote not in the result text: ${passage}`,
      );
  }
  // Beneficiary corrections use only the groups of the raw tags.
  const groups = new Set(tags.flatMap(({ beneficiaries }) => beneficiaries));
  for (const item of overrides.filter(({ field }) => field === "beneficiaries"))
    for (const group of item.corrected ?? [])
      assert.ok(groups.has(group), `${tagKeyText(item.key)}: ${group}`);
  // Every result has a beneficiary group, except the two of the Geneva
  // International Discussions, whose text names none (r13 review).
  const untagged = rows.filter((row, i) => !out[i]?.beneficiaries.length);
  assert.deepEqual(
    untagged.map(({ key }) => key.symbol),
    ["A/81/6 (Sect. 3)/Add.2", "A/81/6 (Sect. 3)/Add.2"],
  );
  // The example from the review: one policy in Paraguay, not 62 places.
  const paraguay = overrides.find(
    ({ key }) =>
      key.title ===
      "expanding social protection systems to include informal and independent workers",
  );
  assert.deepEqual(paraguay.corrected, ["PY"]);
  assert.ok(paraguay.raw.includes("FR") && paraguay.raw.includes("JP"));
});

test("the site loads the tags through the overrides and does not credit OICT", () => {
  const loader = readFileSync(
    new URL("../src/lib/tagged-budget-results.ts", import.meta.url),
    "utf8",
  );
  assert.match(loader, /result-tag-overrides\.json/);
  assert.match(loader, /applyTagOverrides\(/);
  for (const file of [
    "src/components/variants/shared/card/describe.ts",
    "src/components/variants/shared/card/ResultDetailPanel.tsx",
  ]) {
    const source = readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
    assert.doesNotMatch(source, /OICT classification/, file);
  }
});
