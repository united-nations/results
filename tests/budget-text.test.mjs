import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import {
  formatBudgetHeading,
  formatBudgetText,
} from "../src/lib/budget-text.ts";

test("budget headings capitalize the opening word and retain source casing elsewhere", () => {
  assert.equal(
    formatBudgetHeading("strengthened support for the UN and Member States"),
    "Strengthened support for the UN and Member States",
  );
  assert.equal(
    formatBudgetHeading("“évaluation des progrès”"),
    "“Évaluation des progrès”",
  );
  assert.equal(
    formatBudgetHeading("e-deleGATE is available"),
    "e-deleGATE is available",
  );
  assert.equal(formatBudgetHeading("SDG reporting"), "SDG reporting");
  assert.equal(formatBudgetHeading("2027 targets"), "2027 targets");
});

test("budget paragraph prefixes become prose and lettered strategies keep nested bullets", () => {
  const result = formatBudgetText([
    "31.III.3 The Office will:\n(a) Provide support;\n(b) Work with partners:\n(i) Share evidence;\n(ii) Publish guidance.\n31.III.4 Work continues.",
    "137. The amount was 2.5 million.\n2.5 million people were reached.",
  ]);
  assert.deepEqual(result, [
    { kind: "paragraph", text: "The Office will:" },
    {
      kind: "list",
      items: [
        { text: "Provide support;", children: [] },
        {
          text: "Work with partners:",
          children: ["Share evidence;", "Publish guidance."],
        },
      ],
    },
    { kind: "paragraph", text: "Work continues." },
    { kind: "paragraph", text: "The amount was 2.5 million." },
    { kind: "paragraph", text: "2.5 million people were reached." },
  ]);
});

test("inline source outlines become bullets without stripping legal citations", () => {
  const [intro, list, prose] = formatBudgetText([
    "5.I.22 These included: (a) policy guidance; (b) training.\nUnder article 5 (a) of the agreement, guidance continues.",
  ]);
  assert.deepEqual(intro, { kind: "paragraph", text: "These included:" });
  assert.deepEqual(list, {
    kind: "list",
    items: [
      { text: "policy guidance;", children: [] },
      { text: "training.", children: [] },
    ],
  });
  assert.equal(
    prose.text,
    "Under article 5 (a) of the agreement, guidance continues.",
  );
});

test("formatBudgetText keeps a single (x) after (ix) in the roman list, and (i) after (h) a letter", () => {
  const roman = [
    "1.1 It will:\n(a) A;\n(b) B;\n(c) Respond by:",
    ...["i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x", "xi"].map(
      (numeral) => `(${numeral}) item ${numeral};`,
    ),
  ].join("\n");
  const [, list] = formatBudgetText([roman]);
  assert.deepEqual(
    list.items.map((item) => item.children.length),
    [0, 0, 11],
  );
  const letters = formatBudgetText([
    "1.2 It will:\n(a) A;\n(b) B;\n(c) C;\n(d) D;\n(e) E;\n(f) F;\n(g) G;\n(h) H:\n(i) I.",
  ]);
  assert.equal(letters[1].items.length, 9);
});

test("no result narrative of the budget shows a paragraph number", () => {
  const budget = JSON.parse(
    readFileSync(new URL("../data/ppb-2027.json", import.meta.url), "utf8"),
  );
  const narratives = [];
  const walk = (value) => {
    if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === "object")
      for (const [key, inner] of Object.entries(value))
        if (key === "narrative" && typeof inner === "string")
          narratives.push(inner);
        else walk(inner);
  };
  walk(budget);
  assert.ok(narratives.length > 900, `only ${narratives.length} narratives`);
  // Also the annex form "A.2" (N1).
  const numbered =
    /^(?:\d{1,3}[A-Z]?(?:\.(?:[IVXLCDM]+|\d+))*\.\d*\.?|[A-Z]\.\d+\.?)\s/u;
  for (const narrative of narratives) {
    const texts = formatBudgetText([narrative]).flatMap((block) =>
      block.kind === "list"
        ? block.items.flatMap((item) => [item.text, ...item.children])
        : [block.text],
    );
    for (const text of texts)
      assert.doesNotMatch(text, numbered, narrative.slice(0, 60));
  }
});
