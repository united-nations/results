// The result numbers of the home page, of the results filter and of the
// card status come from one rule (src/lib/result-counts.ts, D1). This test
// - recounts data/ppb-2027.json on its own (no site code): 952 results,
//   and those achieved in 2025 by the printed rule;
// - checks that the home figures, the "Achieved in 2025" filter count and
//   the card status give the same numbers for the rows the site builds;
// - checks that the 31 Section 23 records are ordinary results and that
//   each printed cross-reference resolves to exactly one site result;
// - checks that the home page and the results page call the shared
//   functions (they cannot load in node as a whole).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  homeResultsFigure,
  isAchieved,
  resultCountText,
  secretariatResultCounts,
  statusKind,
} from "../src/lib/result-counts.ts";
import { moduleAt } from "./moduleAt.mjs";

const data = JSON.parse(
  readFileSync(new URL("../data/ppb-2027.json", import.meta.url), "utf8"),
);
const edition = data.edition;
const reportedYear = edition - 2;

/** Every result record of the snapshot, with where it is printed. */
const records = data.entities.flatMap((entity) =>
  [
    ...entity.overview.map((section) => ({ section, subprogramme: null })),
    ...entity.subprogrammes.flatMap((subprogramme) =>
      subprogramme.sections.map((section) => ({ section, subprogramme })),
    ),
  ].flatMap(({ section, subprogramme }) =>
    ["performance", "planned"].flatMap((kind) =>
      section[kind].map((result) => ({
        entity,
        section,
        subprogramme,
        kind,
        result,
      })),
    ),
  ),
);
const inSectionTwentyThree = records.filter(
  (record) => record.section.section === "23",
);

const { resultAchievement } = await moduleAt("src/lib/result-highlight.ts");
const { indexedBudgetResults } = await moduleAt(
  "src/lib/budget-result-index.ts",
);
const { resolveContribution } = await moduleAt(
  "src/lib/result-contributions.ts",
);
const describe = await moduleAt(
  "src/components/variants/shared/card/describe.ts",
);
const { evaluateSentence, emptySentence } = await moduleAt(
  "src/components/variants/shared/sentence/sentence-filter.ts",
);

// Independent recount of D1, from the printed data only: a result in a
// format that prints a 2025 narrative ("Programme performance in 2025",
// with or without "and target for 2027"; Section 23 "Responses provided
// … in 2025"), or a 2025 actual chart point or
// table row with a printed value ("N/A", "–" and empty are not values).
const printed = (value) =>
  value !== null &&
  value !== undefined &&
  !/^[\s–—-]*$|^\s*n\/?a\.?\s*$/i.test(String(value));
const actualYear = (text) =>
  /\bactual\b/i.test(text) || !/\b(planned|target|estimate)/i.test(text);
const achievedByHand = ({ result }) =>
  ["performance", "performance_and_target", "response_provided"].includes(
    result.part?.kind,
  ) ||
  result.figures.some((figure) =>
    figure.series.some((series) =>
      series.points.some(
        (point) =>
          point.value !== null &&
          (point.printed === undefined || printed(point.printed)) &&
          new RegExp(`\\b${reportedYear}\\b`).test(point.category) &&
          actualYear(`${point.category} ${series.name}`),
      ),
    ),
  ) ||
  result.measures.some(
    (measure) =>
      measure.type === "actual" &&
      measure.year === reportedYear &&
      printed(measure.value),
  );
const entityByName = new Map(
  data.entities.map((entity) => [entity.name, entity]),
);
const officeOf = (record) =>
  record.section.section === "23"
    ? entityByName.get(record.result.implementingEntity.name)
    : record.entity;
const recount = {
  results: records.length,
  achieved: records.filter(achievedByHand).length,
  // A Section 23 result counts for its implementing office.
  byArea: Map.groupBy(records, (record) => officeOf(record).mainPriority),
};

// The rows as home-data.ts and SecretariatOverview.tsx build them (the
// fields the counts, the filter and the card read): the area from
// entityArea of the row's office, as both builders set it.
const { entityArea, findBudgetEntity } = await moduleAt(
  "src/lib/programme-budget.ts",
);
const rows = [...indexedBudgetResults.values()]
  .flat()
  .map(({ reference, result, kind }) => {
    const achievement = resultAchievement(result, edition);
    return {
      id: reference.id,
      reference,
      kind,
      ...(achievement ? { achievement } : {}),
      priority: entityArea(findBudgetEntity(reference.entity)),
      beneficiaries: [],
      budgetKeys: [],
      locations: [],
    };
  });
const counts = secretariatResultCounts(rows);
const indexed = new Map(
  [...indexedBudgetResults.values()]
    .flat()
    .map((entry) => [entry.reference.id, entry]),
);

test("the snapshot has 952 results; 926 achieved in 2025 (D1)", () => {
  // If the snapshot changes, this test names the new numbers instead of
  // letting the home page drift.
  assert.equal(recount.results, 952);
  assert.equal(rows.length, 952);
  assert.equal(counts.results, 952);
  assert.equal(recount.achieved, 926);
  assert.equal(counts.achieved, recount.achieved);
  assert.deepEqual(
    Object.fromEntries([...counts.byArea].sort()),
    Object.fromEntries(
      [...recount.byArea]
        .map(([area, list]) => [area, list.length])
        .sort(([a], [b]) => a.localeCompare(b)),
    ),
  );
  assert.deepEqual(
    [...counts.entities].sort(),
    [...new Set(records.map((record) => officeOf(record).id))].sort(),
  );
});

test("home figure = filter count = card status: one rule (D1)", () => {
  // The filter: "Achieved in 2025" (kind=performance in the URL).
  const index = { places: new Map(), memberStateValues: [] };
  const all = evaluateSentence(rows, emptySentence, index);
  assert.equal(all.counts.kind.map.get("performance"), counts.achieved);
  assert.equal(all.counts.kind.map.get("planned"), 952 - counts.achieved);
  const achieved = evaluateSentence(
    rows,
    { ...emptySentence, kind: "performance" },
    index,
  );
  assert.equal(achieved.matches.length, counts.achieved);
  // The card status.
  assert.equal(describe.achievedCount(rows), counts.achieved);
  assert.equal(
    rows.filter((row) => describe.has2025Achievement(row)).length,
    counts.achieved,
  );
  for (const row of rows)
    assert.equal(
      statusKind(row) === "performance",
      describe.achievementTier(row) < 2,
    );
  // Not the record kind: plan-format results with a 2025 actual count.
  assert.ok(
    rows.some((row) => row.kind === "planned" && isAchieved(row)),
    "a planned record with a 2025 actual",
  );
  assert.ok(rows.every((row) => row.kind === "planned" || isAchieved(row)));
});

test("plan-format results with a 2025 actual say so on the card (D1)", () => {
  const plan = rows.find((row) => row.achievement?.format === "proposed_plan");
  assert.ok(plan);
  assert.equal(
    describe.achievementLabel(plan),
    "2025 actual (performance measure)",
  );
  const report = rows.find((row) => row.achievement?.format === "performance");
  assert.equal(describe.achievementLabel(report), null);
});

test("Section 23: 31 ordinary results; 42 cross-references, each to one result", () => {
  assert.equal(inSectionTwentyThree.length, 31);
  // Para. 23.127 (ECA, energy security) prints no title and no
  // cross-reference (reviewed, scripts/import-programme-budget.mjs).
  const uncited = [
    "Responses provided to member States’ requests for support in 2025",
  ];
  for (const { result } of inSectionTwentyThree) {
    assert.ok(result.implementingEntity?.name, result.title);
    assert.equal(
      result.contributesTo?.length > 0,
      !uncited.includes(result.title),
      result.title,
    );
  }
  // Only Section 23 records cite other results.
  assert.equal(
    records.filter((record) => record.result.contributesTo?.length).length,
    30,
  );
  const references = inSectionTwentyThree.flatMap(
    (record) => record.result.contributesTo ?? [],
  );
  assert.equal(references.length, 42);
  const ids = new Set(rows.map((row) => row.id));
  for (const reference of references) {
    const found = resolveContribution(reference);
    assert.ok(ids.has(found.id), reference.printed);
    assert.ok(found.resultTitle, reference.printed);
  }
  // A record that cites several results links to each.
  const several = inSectionTwentyThree.find(
    ({ result }) => result.contributesTo?.length > 1,
  );
  assert.ok(several);
  const targets = new Set(
    several.result.contributesTo.map((ref) => resolveContribution(ref).id),
  );
  assert.equal(targets.size, several.result.contributesTo.length);
  // A wrong reference fails loudly.
  assert.throws(() =>
    resolveContribution({
      ...references[0],
      title: "A result that the budget does not print",
    }),
  );
});

test("no 'repeat' concept is left in the site or its data", () => {
  const text = readFileSync(
    new URL("../data/ppb-2027.json", import.meta.url),
    "utf8",
  );
  assert.doesNotMatch(text, /"repeatOf"/);
  for (const path of [
    "src/lib/result-counts.ts",
    "src/components/home/home-data.ts",
    "src/components/SecretariatOverview.tsx",
    "src/components/variants/shared/card/describe.ts",
    "src/components/variants/shared/card/ResultCard.tsx",
    "src/components/variants/shared/card/ResultDetailPanel.tsx",
    "src/components/variants/shared/sentence/sentence-filter.ts",
    "src/components/variants/n6-stories/Story.tsx",
    "src/components/variants/n6-stories/MatchList.tsx",
    "src/components/variants/n6-stories/AreaPanels.tsx",
    "src/components/variants/n6-stories/ResultsPanel.tsx",
    "src/components/variants/n6-stories/ProgrammePanel.tsx",
  ])
    assert.doesNotMatch(
      readFileSync(new URL(`../${path}`, import.meta.url), "utf8"),
      // The Section 23 "repeat" words (not "repeat" in other senses).
      /repeatOf|isRepeat|countResults|\brepeats\b|a repeat\b/i,
      path,
    );
});

test("the home sentence says the shared numbers", () => {
  const figure = homeResultsFigure({
    achieved: counts.achieved,
    reportedYear,
  });
  // One results figure (owner, 15 Dec 2026): the results achieved (D1).
  assert.equal(figure.value, "926");
  assert.equal(figure.label, "results achieved in 2025");
});

test("the home page and the results page use the shared functions", () => {
  const source = (path) =>
    readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
  const home = source("src/components/home/home-data.ts");
  assert.match(home, /secretariatResultCounts\(results\)/);
  assert.match(home, /counts\.byArea\.get\(priority\)/);
  // No quiet 0 for an area name that does not match, no "Other" group.
  assert.doesNotMatch(home, /byArea\.get\([^)]*\) \?\? 0/);
  assert.doesNotMatch(home, /otherResults/);
  const hero = source("src/components/home/HomeHero.tsx");
  assert.match(hero, /homeResultsFigure\(/);
  // Both row builders set the same fields from the same functions.
  for (const path of [
    "src/components/home/home-data.ts",
    "src/components/SecretariatOverview.tsx",
  ]) {
    const text = source(path);
    assert.match(text, /resultAchievement\(result, budgetEdition\)/, path);
    assert.match(
      text,
      /priority: entityArea\(findBudgetEntity\(reference\.entity\)!\)/,
      path,
    );
    assert.match(
      text,
      /contributesTo: result\.contributesTo\.map\(resolveContribution\)/,
      path,
    );
    assert.match(
      text,
      /implementingEntity: result\.implementingEntity\.name/,
      path,
    );
    assert.match(text, /\.\.\.resultVerdict\(result, budgetEdition\)/, path);
  }
  assert.match(
    source("src/components/variants/shared/sentence/sentence-filter.ts"),
    /statusKind\(result\) !== kind/,
  );
});

test("count words say what they count", () => {
  assert.equal(resultCountText(951), "951 results");
  assert.equal(resultCountText(1), "1 result");
  assert.equal(resultCountText(1234), "1,234 results");
  assert.equal(resultCountText(0, { matching: true }), "0 matching results");
});

test("every result has a priority area; Section 23 results are their offices' (no Other work)", async () => {
  const { entityArea, budgetEntities: entities } = await moduleAt(
    "src/lib/programme-budget.ts",
  );
  const senior = entities.find((entity) =>
    entity.name.startsWith(
      "Senior Representative for the implementation of Security Council resolution",
    ),
  );
  assert.equal(
    entityArea(senior),
    "Maintenance of international peace and security",
  );
  // No result is without an area: the "Other work" chapter is not built.
  assert.equal(rows.filter((row) => row.priority === "Other").length, 0);
  // The 31 Section 23 results stand under their implementing office (owner
  // decision), with that office's area; the budget units keep none.
  const byName = new Map(entities.map((entity) => [entity.name, entity]));
  const twentyThree = rows.filter(
    (row) => indexed.get(row.id).location.section === "23",
  );
  assert.equal(twentyThree.length, 31);
  for (const row of twentyThree) {
    const office = byName.get(
      indexed.get(row.id).result.implementingEntity.name,
    );
    assert.equal(row.reference.entity, office.id);
    assert.equal(row.priority, office.mainPriority);
  }
  for (const id of [
    "sectoral-advisory-services",
    "regional-and-subregional-advisory-services",
  ])
    assert.ok(!rows.some((row) => row.reference.entity === id), id);
  // An office with results and no area stops the build.
  assert.throws(
    () => entityArea({ ...senior, mainPriority: null }),
    /has no priority area/,
  );
});

test("no result that prints a 2025 performance text says “New for 2027”", () => {
  const split = {};
  for (const row of rows) {
    const { result } = indexed.get(row.id);
    const format = result.part?.kind ?? "unknown";
    split[format] ??= { achieved: 0, results: 0 };
    split[format].results += 1;
    if (isAchieved(row)) split[format].achieved += 1;
    if (
      ["performance", "performance_and_target", "response_provided"].includes(
        format,
      )
    )
      assert.notEqual(
        describe.resultStatus(row, edition).label,
        `New for ${edition}`,
        result.title,
      );
  }
  // The split by printed format (owner decision, December 2026).
  assert.deepEqual(split, {
    performance: { achieved: 255, results: 255 },
    performance_and_target: { achieved: 448, results: 448 },
    proposed_plan: { achieved: 189, results: 214 },
    planned_results: { achieved: 4, results: 4 },
    response_provided: { achieved: 12, results: 12 },
    response_expected: { achieved: 18, results: 19 },
  });
  // A printed "N/A" is not a value: Sect. 2 "resilient operations …"
  // (plan format, Actual 2025 "N/A") is new for 2027; "increased feedback
  // from Member States through the global survey" (performance and
  // target, Actual 2025 "N/A") is achieved by its format.
  const byTitle = (title) =>
    rows.find((row) => indexed.get(row.id).result.title === title);
  assert.equal(
    isAchieved(
      byTitle(
        "resilient operations ensured through cross-training in conference services",
      ),
    ),
    false,
  );
  assert.equal(
    byTitle("increased feedback from Member States through the global survey")
      .achievement.source,
    "narrative",
  );
});

test("the stories view has no “Other work” chapter: an unknown area stops it", () => {
  // model.ts cannot load in node (it imports a folder index); its source
  // must throw for an area that is not in context.priorities.
  const model = readFileSync(
    new URL("../src/components/variants/n6-stories/model.ts", import.meta.url),
    "utf8",
  );
  assert.doesNotMatch(model, /story-other-work|Other work/);
  assert.match(
    model,
    /if \(unknown\)\s+throw new Error\(\s+`Result \$\{unknown\.id\} has the area "\$\{unknown\.priority\}", which is not a priority area`/,
  );
  const view = readFileSync(
    new URL("../src/components/variants/n6-stories/View.tsx", import.meta.url),
    "utf8",
  );
  assert.doesNotMatch(view, /Other work|shownOther/);
  const list = readFileSync(
    new URL(
      "../src/components/variants/n6-stories/MatchList.tsx",
      import.meta.url,
    ),
    "utf8",
  );
  assert.doesNotMatch(list, /Other work|shownOther/);
});
