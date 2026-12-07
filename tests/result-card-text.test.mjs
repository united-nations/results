import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { moduleAt } from "./moduleAt.mjs";

// The shared loader resolves the "@/lib/…" imports of text.ts.
const {
  highlightParts,
  relatedResults,
  sourceBlocks,
  sourceBlocksText,
  sourceGroups,
  sourcePage,
  withoutObjectiveOpening,
} = await moduleAt("src/components/variants/shared/card/text.ts");

const marked = (parts) =>
  parts.map((part) => (part.match ? `[${part.text}]` : part.text)).join("");

test("highlightParts marks every search word, ignoring case", () => {
  assert.equal(
    marked(highlightParts("Water and sanitation for Water users", "water")),
    "[Water] and sanitation for [Water] users",
  );
  assert.equal(
    marked(highlightParts("Climate finance in Africa", "africa CLIMATE")),
    "[Climate] finance in [Africa]",
  );
});

test("highlightParts ignores accents and keeps the source text", () => {
  assert.equal(
    marked(highlightParts("Projects in Côte d’Ivoire", "cote")),
    "Projects in [Côte] d’Ivoire",
  );
  assert.equal(
    marked(highlightParts("Projects in Cote d’Ivoire", "côte")),
    "Projects in [Cote] d’Ivoire",
  );
});

test("highlightParts matches inside words and joins overlaps", () => {
  assert.equal(
    marked(highlightParts("peacebuilding and peacekeeping", "peace")),
    "[peace]building and [peace]keeping",
  );
  assert.equal(
    marked(highlightParts("peacebuilding", "peace build")),
    "[peacebuild]ing",
  );
  assert.equal(
    marked(highlightParts("peacebuilding", "acebu peace")),
    "[peacebu]ilding",
  );
});

test("highlightParts without a query or a match is one plain part", () => {
  assert.deepEqual(highlightParts("Some text", ""), [
    { text: "Some text", match: false },
  ]);
  assert.deepEqual(highlightParts("Some text", "   "), [
    { text: "Some text", match: false },
  ]);
  assert.deepEqual(highlightParts("Some text", "water"), [
    { text: "Some text", match: false },
  ]);
});

const result = (id, entity, subprogramme) => ({
  id,
  reference: {
    entity,
    context: subprogramme ? { subprogramme: { id: subprogramme } } : {},
  },
});

test("relatedResults keeps the same subprogramme, without the result", () => {
  const self = result("a", "desa", "9-sp-1");
  const pool = [
    self,
    result("b", "desa", "9-sp-1"),
    result("c", "desa", "9-sp-2"),
    result("d", "unep", "9-sp-1"),
    result("e", "desa", "9-sp-1"),
    result("b", "desa", "9-sp-1"),
  ];
  assert.deepEqual(
    relatedResults(self, pool).map((entry) => entry.id),
    ["b", "e"],
  );
});

test("relatedResults of an office without subprogrammes", () => {
  const self = result("a", "oios");
  const pool = [self, result("b", "oios"), result("c", "oios", "1")];
  assert.deepEqual(
    relatedResults(self, pool).map((entry) => entry.id),
    ["b"],
  );
  assert.deepEqual(relatedResults(self, [self]), []);
});

const marks = (blocks) =>
  blocks.map((block) =>
    block.kind === "list"
      ? block.items.map(function item(entry) {
          return [entry.marker, entry.children.map(item)];
        })
      : block.number,
  );

/* A source text as the panels show it: each line without its leading
 * paragraph number ("9.22 ", "136. ", "31.III.2 ", "A.4 "). */
const withoutNumbers = (text) =>
  text
    .split(/\r?\n/)
    .map((line) =>
      line
        .trim()
        .replace(
          /^(?:\d{1,3}[A-Z]?(?:\.(?:[IVXLCDM]+|\d+))*\.\d+\.?|[A-Z]\.\d+\.?|\d{1,3}\.)\s+/u,
          "",
        ),
    )
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();

test("sourceBlocks keeps numbers apart, markers and every word", () => {
  const source = [
    "9.22 To contribute, the subprogramme will:\n(a) Provide advice by: (i) facilitating dialogue; (ii) monitoring work; and (iii) identifying issues;\n(b) Support the forum;\n9.23 The subprogramme also works with others.",
  ];
  const blocks = sourceBlocks(source);
  assert.deepEqual(marks(blocks), [
    "9.22",
    [
      [
        "(a)",
        [
          ["(i)", []],
          ["(ii)", []],
          ["(iii)", []],
        ],
      ],
      ["(b)", []],
    ],
    "9.23",
  ]);
  assert.equal(blocks[0].text, "To contribute, the subprogramme will:");
  assert.equal(blocks[1].items[0].text, "Provide advice by:");
  assert.equal(blocks[1].items[0].children[1].text, "monitoring work; and");
  assert.equal(sourceBlocksText(blocks), withoutNumbers(source[0]));
  assert.ok(!sourceBlocksText(blocks).includes("9.2"));
});

test("sourceBlocks nests roman lines and splits inline lettered lists", () => {
  const lines = sourceBlocks([
    "1.2 It will:\n(a) Do this:\n(i) one;\n(ii) two;\n(b) Do that;",
    "1.3 Three areas: (a) water; (b) energy; and (c) food.",
  ]);
  assert.deepEqual(marks(lines), [
    "1.2",
    [
      [
        "(a)",
        [
          ["(i)", []],
          ["(ii)", []],
        ],
      ],
      ["(b)", []],
    ],
    "1.3",
    [
      ["(a)", []],
      ["(b)", []],
      ["(c)", []],
    ],
  ]);
  assert.equal(lines[2].text, "Three areas:");
  assert.equal(lines[3].items[2].text, "food.");
});

test("sourceBlocks keeps a line without a number as it is", () => {
  assert.deepEqual(
    sourceBlocks(["Lessons learned", "", "Some text (a) here."]),
    [
      { kind: "paragraph", number: null, text: "Lessons learned" },
      { kind: "paragraph", number: null, text: "Some text (a) here." },
    ],
  );
  assert.deepEqual(sourceBlocks([]), []);
});

test("sourceBlocks gives back every objective and strategy of the budget", () => {
  const budget = JSON.parse(
    readFileSync(new URL("../data/ppb-2027.json", import.meta.url), "utf8"),
  );
  let texts = 0;
  for (const entity of budget.entities)
    for (const content of [
      ...entity.overview,
      ...entity.subprogrammes.flatMap((programme) => programme.sections),
    ])
      for (const key of ["objectives", "strategy"]) {
        if (!content[key].length) continue;
        texts += 1;
        assert.equal(
          sourceBlocksText(sourceBlocks(content[key])),
          withoutNumbers(content[key].join("\n")),
          `${entity.id} ${content.source} ${key}`,
        );
      }
  assert.ok(texts > 300, `only ${texts} texts checked`);
});

test("sourceGroups keeps each part of the document with its source", () => {
  const origin = (text, page) => [{ position: page * 10, page, text }];
  const part = (component, strategy, page) => ({
    name: component ?? "",
    symbol: "A/81/6 (Sect. 1)",
    component,
    source: `https://example.org/doc.pdf#page=${page}`,
    objectives: [],
    strategy,
    origin: {
      objectives: [],
      strategy: strategy.map((text) => origin(text, page)),
    },
  });
  assert.deepEqual(
    sourceGroups(
      [part("Finance", ["1.1 A."], 3), part("Budget", ["1.2 B.", "1.1 A."], 5)],
      "strategy",
    ),
    [
      {
        title: "Finance",
        paragraphs: ["1.1 A."],
        source: "https://example.org/doc.pdf#page=3",
        symbol: "A/81/6 (Sect. 1)",
        origin: origin("1.1 A.", 3),
      },
      {
        title: "Budget",
        paragraphs: ["1.2 B."],
        source: "https://example.org/doc.pdf#page=5",
        symbol: "A/81/6 (Sect. 1)",
        origin: origin("1.2 B.", 5),
      },
    ],
  );
  assert.deepEqual(
    sourceGroups(
      [part("Finance", ["1.1 A."], 3), part(undefined, [], 4)],
      "strategy",
    ).map((group) => group.title),
    [null],
  );
  assert.deepEqual(sourceGroups([part(undefined, [], 4)], "objectives"), []);
  assert.equal(sourcePage("https://example.org/doc.pdf#page=14"), 14);
  assert.equal(sourcePage("https://example.org/doc.pdf"), null);
});

test("sourceGroups gives every objective and strategy paragraph of each unit", () => {
  const budget = JSON.parse(
    readFileSync(new URL("../data/ppb-2027.json", import.meta.url), "utf8"),
  );
  const units = budget.entities.flatMap((entity) => [
    entity.overview,
    ...entity.subprogrammes.map((programme) => programme.sections),
  ]);
  for (const contents of units)
    for (const key of ["objectives", "strategy"]) {
      const shown = sourceGroups(contents, key).flatMap(
        (group) => group.paragraphs,
      );
      const source = [
        ...new Set(contents.flatMap((content) => content[key])),
      ].filter((paragraph) => paragraph.trim());
      assert.deepEqual(
        shown,
        key === "objectives" ? source.map(withoutObjectiveOpening) : source,
      );
    }
});

test("withoutObjectiveOpening removes only the fixed opening", () => {
  assert.equal(
    withoutObjectiveOpening(
      "9.87 The objective, to which this subprogramme contributes, is to advance the work.",
    ),
    "9.87 To advance the work.",
  );
  assert.equal(
    withoutObjectiveOpening("The objective of this mission is to act."),
    "To act.",
  );
  const other = "20.101 This subprogramme contributes to the objective of X.";
  assert.equal(withoutObjectiveOpening(other), other);
});

test("every objective of the budget loses only its fixed opening", (t) => {
  const budget = JSON.parse(
    readFileSync(new URL("../data/ppb-2027.json", import.meta.url), "utf8"),
  );
  const unmatched = [];
  let matched = 0;
  for (const entity of budget.entities)
    for (const content of [
      ...entity.overview,
      ...entity.subprogrammes.flatMap((programme) => programme.sections),
    ])
      for (const source of content.objectives) {
        const shown = withoutObjectiveOpening(source);
        if (shown === source) {
          unmatched.push(`${entity.id}: ${source.slice(0, 90)}`);
          continue;
        }
        matched += 1;
        const where = `${entity.id}: ${source.slice(0, 60)}`;
        // The paragraph number stays, then "To", then the rest verbatim.
        const number = source.match(/^\s*(?:[\dIVXA-Z.]*\d\.?\s+)?/)[0];
        assert.ok(shown.startsWith(`${number}To `), where);
        const rest = shown.slice(number.length + "To ".length);
        assert.ok(source.endsWith(` is to ${rest}`), where);
        // What went is the opening only: one clause up to "is to".
        const removed = source.slice(number.length, -rest.length);
        assert.match(
          removed,
          /^The (?:overarching )?objective\b[^.;]* is to $/,
          where,
        );
        assert.ok(removed.split(" ").length <= 16, where);
      }
  t.diagnostic(`objectives: ${matched} matched, ${unmatched.length} unchanged`);
  for (const line of unmatched) t.diagnostic(`unchanged: ${line}`);
  assert.equal(matched + unmatched.length, 246);
  assert.equal(matched, 244);
  assert.deepEqual(
    unmatched.map((line) => line.split(":")[0]),
    [
      "ece",
      "senior-representative-for-the-implementation-of-security-council-resolution-2792-2025",
    ],
  );
});

const budgetData = JSON.parse(
  readFileSync(new URL("../data/ppb-2027.json", import.meta.url), "utf8"),
);

test("sourceBlocks keeps DPPA (x) and (xi) under (c), as roman items", () => {
  const programme = budgetData.entities
    .find((entity) => entity.id === "dppa")
    .subprogrammes.find((entry) => entry.id === "3-sp-1");
  const strategy = programme.sections.flatMap((section) => section.strategy);
  const list = sourceBlocks(strategy).find((block) => block.kind === "list");
  assert.deepEqual(list.items.map((item) => item.marker).slice(0, 3), [
    "(a)",
    "(b)",
    "(c)",
  ]);
  const c = list.items[2];
  assert.deepEqual(
    c.children.map((child) => child.marker),
    [
      "(i)",
      "(ii)",
      "(iii)",
      "(iv)",
      "(v)",
      "(vi)",
      "(vii)",
      "(viii)",
      "(ix)",
      "(x)",
      "(xi)",
    ],
  );
  assert.ok(!list.items.some((item) => /^\([vx]\)$/.test(item.marker)));
});

test("sourceBlocks: roman or letter by context", () => {
  const letters = sourceBlocks([
    "1.1 It will:\n(a) A;\n(b) B;\n(c) C;\n(d) D;\n(e) E;\n(f) F;\n(g) G;\n(h) Do this:\n(i) the ninth item;\n(j) J.",
  ]);
  assert.deepEqual(
    marks(letters)[1].map(([marker]) => marker),
    ["(a)", "(b)", "(c)", "(d)", "(e)", "(f)", "(g)", "(h)", "(i)", "(j)"],
  );
  const roman = sourceBlocks([
    "1.2 It will:\n(a) Work:\n(i) one;\n(ii) two;\n(iii) three;\n(iv) four;\n(v) five;\n(b) B.",
  ]);
  assert.deepEqual(marks(roman)[1], [
    [
      "(a)",
      [
        ["(i)", []],
        ["(ii)", []],
        ["(iii)", []],
        ["(iv)", []],
        ["(v)", []],
      ],
    ],
    ["(b)", []],
  ]);
});

test("sourceBlocks: an inline (i)..(v) list stays under its lettered item", () => {
  const blocks = sourceBlocks([
    "2.1 It will: (a) Support work by: (i) one; (ii) two; (iii) three; (iv) four; and (v) five; (b) Other work; and (c) Last work.",
  ]);
  assert.deepEqual(marks(blocks), [
    "2.1",
    [
      [
        "(a)",
        [
          ["(i)", []],
          ["(ii)", []],
          ["(iii)", []],
          ["(iv)", []],
          ["(v)", []],
        ],
      ],
      ["(b)", []],
      ["(c)", []],
    ],
  ]);
  assert.equal(blocks[1].items[0].children[4].text, "five;");
});

test("sourceBlocks: a new sentence after an inline list does not join its last item", () => {
  const source =
    "3.1 Three areas: (a) water; (b) energy; and (c) food. Then the work goes on.";
  const blocks = sourceBlocks([source]);
  assert.equal(blocks[1].items[2].text, "food.");
  assert.deepEqual(blocks[2], {
    kind: "paragraph",
    number: null,
    text: "Then the work goes on.",
  });
  assert.equal(sourceBlocksText(blocks), withoutNumbers(source));
  const item = sourceBlocks([
    "3.2 It will:\n(a) Act by: (i) one; and (ii) two. This helps.",
  ])[1].items[0];
  assert.equal(item.children[1].text, "two.");
  assert.equal(item.tail, "This helps.");
});
