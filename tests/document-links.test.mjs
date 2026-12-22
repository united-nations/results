import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { moduleAt } from "./moduleAt.mjs";

const { documentLink, documentParts } = await moduleAt(
  "src/lib/document-links.ts",
);
const { mandateListHref } = await moduleAt("src/lib/secretariat-mandates.ts");
const { sourceBlocks } = await moduleAt(
  "src/components/variants/shared/card/text.ts",
);
const json = (path) => JSON.parse(readFileSync(path, "utf8"));

const symbols = (text) =>
  documentParts(text).flatMap((part) => (part.symbol ? [part.symbol] : []));

test("each form of a resolution number gives the symbol of its organ", () => {
  for (const [text, expected] of [
    ["In its resolution 70/1, the General Assembly", ["A/RES/70/1"]],
    [
      "Security Council resolutions 1820 (2008) and 1888 (2009)",
      ["S/RES/1820(2008)", "S/RES/1888(2009)"],
    ],
    [
      "General Assembly resolutions 319 A (IV) and 428 (V)",
      ["A/RES/319(IV)", "A/RES/428(V)"],
    ],
    ["Economic and Social Council resolution 671 (XXV) A", ["E/RES/671(XXV)"]],
    [
      "Assembly resolution 79/1; the Council, in its resolution 1819 (LV) of 9 August 1973, the Economic and Social Council",
      ["A/RES/79/1", "E/RES/1819(LV)"],
    ],
    ["Economic and Social Council resolution 2015/30", ["E/RES/2015/30"]],
    [
      "In its resolution 60/2, the Human Rights Council established",
      ["A/HRC/RES/60/2"],
    ],
    ["resolution ES-10/17 of the Assembly", ["A/RES/ES-10/17"]],
    ["General Assembly resolution 72/266 B", ["A/RES/72/266B"]],
    [
      "established the Human Rights Council; resolution 60/251 of the Assembly",
      ["A/RES/60/251"],
    ],
    // Two parts of one document.
    ["Assembly resolution 79/258 A", ["A/RES/79/258"]],
  ])
    assert.deepEqual(symbols(text), expected, text);
});

test("no link for decisions, other organs and dates", () => {
  for (const text of [
    "in line with General Assembly decision 78/546",
    "endorsed by the Commission in its resolution 73/9",
    "pursuant to ECLAC resolution 553 (XXVI)",
    "General Assembly resolutions and the biennium 2024/25",
    "Security Council resolutions. In paragraph 5 (2010) of the report",
    "UNEA resolution 5/14",
    "in 7 (2024) places",
    "the joint programme of GATT/WTO and HIV/AIDS",
  ])
    assert.deepEqual(symbols(text), [], text);
});

test("every resolution linked in the budget texts is cited there or reviewed", () => {
  const budget = json("data/ppb-2027.json");
  const texts = [
    ...Object.values(budget.mandatesAndBackground).flat(),
    ...Object.values(budget.sectionTexts).flatMap((entry) => entry.strategy),
  ].map((entry) => entry.text);
  for (const entity of budget.entities)
    for (const content of [
      ...entity.overview,
      ...entity.subprogrammes.flatMap((programme) => programme.sections),
    ])
      texts.push(...content.objectives, ...content.strategy);

  // The mandates that the budget itself lists, by document symbol.
  const listed = new Set(
    json("data/programme-backbone-mandates-ppb2027.json").citations.map(
      ([symbol]) => symbol,
    ),
  );
  // Named in a text only: each has a PDF on documents.un.org (22 Dec 2026).
  const reviewed = new Set([
    "A/RES/77/301",
    "S/RES/9(1946)",
    "S/RES/2617(2021)",
    "A/RES/75/253C",
    "E/RES/2023/11",
    "A/RES/78/31",
    "E/RES/2024/3",
    "A/RES/65/69",
    "S/RES/2325(2016)",
    "S/RES/2572(2021)",
    "S/RES/2622(2022)",
    "S/RES/1526(2004)",
    "S/RES/2292(2016)",
    "A/HRC/RES/49/9",
    "S/RES/2679(2023)",
    "A/RES/78/152",
    "A/RES/78/153",
    "A/RES/2(I)",
    "S/RES/2510(2020)",
    "A/RES/2514(XXIV)",
    "E/RES/1434(XLVII)",
  ]);
  const seen = new Set();
  const visit = (text) => {
    const parts = documentParts(text);
    assert.equal(parts.map((part) => part.text).join(""), text);
    for (const { symbol } of parts)
      if (symbol && /\/RES\//.test(symbol)) seen.add(symbol);
  };
  const item = (entry) => {
    visit(entry.text);
    entry.children.forEach(item);
    if (entry.tail) visit(entry.tail);
  };
  for (const text of texts)
    for (const block of sourceBlocks([text]))
      if (block.kind === "list") block.items.forEach(item);
      else visit(block.text);

  assert.ok(seen.size > 300, String(seen.size));
  assert.deepEqual(
    [...seen].filter((symbol) => !listed.has(symbol) && !reviewed.has(symbol)),
    [],
  );
});

test("document symbols in the text are found whole", () => {
  for (const [text, expected] of [
    ["the terms of reference (A/78/627, annex I)", ["A/78/627"]],
    ["in A/80/4. Pursuant to", ["A/80/4"]],
    [
      "ST/SGB/2007/11 and ST/SGB/2007/11/Amend.1.",
      ["ST/SGB/2007/11", "ST/SGB/2007/11/Amend.1"],
    ],
    ["(see A/AC.96/76/5)", ["A/AC.96/76/5"]],
    // One document of two bodies, also as misprinted in the budget.
    ["(A/79/878-S/2025/247; A/74/73-/E/2019/14)", ["A/79/878", "A/74/73"]],
    ["A/81/6 (Sect. 3)/Add.2", ["A/81/6 (Sect. 3)/Add.2"]],
  ])
    assert.deepEqual(symbols(text), expected, text);
});

test("a resolution opens over the mandate list; other documents as PDF", () => {
  const list = "https://mandates.un.org/secretariat?section=1&entity=ODET";
  assert.equal(
    documentLink("A/RES/70/1", list).href,
    `${list}#mandate=A%2FRES%2F70%2F1`,
  );
  for (const symbol of ["A/80/400", "S/RES/2292(2016)"]) {
    const url = new URL(documentLink(symbol, list).href);
    assert.equal(url.host, "documents.un.org");
    assert.equal(url.searchParams.get("s"), symbol);
  }
});

test("the mandate list is the closest one that is not empty", () => {
  const scope = (href, count) => [{ href, count, label: "", rowId: "" }];
  const data = {
    budgetVersion: "ppb2027",
    sections: { 1: scope("section", 9) },
    entities: { "1:a": scope("entity", 3), "1:b": scope("empty", 0) },
    subprogrammes: { "a:1": scope("programme", 2), "a:2": scope("empty", 0) },
  };
  const href = (place) => mandateListHref(data, { section: "1", ...place });
  assert.equal(href({ entity: "a", subprogramme: "1" }), "programme");
  assert.equal(href({ entity: "a", subprogramme: "2" }), "entity");
  assert.equal(href({ entity: "b" }), "section");
  assert.match(mandateListHref(data, { section: "2" }), /ppb_version=ppb2027/);
});
