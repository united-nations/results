import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { moduleAt } from "./moduleAt.mjs";
import {
  chartLayout,
  countPhrase,
  outputsMode,
  previewShape,
} from "../src/components/country-teams/preview.ts";

const plan = (id) =>
  JSON.parse(readFileSync(`public/data/uninfo/plans/${id}.json`, "utf8"));
const shapeOf = (id) => previewShape(plan(id).framework);

test("Kenya's latest plan: 3 priorities, 5 outcomes, 9 outputs; wide on desktop, stacked on a phone", () => {
  const manifest = JSON.parse(
    readFileSync("public/data/uninfo/plans/manifest.json", "utf8"),
  );
  const kenya = shapeOf(manifest.countries.KEN.latest_plan_id);
  assert.equal(kenya.priorities.length, 3);
  assert.equal(kenya.outcomes, 5);
  assert.equal(kenya.outputs, 9);
  assert.equal(kenya.levelsOk, true);
  assert.equal(
    countPhrase(kenya),
    "3 strategic priorities, 5 outcomes and 9 outputs",
  );
  assert.deepEqual(chartLayout(kenya, 944), {
    mode: "wide",
    labels: true,
    outputs: "squares",
  });
  assert.equal(chartLayout(kenya, 390).mode, "stacked");
});

test("Caribbean 1193 (54 outputs under one outcome) shows counts", () => {
  const caribbean = shapeOf(1193);
  assert.equal(caribbean.outputs, 275);
  assert.equal(caribbean.maxOutputsPerOutcome, 54);
  assert.equal(chartLayout(caribbean, 944).outputs, "counts");
});

test("Burkina Faso 2090 (14 outcomes): its 2-outcome priority is too narrow beside the others, so it stacks; Caribbean 1193 is dense", () => {
  const burkina = shapeOf(2090);
  assert.equal(burkina.outcomes, 14);
  assert.equal(chartLayout(burkina, 944).mode, "stacked");
  assert.equal(chartLayout(burkina, 390).mode, "stacked");
  assert.equal(chartLayout(shapeOf(1193), 944).mode, "dense");
});

test("Afghanistan 1945 keeps its outcomes without outputs", () => {
  const afghanistan = shapeOf(1945);
  const empty = afghanistan.priorities
    .flatMap((priority) => priority.outcomes)
    .filter((outcome) => outcome.outputs === 0);
  assert.equal(empty.length, 2);
  assert.equal(
    afghanistan.priorities.reduce(
      (sum, priority) => sum + priority.outcomes.length,
      0,
    ),
    afghanistan.outcomes,
  );
});

test("one framework look: the strip version is gone", () => {
  const preview = readFileSync(
    "src/components/country-teams/FrameworkPreview.tsx",
    "utf8",
  );
  assert.doesNotMatch(preview, /StripLook|look === |FrameworkLook/);
  const views = readFileSync(
    "src/components/country-teams/CountryTeamsSwitcher.tsx",
    "utf8",
  );
  assert.doesNotMatch(views, /entry-strip/);
});

test("Kyrgyzstan 863 has outputs at the top level: the preview does not draw it", () => {
  assert.equal(shapeOf(863).levelsOk, false);
});

test("the UN INFO links: results for the card, overview for the plan", async () => {
  const { reportingLinks } = await moduleAt(
    "src/components/country-teams/links.ts",
  );
  const links = reportingLinks("KEN", 135);
  assert.equal(links.uninfo, "https://uninfo.org/v2/location/135");
  assert.equal(
    links.uninfoOverview,
    "https://uninfo.org/v2/location/135/programming/overview",
  );
});

test("Honduras 876 (a latest plan with a priority without outcomes): stacked when a priority card is too narrow", () => {
  const honduras = shapeOf(876);
  assert.deepEqual(
    honduras.priorities.map((priority) => priority.outcomes.length),
    [3, 3, 3, 0],
  );
  assert.equal(chartLayout(honduras, 620).mode, "stacked");
  assert.equal(chartLayout(honduras, 944).mode, "stacked");
});

test("codes come from the data, trimmed, and only where unique in the plan", () => {
  // Chile 1522 repeats its outcome codes ("1 2 3 4 | 1 2 3 | …").
  const chile = shapeOf(1522);
  assert.equal(chile.outcomeCodes, false);
  assert.ok(
    chile.priorities.flatMap((p) => p.outcomes).some((o) => o.code === null),
  );
  // Without a code to show, the dense layout is not used.
  assert.notEqual(chartLayout(chile, 944).mode, "dense");
  const kenya = shapeOf(1488);
  assert.deepEqual(
    kenya.priorities.map((p) => [p.code, p.outcomes.map((o) => o.code)]),
    [
      ["1", ["1.1", "1.2"]],
      ["2", ["2.1", "2.2"]],
      ["3", ["3.1"]],
    ],
  );
  // 1515 has the code "1 " with a trailing space.
  assert.ok(
    shapeOf(1515).priorities.every(
      (p) => p.code === null || p.code === p.code.trim(),
    ),
  );
});

test("squares, or counts for the whole plan when one outcome has more than 12 outputs", () => {
  assert.equal(outputsMode(shapeOf(1488)), "squares");
  assert.equal(outputsMode(shapeOf(1193)), "counts");
  // The chart uses the same rule.
  assert.equal(chartLayout(shapeOf(1193), 944).outputs, "counts");
});

test("period labels: two plans with the same years say which one is shared", async () => {
  const { periodLabels } = await moduleAt(
    "src/components/country-teams/data.ts",
  );
  // No country has two such plans since the plan scope review (17 Dec
  // 2026: Mauritius's plan is not Seychelles's); the rule stays.
  const own = {
    id: 1,
    start: "2024-01-01",
    end: "2028-12-31",
    plan_countries: ["Seychelles"],
  };
  const shared = {
    id: 2,
    start: "2024-01-01",
    end: "2028-12-31",
    plan_countries: ["Mauritius", "Seychelles"],
  };
  assert.deepEqual(periodLabels([own, shared]), [
    "2024–2028 · own plan",
    "2024–2028 · shared plan",
  ]);
  const manifest = JSON.parse(
    readFileSync("public/data/uninfo/plans/manifest.json", "utf8"),
  );
  assert.deepEqual(manifest.countries.SYC.plan_ids, [2245]);
  const kenya = manifest.countries.KEN.plan_ids.map(
    (id) => manifest.plans[String(id)],
  );
  assert.ok(periodLabels(kenya).every((label) => !label.includes("·")));
});

// r11 (owner, 10 Dec 2026): the side panel is the default country view. It
// shows the framework chart in a small size (40rem panel: 592 px of body).
test("compact chart (side panel): Kenya fits as a chart at 592 px; a phone stacks; never dense, never row labels", () => {
  const kenya = shapeOf(1488);
  // The box size stacks Kenya at this width (its 1-outcome priority is
  // too narrow); the compact size draws it.
  assert.equal(chartLayout(kenya, 592).mode, "stacked");
  assert.deepEqual(chartLayout(kenya, 592, true), {
    mode: "wide",
    labels: false,
    outputs: "squares",
  });
  assert.equal(chartLayout(kenya, 358, true).mode, "stacked");
  // Never dense in the panel (names only in a tooltip): Caribbean 1193 is
  // dense in the box but stacks in the panel (review V-impl3 S5).
  assert.equal(chartLayout(shapeOf(1193), 944).mode, "dense");
  assert.equal(chartLayout(shapeOf(1193), 592, true).mode, "stacked");
  // Every outcome box at least 110 px: Kenya's 5 columns stack at 544.
  assert.equal(chartLayout(kenya, 544, true).mode, "stacked");
  assert.equal(chartLayout(shapeOf(1193), 2000, true).labels, false);
  // Without codes, no dense cells (Chile 1522); Burkina Faso 2090 stacks.
  assert.notEqual(chartLayout(shapeOf(1522), 592, true).mode, "dense");
  assert.equal(chartLayout(shapeOf(2090), 592, true).mode, "stacked");
});

test("side panel: the default view; report cards first, then the plan preview and its UN INFO link, then evaluations", () => {
  const views = readFileSync(
    "src/components/country-teams/CountryTeamsSwitcher.tsx",
    "utf8",
  );
  assert.match(views, /defaultCountryTeamsView: CountryTeamsDetail = "panel"/);
  assert.match(views, /id: "entry"/);
  const panel = readFileSync(
    "src/components/country-teams/CountryPanel.tsx",
    "utf8",
  );
  const at = (text) => {
    const index = panel.indexOf(text);
    assert.ok(index >= 0, text);
    return index;
  };
  const reports = at('question="Where does the team report its results?"');
  const plan = at('id="country-panel-plan"');
  const evaluations = at("<Evaluations\n");
  assert.ok(reports < plan && plan < evaluations);
  // Evaluations: extended only (owner, 15 Dec 2026).
  assert.match(panel, /\{SHOW_PREVIEW && \(\s*<Evaluations\n/);
  assert.match(panel, /<FrameworkPreview\s+compact/);
  assert.match(panel, /"See the plan on UN INFO"/);
  // Cards with a hairline, no thick coloured edge.
  assert.doesNotMatch(panel, /border-[trblsexy]-\[?[2-9]/);
});

test("compact chart: no latest plan is dense in the side panel", () => {
  const manifest = JSON.parse(
    readFileSync("public/data/uninfo/plans/manifest.json", "utf8"),
  );
  const ids = new Set(
    Object.values(manifest.countries).map((country) => country.latest_plan_id),
  );
  for (const id of ids)
    for (const width of [358, 544, 592])
      assert.notEqual(chartLayout(shapeOf(id), width, true).mode, "dense", id);
});

// Owner, 15 Dec 2026: the map shows no money. One colour for a country or
// territory with a plan on UN INFO, stripes for a plan of several.
test("map: shared plans come from the plan list and its reviewed scope; 155 places, 2 latest plans ended before 2025", async () => {
  const { sharedPlanOf, planKind } = await moduleAt(
    "src/components/country-teams/data.ts",
  );
  const manifest = JSON.parse(
    readFileSync("public/data/uninfo/plans/manifest.json", "utf8"),
  );
  const codes = Object.keys(manifest.countries);
  assert.equal(codes.length, 155);
  const shared = codes.filter((code) => sharedPlanOf(code, manifest));
  // The Caribbean (22) and the Pacific (14). Malaysia's and Mauritius's
  // plans are for one country, though their UN INFO workspaces list
  // Brunei and Singapore, and Seychelles (data/uninfo/plan-scope.json).
  assert.equal(shared.length, 36);
  assert.deepEqual(sharedPlanOf("FJI", manifest).codes.length, 14);
  assert.equal(sharedPlanOf("MUS", manifest), null);
  assert.equal(sharedPlanOf("MYS", manifest), null);
  // Brunei and Singapore: covered by the team in Malaysia, no plan.
  assert.deepEqual(Object.keys(manifest.covered).sort(), ["BRN", "SGP"]);
  assert.deepEqual(manifest.covered.SGP.covered_by, ["MYS"]);
  assert.equal(sharedPlanOf("XXX", manifest), null);
  const latest = [
    ...new Set(codes.map((code) => manifest.countries[code].latest_plan_id)),
  ].map((id) => manifest.plans[String(id)]);
  assert.deepEqual(
    latest
      .filter((plan) => plan.end && plan.end < "2025-01-01")
      .map((plan) => plan.end.slice(0, 4))
      .sort(),
    ["2022", "2024"],
  );
  // Most latest plans are Cooperation Frameworks, also in French/Spanish.
  const kinds = latest.map(planKind);
  assert.ok(
    kinds.filter((kind) => kind === "Cooperation Framework").length >= 114,
  );
  assert.equal(planKind(manifest.plans["780"]), "Cooperation Framework");
  assert.equal(
    planKind(manifest.plans["835"]),
    "Sustainable Development Framework",
  );
});

// Owner, 15 Dec 2026: "drop any notion of expenditure on this page", in
// every version (Side panel, Framework chart, Full detail).
test("country teams: no money in any version of the page", () => {
  for (const file of [
    "src/app/system/country-teams/page.tsx",
    "src/components/CountryResultsFrameworks.tsx",
    "src/components/country-teams/CountryDossier.tsx",
    "src/components/country-teams/CountryGateway.tsx",
    "src/components/country-teams/CountryIntro.tsx",
    "src/components/country-teams/CountryMap.tsx",
    "src/components/country-teams/CountryPanel.tsx",
    "src/components/country-teams/CountrySearch.tsx",
    "src/components/country-teams/data.ts",
  ]) {
    const source = readFileSync(file, "utf8");
    for (const pattern of [
      /annual-expenditure/,
      /\bmoney\(/,
      /formatBudget/,
      /resourcesOf|FundingBar|SdgMix|CountryMoney|spendingOf/,
      /expenditure\b(?![^\n]*owner)/i,
    ])
      assert.doesNotMatch(source, pattern, `${file}: ${pattern}`);
  }
});

// CT-12 (17 Dec 2026): "The UN team in the State of Palestine", the UN
// M49 name with the article UN style gives it.
test("place names: UN M49 names, with 'the' where UN style has it", async () => {
  const { unName, inSentence } = await moduleAt(
    "src/components/country-teams/data.ts",
  );
  assert.equal(unName("occupied Palestinian territory"), "State of Palestine");
  assert.equal(inSentence("State of Palestine"), "the State of Palestine");
  assert.equal(inSentence("Philippines", true), "The Philippines");
  assert.equal(inSentence(unName("Turkiye")), "Türkiye");
});

// CT-04 (17 Dec 2026): the panel says when the latest plan has ended.
test("ended plans: the year, only when the plan ended before the date", async () => {
  const { endedYear } = await moduleAt("src/components/country-teams/data.ts");
  const plan = { start: "2018-01-01", end: "2022-12-31" };
  assert.equal(endedYear(plan, "2026-12-17"), "2022");
  assert.equal(endedYear(plan, "2022-12-31"), null);
  assert.equal(endedYear({ start: null, end: null }, "2026-12-17"), null);
});

// CT-07, CT-10 (17 Dec 2026).
test("all-capitals titles keep acronyms and place names; Viet Nam's plan kind", async () => {
  const { displayTitle, planKind, unName } = await moduleAt(
    "src/components/country-teams/data.ts",
  );
  assert.equal(
    displayTitle("BY 2028, BHUTAN’S ENVIRONMENT REMAINS SUSTAINABLY MANAGED"),
    "By 2028, Bhutan’s environment remains sustainably managed",
  );
  assert.equal(
    displayTitle("AXE 1 UNSDCF: GOUVERNANCE EFFICACE"),
    "Axe 1 UNSDCF: gouvernance efficace",
  );
  assert.equal(displayTitle("OUTCOME 6. ARAL SEA"), "Outcome 6. Aral Sea");
  const manifest = JSON.parse(
    readFileSync("public/data/uninfo/plans/manifest.json", "utf8"),
  );
  // No country name of the manifest is lowercased in a displayed title.
  const names = Object.values(manifest.countries).map((c) => unName(c.name));
  const walk = (nodes) =>
    nodes.flatMap((node) => [node.name, ...walk(node.children ?? [])]);
  for (const id of new Set(
    Object.values(manifest.countries).map((c) => c.latest_plan_id),
  )) {
    const plan = JSON.parse(
      readFileSync(`public/data/uninfo/plans/${id}.json`, "utf8"),
    );
    for (const title of walk(plan.framework)) {
      if (title !== title.toUpperCase()) continue;
      for (const name of names)
        if (title.toLowerCase().includes(name.toLowerCase()))
          assert.ok(displayTitle(title).includes(name), `${id}: ${title}`);
    }
  }
  assert.equal(planKind(manifest.plans["1490"]), "Cooperation Framework");
  assert.equal(planKind(manifest.plans["1945"]), "UN Strategic Framework");
});

test("nearly all-capitals titles are sentence case too", async () => {
  const { displayTitle } = await moduleAt(
    "src/components/country-teams/data.ts",
  );
  assert.equal(
    displayTitle(
      "By 2028, BHUTAN HAS SUSTAINABLE AND DIVERSIFIED ECONOMIC GROWTH",
    ),
    "By 2028, Bhutan has sustainable and diversified economic growth",
  );
  assert.equal(
    displayTitle("By 2026, people in Kenya"),
    "By 2026, people in Kenya",
  );
});
