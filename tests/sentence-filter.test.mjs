import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import ts from "typescript";

const searchText = new URL("../src/lib/search-text.ts", import.meta.url).href;
const transpile = (source) =>
  `data:text/javascript;base64,${Buffer.from(ts.transpile(source, { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ESNext })).toString("base64")}`;
const counts = transpile(
  readFileSync(new URL("../src/lib/result-counts.ts", import.meta.url), "utf8"),
);
const explorer = transpile(
  readFileSync(
    new URL("../src/lib/result-explorer.ts", import.meta.url),
    "utf8",
  ).replace('"./search-text"', JSON.stringify(searchText)),
);
const {
  buildBudgetTree,
  buildSentenceIndex,
  budgetKeyLabel,
  emptySentence,
  evaluateSentence,
  isSentenceSet,
  memberStatesTag,
  officeDisplay,
  parseQuery,
  searchBudgetTree,
  searchResults,
  toggleValue,
} = await import(
  transpile(
    readFileSync(
      new URL(
        "../src/components/variants/shared/sentence/sentence-filter.ts",
        import.meta.url,
      ),
      "utf8",
    )
      .replaceAll('"@/lib/result-explorer"', JSON.stringify(explorer))
      .replaceAll('"@/lib/result-counts"', JSON.stringify(counts))
      .replaceAll('"@/lib/search-text"', JSON.stringify(searchText)),
  )
);
const { globalLocation, unclassified } = await import(explorer);

const rows = [
  {
    id: "a",
    kind: "performance",
    achievement: { year: 2025, source: "measure", format: "performance" },
    priority: "Peace",
    beneficiaries: ["Women and girls"],
    locations: ["KE"],
    budgetKeys: ["part:II", "section:3", "entity:dppa", "programme:dppa:2"],
    searchText: "electoral support in kenya",
  },
  {
    id: "b",
    kind: "planned",
    priority: "Peace",
    // The four regional tags are one group in the data (owner, 15 Dec
    // 2026; tagged-budget-results.ts).
    beneficiaries: ["Member States"],
    locations: "global",
    budgetKeys: ["part:II", "section:3", "entity:dppa"],
    searchText: "mediation",
  },
  {
    id: "c",
    // A planned record with a printed 2025 actual: "Achieved in 2025"
    // (D1), whatever its record kind.
    kind: "planned",
    achievement: { year: 2025, source: "figure", format: "proposed_plan" },
    priority: "Development",
    beneficiaries: [],
    locations: null,
    budgetKeys: ["part:IV", "section:9", "entity:desa"],
    searchText: "statistics",
  },
];
const regions = { KE: { region: "Africa", subregion: "Eastern Africa" } };
const index = buildSentenceIndex(rows, regions);
const run = (state, query = "") =>
  evaluateSentence(
    searchResults(
      rows,
      parseQuery(query, {
        entities: new Map([["dppa", { id: "dppa", code: "DPPA" }]]),
        sections: new Map([["3", "Political affairs"]]),
        parts: new Map(),
      }),
    ),
    { ...emptySentence, ...state },
    index,
  );
const ids = (state, query) => run(state, query).matches.map((row) => row.id);

test("choices combine with AND; values within a slot with OR", () => {
  assert.deepEqual(ids({}), ["a", "b", "c"]);
  assert.deepEqual(ids({ kind: "performance", topic: "Peace" }), ["a"]);
  // Offices: OR.
  assert.deepEqual(ids({ offices: ["entity:dppa", "entity:desa"] }), [
    "a",
    "b",
    "c",
  ]);
  // Budget structure: OR.
  assert.deepEqual(ids({ budget: ["section:3"] }), ["a", "b"]);
  assert.deepEqual(ids({ budget: ["programme:dppa:2", "section:9"] }), [
    "a",
    "c",
  ]);
  // Office and budget structure: AND.
  assert.deepEqual(
    ids({ offices: ["entity:dppa"], budget: ["section:9"] }),
    [],
  );
  assert.deepEqual(
    ids({ offices: ["entity:dppa", "entity:desa"], budget: ["section:9"] }),
    ["c"],
  );
  assert.deepEqual(ids({ topic: "Peace", budget: ["part:IV"] }), []);
});

test("places include regions, global coverage and untagged results", () => {
  assert.deepEqual(ids({ where: "region:Africa" }), ["a"]);
  assert.deepEqual(ids({ where: "subregion:Eastern Africa" }), ["a"]);
  assert.deepEqual(ids({ where: globalLocation }), ["b"]);
  assert.deepEqual(ids({ where: unclassified }), ["c"]);
});

test("the status choice reads the shared 2025 rule, not the record kind", () => {
  assert.deepEqual(ids({ kind: "performance" }), ["a", "c"]);
  assert.deepEqual(ids({ kind: "planned" }), ["b"]);
  const { counts } = run({});
  assert.equal(counts.kind.map.get("performance"), 2);
  assert.equal(counts.kind.map.get("planned"), 1);
});

test("beneficiaries: one Member States group and untagged results", () => {
  assert.deepEqual(ids({ who: memberStatesTag }), ["b"]);
  assert.deepEqual(ids({ who: unclassified }), ["c"]);
});

test("counts of a choice apply every other choice but not itself", () => {
  const { counts } = run({ topic: "Peace", kind: "planned" });
  // Kind counts ignore the kind choice but keep the topic.
  assert.equal(counts.kind.total, 2);
  assert.equal(counts.kind.map.get("performance"), 1);
  assert.equal(counts.kind.map.get("planned"), 1);
  // Topic counts ignore the topic but keep the kind.
  assert.equal(counts.topic.total, 1);
  assert.equal(counts.topic.map.get("Development"), undefined);
  assert.equal(counts.who.map.get(memberStatesTag), 1);
  assert.equal(counts.offices.map.get("section:3"), 1);
  assert.equal(counts.where.map.get(globalLocation), 1);
});

test("office and budget counts leave out their own slot only", () => {
  const { counts } = run({ offices: ["entity:desa"], budget: ["section:3"] });
  // Office counts keep the section: DESA is not in Section 3.
  assert.equal(counts.offices.total, 2);
  assert.equal(counts.offices.map.get("entity:dppa"), 2);
  assert.equal(counts.offices.map.get("entity:desa"), undefined);
  // Budget counts keep the office: Section 3 has no DESA result.
  assert.equal(counts.budget.total, 1);
  assert.equal(counts.budget.map.get("section:9"), 1);
  assert.equal(counts.budget.map.get("section:3"), undefined);
  // The area counts apply both slots.
  assert.equal(counts.topic.total, 0);
});

test("free text: words must all match; acronyms and sections become structure", () => {
  assert.deepEqual(ids({}, "electoral kenya"), ["a"]);
  assert.deepEqual(ids({}, "dppa"), ["a", "b"]);
  assert.deepEqual(ids({}, "section 3 mediation"), ["b"]);
  assert.deepEqual(ids({}, "nothing"), []);
});

test("free text: acronyms are offices, sections and parts are budget", () => {
  const lookup = {
    entities: new Map([
      ["dppa", { id: "dppa", code: "DPPA" }],
      ["desa", { id: "desa", code: "DESA" }],
    ]),
    sections: new Map([
      ["3", "Political affairs"],
      ["9", "Economic and social affairs"],
    ]),
    parts: new Map([["ii", "Political affairs"]]),
  };
  const parsed = parseQuery("DPPA section 3 part II elections", lookup);
  assert.deepEqual([...parsed.offices], ["entity:dppa"]);
  assert.deepEqual([...parsed.budget].sort(), ["part:ii", "section:3"]);
  assert.equal(parsed.text, "elections");
  const found = (query) =>
    searchResults(rows, parseQuery(query, lookup)).map((row) => row.id);
  // Two offices: OR; an office and a section: AND.
  assert.deepEqual(found("dppa desa"), ["a", "b", "c"]);
  assert.deepEqual(found("desa section 3"), []);
  assert.deepEqual(found("desa section 9"), ["c"]);
});

test("isSentenceSet and toggleValue", () => {
  assert.equal(isSentenceSet(emptySentence), false);
  assert.equal(isSentenceSet({ ...emptySentence, query: "  " }), false);
  assert.equal(isSentenceSet({ ...emptySentence, offices: ["x"] }), true);
  assert.equal(isSentenceSet({ ...emptySentence, budget: ["x"] }), true);
  assert.deepEqual(toggleValue(["a"], "b"), ["a", "b"]);
  assert.deepEqual(toggleValue(["a", "b"], "a"), ["b"]);
  assert.deepEqual(toggleValue(["a"], null), []);
});

const options = [
  { value: "part:II", label: "Part II · Political affairs" },
  {
    value: "section:3",
    label: "Section 3 · Political affairs",
    parent: "part:II",
  },
  {
    value: "entity:dppa",
    label: "DPPA · Department of Political and Peacebuilding Affairs",
    parent: "section:3",
  },
  {
    value: "programme:dppa:2",
    label: "DPPA / Subprogramme 2 · Electoral assistance",
    treeLabel: "Subprogramme 2 · Electoral assistance",
    parent: "entity:dppa",
  },
  {
    value: "component:dppa:2:x",
    label: "DPPA / x",
    parent: "programme:dppa:2",
  },
  {
    value: "part:IV",
    label: "Part IV · International cooperation for development",
  },
];
const tree = buildBudgetTree(
  options,
  new Map([
    [
      "dppa",
      {
        code: "DPPA",
        short: "Department of Political and Peacebuilding Affairs",
        name: "Department of Political and Peacebuilding Affairs",
      },
    ],
  ]),
);

test("budget tree: part → section → entity → subprogramme, no components", () => {
  assert.deepEqual(tree.roots, ["part:II", "part:IV"]);
  assert.deepEqual(tree.nodes.get("part:II").children, ["section:3"]);
  assert.deepEqual(tree.nodes.get("entity:dppa").children, [
    "programme:dppa:2",
  ]);
  assert.equal(tree.nodes.get("programme:dppa:2").depth, 3);
  assert.equal(tree.nodes.has("component:dppa:2:x"), false);
});

test("budget tree search shows matches with ancestors expanded", () => {
  assert.equal(searchBudgetTree(tree, " "), null);
  const found = searchBudgetTree(tree, "electoral");
  assert.deepEqual([...found.matches], ["programme:dppa:2"]);
  assert.deepEqual([...found.expand].sort(), [
    "entity:dppa",
    "part:II",
    "section:3",
  ]);
  assert.equal(found.visible.has("part:IV"), false);
  // A match on the acronym shows its subprogrammes, collapsed.
  const dppa = searchBudgetTree(tree, "dppa");
  assert.ok(dppa.visible.has("programme:dppa:2"));
  assert.equal(dppa.expand.has("entity:dppa"), false);
  assert.deepEqual([...dppa.matches], ["entity:dppa"]);
  // Words may match the node and its ancestors together.
  assert.deepEqual(
    [...searchBudgetTree(tree, "dppa electoral").matches],
    ["programme:dppa:2"],
  );
});

test("readable blank text of budget choices", () => {
  assert.equal(
    budgetKeyLabel(tree, "section:3"),
    "Section 3 · Political affairs",
  );
  assert.equal(
    budgetKeyLabel(tree, "programme:dppa:2"),
    "DPPA · Electoral assistance",
  );
  assert.equal(budgetKeyLabel(tree, "entity:dppa"), "DPPA");
  assert.equal(officeDisplay(tree, []), "any entity");
  assert.equal(
    officeDisplay(tree, ["part:II", "entity:dppa"]),
    "Part II, DPPA",
  );
  assert.equal(
    officeDisplay(tree, ["part:II", "part:IV", "section:3", "entity:dppa"]),
    "4 entities",
  );
});

test("budget tree search: exact codes first, phrases before words", () => {
  const big = buildBudgetTree(
    [
      { value: "part:I", label: "Part I · Overall policymaking" },
      {
        value: "section:2",
        label: "Section 2 · General Assembly affairs",
        parent: "part:I",
      },
      { value: "entity:dgacm", label: "DGACM", parent: "section:2" },
      {
        value: "programme:dgacm:3",
        label: "x",
        treeLabel: "Subprogramme 3 · Documentation services",
        parent: "entity:dgacm",
      },
      { value: "part:II", label: "Part II · Political affairs" },
      {
        value: "section:3",
        label: "Section 3 · Political affairs",
        parent: "part:II",
      },
      {
        value: "section:30",
        label: "Section 30 · Internal oversight",
        parent: "part:II",
      },
    ],
    new Map([
      [
        "dgacm",
        { code: "DGACM", short: "General Assembly", name: "General Assembly" },
      ],
    ]),
  );
  assert.deepEqual(searchBudgetTree(big, "Section 3").ranked, ["section:3"]);
  assert.deepEqual(searchBudgetTree(big, "sec 3").ranked, ["section:3"]);
  assert.deepEqual(searchBudgetTree(big, "part ii").ranked, ["part:II"]);
  assert.deepEqual(searchBudgetTree(big, "SP 3").ranked, ["programme:dgacm:3"]);
  // Phrase: "political affairs" starts the part and section titles.
  assert.deepEqual(searchBudgetTree(big, "political affairs").ranked, [
    "part:II",
    "section:3",
  ]);
});

const {
  isBudgetLine,
  sanitizeSentence,
  mergeSearch,
  paramsToSentence,
  sentenceKeys,
  sentencePatch,
  sentenceToParams,
  slugify,
} = await import(
  transpile(
    readFileSync(
      new URL(
        "../src/components/variants/shared/sentence/sentence-filter.ts",
        import.meta.url,
      ),
      "utf8",
    )
      .replaceAll('"@/lib/result-explorer"', JSON.stringify(explorer))
      .replaceAll('"@/lib/result-counts"', JSON.stringify(counts))
      .replaceAll('"@/lib/search-text"', JSON.stringify(searchText)),
  )
);

test("URL: the sentence round-trips through query parameters", () => {
  const state = {
    kind: "performance",
    topic: "Maintenance of international peace and security",
    who: memberStatesTag,
    where: globalLocation,
    offices: ["entity:dppa"],
    budget: ["section:3", "programme:dppa:2"],
    query: "electoral",
  };
  const slugs = {
    "Maintenance of international peace and security": "peace-and-security",
  };
  const params = sentenceToParams(state, (topic) => slugs[topic]);
  assert.equal(
    params.toString(),
    "show=achieved&about=peace-and-security&for=Member+States&in=global&by=entity%3Adppa&under=section%3A3&under=programme%3Adppa%3A2&q=electoral",
  );
  const back = paramsToSentence(params, (slug) =>
    Object.keys(slugs).find((name) => slugs[name] === slug),
  );
  assert.deepEqual(back, state);
  assert.deepEqual(
    paramsToSentence(
      new URLSearchParams("about=unknown&in=none"),
      () => undefined,
    ),
    { ...emptySentence, where: unclassified },
  );
  assert.equal(slugify("Peace and Security!"), "peace-and-security");
  // Older links had every budget key in `by`: the office stays, the rest
  // moves to `under`.
  const old = paramsToSentence(
    new URLSearchParams("by=section:3&by=entity:dppa&by=part:II&by=section:3"),
    () => undefined,
  );
  assert.deepEqual(old.offices, ["entity:dppa"]);
  assert.deepEqual(old.budget, ["section:3", "part:II"]);
  // An entity chosen in the budget tree stays in `under` (owner, 21 Dec
  // 2026: entities are a level of the section filter too).
  const underEntity = paramsToSentence(
    new URLSearchParams("under=entity:ohchr&by=entity:dppa"),
    () => undefined,
  );
  assert.deepEqual(underEntity.offices, ["entity:dppa"]);
  assert.deepEqual(underEntity.budget, ["entity:ohchr"]);
  const moved = sentenceToParams(old, () => "");
  assert.deepEqual(moved.getAll("by"), ["entity:dppa"]);
  assert.deepEqual(moved.getAll("under"), ["section:3", "part:II"]);
  // The patch of the cleaned sentence rewrites the old URL.
  assert.equal(
    mergeSearch(
      "?view=x&by=section%3A3&by=entity%3Adppa",
      sentencePatch(
        sentenceToParams(
          paramsToSentence(
            new URLSearchParams("view=x&by=section:3&by=entity:dppa"),
            () => undefined,
          ),
          () => "",
        ),
      ),
    ),
    "?view=x&by=entity%3Adppa&under=section%3A3",
  );
  // Older links: "member-states" and a regional group open the one group.
  for (const old of [
    "for=member-states",
    "for=Member+States+in+Africa",
    "for=Member+States+in+Latin+America+and+the+Caribbean",
  ])
    assert.equal(
      paramsToSentence(new URLSearchParams(old), () => undefined).who,
      memberStatesTag,
    );
});

test("URL: without the topic choice, `about` is not part of the sentence", () => {
  const params = new URLSearchParams("about=peace-and-security&for=none");
  const fromSlug = (slug) =>
    slug === "peace-and-security" ? "Peace" : undefined;
  // The finder (default): `about` filters.
  assert.equal(paramsToSentence(params, fromSlug).topic, "Peace");
  // The Stories view: `about` is ignored, the rest still reads.
  assert.deepEqual(paramsToSentence(params, fromSlug, { topic: false }), {
    ...emptySentence,
    who: unclassified,
  });
  assert.ok(sentenceKeys().includes("about"));
  assert.deepEqual(sentenceKeys({ topic: false }), [
    "show",
    "for",
    "in",
    "by",
    "under",
    "q",
  ]);
  // A patch without the topic key leaves `about` in the URL.
  const patch = sentencePatch(
    new URLSearchParams("for=none"),
    sentenceKeys({ topic: false }),
  );
  assert.equal(
    mergeSearch("?about=peace-and-security&q=x", patch),
    "?about=peace-and-security&for=none",
  );
});

test("URL: merging keeps other parameters such as view and zoom", () => {
  const sentence = sentencePatch(new URLSearchParams("show=planned&by=a&by=b"));
  assert.equal(
    mergeSearch("?view=n7-zoom&show=achieved&q=x&zoom=peace", sentence),
    "?view=n7-zoom&zoom=peace&show=planned&by=a&by=b",
  );
  assert.equal(mergeSearch("?zoom=a", { zoom: ["a", "b"] }), "?zoom=a&zoom=b");
  assert.equal(mergeSearch("?zoom=a", { zoom: null }), "");
});

test("unknown URL values are dropped", () => {
  const values = {
    who: new Set(["Youth"]),
    where: new Set(["region:Africa"]),
    offices: new Set(["entity:dppa"]),
    budget: new Set(["section:3"]),
  };
  assert.deepEqual(
    sanitizeSentence(
      {
        ...emptySentence,
        who: "Youth",
        where: "africa",
        offices: ["entity:dppa", "entity:nope"],
        budget: ["section:3", "section:99"],
      },
      values,
    ),
    {
      ...emptySentence,
      who: "Youth",
      offices: ["entity:dppa"],
      budget: ["section:3"],
    },
  );
});

test("budget lines listed like offices", () => {
  const line = (name, code = name) => isBudgetLine({ code, name });
  assert.equal(line("Sectoral advisory services"), true);
  assert.equal(line("Regional and subregional advisory services"), true);
  assert.equal(
    line("Senior Representative for the implementation of resolution 2792"),
    false,
  );
  assert.equal(line("Department of Safety and Security", "DSS"), false);
});
