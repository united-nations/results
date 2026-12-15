// Owner UI feedback of 7 Dec 2026: fewer eyebrows, headers and notes; the
// source citations of the panels behind one source icon; every chart value
// readable. Components that render in node are rendered here
// (react-dom/server); for the others, the texts that went are checked in
// their source files (the built pages are checked by grep after a build).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import test from "node:test";
import ts from "typescript";
import { moduleAt } from "./moduleAt.mjs";

const require = createRequire(import.meta.url);
const load = (name) => import(pathToFileURL(require.resolve(name)).href);
const { renderToStaticMarkup } = await load("react-dom/server");
const { createElement } = await load("react");

const { SourceCitation } = await moduleAt(
  "src/components/variants/shared/card/SourceCitation.tsx",
);
const { FigureChart, FigureSummary, figureChartText } = await moduleAt(
  "src/components/variants/shared/card/FigureChart.tsx",
);
const { cardResult, cardStatementMax, resultText, resultTextAttrs } =
  await moduleAt("src/components/system-orgs/ResultItem.tsx");

const read = (file) => readFileSync(file, "utf8");

test("source icon: one inline button with a name, the citation hidden but kept", () => {
  const html = renderToStaticMarkup(
    createElement(SourceCitation, {
      citation: {
        symbol: "A/81/6 (Sect. 30)",
        locator: "paras 30.49–30.50",
        pages: [15],
      },
      original: [{ role: "paragraph", raw: "30.49\tText" }],
    }),
  );
  // Inline (spans only): it can stand at the end of a paragraph.
  // A word joiner first: the icon never wraps alone onto a new line.
  const button = html.match(
    /^<span class="cite"><span class="citeJoiner">\u2060<\/span><button ([^>]*)>/,
  );
  assert.doesNotMatch(html, /<(div|p)[ >]/);
  assert.ok(button, html);
  assert.match(button[1], /type="button"/);
  assert.match(button[1], /aria-label="Source"/);
  assert.match(button[1], /aria-expanded="false"/);
  const controls = button[1].match(/aria-controls="([^"]+)"/)[1];
  // The controlled element holds the citation, the page link and "Show
  // original", and is hidden until the button opens it.
  const details = html.match(
    new RegExp(`<span id="${controls.replace(/[:]/g, "\\$&")}" hidden=""`),
  );
  assert.ok(details, "details hidden: " + html);
  const after = html.slice(details.index);
  assert.match(after, /A\/81\/6 \(Sect\. 30\), paras 30\.49–30\.50, p\./);
  assert.match(after, /href="[^"]*#page=15"/);
  assert.match(after, /Show original/);
  // Nothing of the citation shows before the button is used: all of it
  // is in the hidden element.
  assert.equal(
    html
      .slice(0, details.index)
      .replace(/<[^>]+>/g, "")
      .replace("\u2060", "")
      .trim(),
    "",
  );
  // A custom name for the button.
  assert.match(
    renderToStaticMarkup(
      createElement(SourceCitation, {
        citation: { symbol: "A/81/6", locator: null, pages: [] },
        label: "Source of the figure",
      }),
    ),
    /aria-label="Source of the figure"/,
  );
});

const figure = {
  kind: "figure",
  label: "pillars constructed",
  fullLabel: "Number of pillars constructed",
  percent: false,
  digits: 0,
  cumulative: false,
  value: 30,
  year: 2025,
  valueType: "actual",
  actual: [2021, 2022, 2023, 2024, 2025].map((year, index) => ({
    year,
    period: String(year),
    value: [10, 14, 20, 24, 30][index],
  })),
  planned: [
    { year: 2026, period: "2026", value: 35 },
    { year: 2027, period: "2027", value: 40 },
  ],
  target: { year: 2027, period: "2027", value: 40 },
  source: "Figure 30.VIII",
};
const everyValue =
  "2021: 10; 2022: 14; 2023: 20; 2024: 24; 2025: 30; Planned 2026: 35; Target 2027: 40";

test("chart values: every year in the accessible text", () => {
  // The axis names only 2021, 2025 and 2027; the text names every point.
  assert.equal(figureChartText(figure, 2027), everyValue);
  assert.equal(
    figureChartText(figure, 2027, false),
    "2021: 10; 2022: 14; 2023: 20; 2024: 24; 2025: 30",
  );
});

test("chart values: tooltips in the chart, one keyboard stop in the panel, no list under it", () => {
  const plain = renderToStaticMarkup(
    createElement(FigureChart, { figure, edition: 2027 }),
  );
  // Card: hidden from assistive technology (an sr-only text says it),
  // not focusable, a tooltip for every year (one column each).
  assert.match(plain, /^<span class="chart"[^>]*aria-hidden="true"/);
  assert.doesNotMatch(plain, /tabindex/);
  const tips = [
    ...plain.matchAll(/<span class="pointTip"[^>]*>([^<]*)<\/span>/g),
  ];
  assert.deepEqual(
    tips.map((tip) => tip[1]),
    everyValue.split("; "),
  );

  const panel = renderToStaticMarkup(
    createElement(FigureChart, { figure, edition: 2027, interactive: true }),
  );
  const chart = panel.match(/^<span ([^>]*)>/)[1];
  assert.match(chart, /role="img"/);
  assert.match(chart, /tabindex="0"/);
  assert.match(chart, new RegExp(`aria-label="Chart: ${everyValue}"`));
  assert.doesNotMatch(chart, /aria-hidden/);
  // A screen-reader hint names the arrow keys.
  const hint = chart.match(/aria-describedby="([^"]+)"/)[1];
  assert.match(
    panel,
    new RegExp(
      `<span id="${hint.replace(/[:]/g, "\\$&")}" class="sr-only">Use the arrow keys to move between years\\.</span>`,
    ),
  );
  // No line of all values under the chart (owner, 7 Dec 2026): the
  // values are in the tooltips and the accessible name only.
  assert.doesNotMatch(panel, /chartValues/);
  assert.equal(
    [...panel.matchAll(/class="column"/g)].length,
    everyValue.split("; ").length,
  );

  // The panel's figure block uses the focusable chart and no second,
  // sr-only copy of the values (only the arrow-key hint).
  const summary = renderToStaticMarkup(
    createElement(FigureSummary, { figure, edition: 2027, detail: true }),
  );
  assert.match(summary, /role="img"/);
  assert.deepEqual(
    [...summary.matchAll(/class="sr-only">([^<]*)</g)].map((m) => m[1]),
    ["Use the arrow keys to move between years."],
  );

  // Tooltips stay inside the plot: flush with an edge near it, else
  // centred and at most twice as wide as the distance to the nearer edge.
  const tipStyles = [...plain.matchAll(/<span class="pointTip"([^>]*)>/g)].map(
    (m) => m[1],
  );
  assert.match(tipStyles[0], /data-align="start" style="left:0;top:/);
  assert.match(tipStyles.at(-1), /data-align="end" style="right:0;top:/);
  for (const style of tipStyles.filter((t) => !/data-align/.test(t))) {
    const left = Number(style.match(/left:([\d.]+)%/)[1]);
    const width = Number(style.match(/max-width:([\d.]+)%/)[1]);
    assert.ok(left - width / 2 >= -1e-9 && left + width / 2 <= 100 + 1e-9);
  }
});

test("chart CSS: tooltip on column hover, on focus and after a tap", () => {
  const css = read("src/components/variants/shared/card/card.module.css");
  assert.match(
    css,
    /\.column:hover \+ \.pointTip,[^{]*\.chart\[data-interactive\]:focus \.column\[data-active\] \+ \.pointTip,[^{]*\{\s*opacity: 1;/,
  );
  assert.doesNotMatch(css, /chartValues/);
});

const systemResult = {
  id: "X-1",
  code: "UNX",
  statement: "Vaccinated 2 million children.",
  quote: "We vaccinated two million children in 2024 and 2025.",
  attribution: "direct",
  periodLabel: "2024–25",
  page: 12,
  pdfSha256: "a".repeat(64),
  reportUrl: "https://example.org/report.pdf",
  flags: [],
  metrics: [],
};

test("UN System results: the short headline, else the full statement (no ?orgtext=)", () => {
  // Owner, 8 Dec 2026: "go with short texts". No text switch any more.
  const withHeadline = {
    ...systemResult,
    headline: "2 million children vaccinated.",
  };
  assert.equal(resultText(withHeadline), "2 million children vaccinated.");
  assert.equal(resultText(systemResult), "Vaccinated 2 million children.");
  const attrs = resultTextAttrs(withHeadline);
  assert.equal(attrs["data-src-kind"], "ai");
  assert.match(attrs["data-src-from"], /\.headline$/);
  assert.match(attrs["data-src-note"], /Vaccinated 2 million children\./);
  assert.match(attrs["data-src-note"], /not yet read by a person/);
  assert.match(resultTextAttrs(systemResult)["data-src-from"], /\.statement$/);
  for (const file of [
    "src/components/system-orgs/OrganizationsSwitcher.tsx",
    "src/components/system-orgs/OrganizationsExplorer.tsx",
    "src/components/system-orgs/EntityCard.tsx",
    "src/components/system-orgs/EntityPanel.tsx",
  ])
    assert.doesNotMatch(read(file), /orgtext|Result text|TextVersion/);
  // The verification, as it is: an AI pass, not a person.
  for (const note of [
    attrs["data-src-note"],
    resultTextAttrs(systemResult)["data-src-note"],
  ]) {
    assert.match(note, /second AI pass, not by a person/);
    assert.doesNotMatch(note, /second reader/);
  }
  assert.doesNotMatch(
    read("src/components/system-orgs/OrganizationsExplorer.tsx"),
    /second reader|proves that nothing else/,
  );
});

test("UN System panel: no quote, no Details; Read more at the report page", () => {
  const panel = read("src/components/system-orgs/EntityPanel.tsx");
  assert.doesNotMatch(panel, /<blockquote|Details|detailsToggle/);
  assert.match(panel, /What did \$\{title\} achieve in \$\{year\}\?/);
  // Result cards (owner, 8 Dec 2026): the report named at the top, an
  // arrow button "Read more" per card, no page number in the text.
  assert.match(panel, /Selected highlights from its report:/);
  assert.match(panel, />\s*Read more\s*</);
  assert.doesNotMatch(panel, /`Read more, \$\{citation\.label\}`/);
  assert.doesNotMatch(panel, /PanelSourceLink/);
  // Expenditure: one meta line and Open UN; no bars, no "spending".
  assert.doesNotMatch(panel, /SpendingBar|spending in|Spending in|spent/);
  assert.match(panel, /Expenditure in \{year\}/);
  assert.match(panel, /site="Open UN"/);
  // Owner, 10 Dec 2026: no "Where it sits in the UN system" link.
  assert.doesNotMatch(panel, /UN System Chart"|Where it sits|systemChartUrl/);
  // No Mandates link until the Registry has a page per organization.
  assert.doesNotMatch(panel, /mandatesSystemDirectoryUrl/);
});

test("UN System results: a card picks the best result that fits whole", () => {
  const result = (id, rank, length, extra = {}) => ({
    ...systemResult,
    id,
    rank,
    level: "outcome",
    statement: "x".repeat(length),
    ...extra,
  });
  const long = result("long", 1, cardStatementMax + 1);
  const short = result("short", 2, cardStatementMax);
  const shared = result("shared", 0, 50, { attribution: "collective" });
  assert.equal(cardResult([long, short, shared]).id, "short");
  // Nothing short enough: the best one, shown whole.
  assert.equal(cardResult([long, result("b", 3, 200)]).id, "long");
  assert.equal(cardResult([]), null);
  // A chosen Goal: a result tagged with it first, if any.
  const health = result("health", 5, 60, { sdgs: [3] });
  const tagged = [short, health].map((item) => ({ sdgs: [], ...item }));
  assert.equal(cardResult(tagged, 3).id, "health");
  assert.equal(cardResult(tagged, 4).id, "short");
  // The headline counts for the length, not the statement.
  const shortened = result("shortened", 0, cardStatementMax + 20, {
    headline: "x".repeat(cardStatementMax),
  });
  assert.equal(cardResult([long, shortened]).id, "shortened");
});

test("removed eyebrows, headers and notes stay out of the source", () => {
  const gone = {
    "src/components/home/HomeHero.tsx": [
      /United Nations · Results/,
      /<Eyebrow/,
    ],
    "src/components/home/HomeSystemBand.tsx": [
      /And across the UN System/,
      /<Eyebrow/,
    ],
    "src/components/home/HomeFeatured.tsx": [
      /Achieved in \{year\}/,
      /<Eyebrow/,
    ],
    "src/components/home/HomeShortcuts.tsx": [
      /least developed, landlocked/,
      /with work in African countries/,
    ],
    "src/components/site/PageIntro.tsx": [
      /What its offices achieve/,
      /How UN organizations and country teams/,
    ],
    // Header versions (r10): the page titles do not bring the removed
    // band leads back.
    "src/components/site/page-titles.ts": [
      /What its offices achieve/,
      /How UN organizations and country teams/,
    ],
    "src/components/variants/n6-stories/View.tsx": [
      /The year in review/,
      /<Eyebrow/,
      /resultsScopeNote/,
    ],
    "src/components/variants/n6-stories/Story.tsx": [
      /Chapter \{number\}/,
      /page \{story\.photo\.pdfPage\} \(PDF\)/,
      /chfNote/,
      /separateOrganizationsNote/,
      /scopeNote/,
      /Money is \{moneyWords/,
    ],
    "src/components/variants/n6-stories/MatchList.tsx": [
      /Chapter \{number\}/,
      /chfNote/,
      /separateOrganizationsNote/,
      /scopeNote/,
      /Money is \{moneyWords/,
    ],
    "src/components/variants/n6-stories/ResultsPanel.tsx": [/Chapter \$/],
    "src/components/variants/n6-stories/StoryNav.tsx": [
      /aria-label="Chapters"/,
      /`Chapter \$/,
    ],
    "src/components/variants/shared/card/ResultDetailPanel.tsx": [
      /Measure as published/,
      /SiteMade/,
    ],
    "src/components/variants/shared/card/ResultCard.tsx": [
      /role="note"/,
      /SiteMadeText/,
    ],
    "src/components/system-orgs/OrganizationsExplorer.tsx": [
      /UN system organizations · \{year\}/,
      /<Eyebrow/,
    ],
    "src/components/CountryResultsFrameworks.tsx": [
      /<Eyebrow>UN country teams<\/Eyebrow>/,
    ],
  };
  for (const [file, patterns] of Object.entries(gone)) {
    const text = read(file);
    for (const pattern of patterns)
      assert.doesNotMatch(text, pattern, `${file}: ${pattern}`);
  }
  // What stays: the source line of the results page (now at the bottom,
  // after "Browse by budget section") and the plain report link per area.
  const view = read("src/components/variants/n6-stories/View.tsx");
  assert.ok(
    view.indexOf("Source of the results") >
      view.indexOf("Browse by budget section"),
  );
  assert.match(
    read("src/components/variants/n6-stories/Story.tsx"),
    /Read more about this priority area in the/,
  );
});

test("the budget path uses short labels; full names only as tooltip", async () => {
  const text = read("src/components/variants/n6-stories/BudgetPanel.tsx");
  // The name is never written out next to the label on screen.
  assert.doesNotMatch(text, /\{named && <> \{step\.title\}<\/>\}/);
  assert.match(text, /<span className="sr-only">: \{step\.title\}<\/span>/);
});

const H = await moduleAt("src/lib/result-highlight.ts");
const ppb = JSON.parse(read("data/ppb-2027.json"));
const records = ppb.entities.flatMap((entity) =>
  [
    ...entity.overview,
    ...entity.subprogrammes.flatMap((programme) => programme.sections),
  ].flatMap((unit) =>
    ["performance", "planned"].flatMap((kind) =>
      unit[kind].map((result) => ({ kind, result })),
    ),
  ),
);

test("panel key figure: its source is found; drawn once when it covers the figure", () => {
  let covered = 0;
  let partial = 0;
  for (const { kind, result } of records) {
    const highlight = H.resultHighlight(result, kind, ppb.edition);
    if (!highlight) continue;
    // The panel's source icon of the key figure or statement throws when
    // the printed figure or table is missing.
    const list = highlight.kind === "figure" ? result.figures : result.tables;
    assert.ok(
      list.some((item) => item.label === highlight.source),
      `${result.title}: ${highlight.source}`,
    );
    if (highlight.kind !== "figure") continue;
    const own = result.figures.find((item) => item.label === highlight.source);
    if (H.highlightCoversFigure(highlight, own, ppb.edition - 2)) covered += 1;
    else partial += 1;
  }
  // Most key figures are the whole figure; figures with several series
  // still draw in full below the key figure.
  assert.ok(covered > 50, `covered ${covered}`);
  assert.ok(partial > 0, `partial ${partial}`);
});

test("programme page: no results section with zero results", () => {
  const backbone = JSON.parse(read("data/programme-backbone.json"));
  const zero = Object.values(backbone.entities).filter(
    (entity) => entity.facets?.results?.results === 0,
  );
  // The two Section 23 units; their deliverables stay.
  assert.equal(zero.length, 2);
  assert.ok(zero.every((entity) => entity.facets.results.deliverables > 0));
  const page = read("src/components/look/ProgrammePage.tsx");
  assert.match(page, /if \(facet\.results === 0\)\s*return \(\s*<Figure/);
});

// Round 2 of the clean-up (7 Dec 2026): the items left open in r7.
test("round 2: eyebrows and method notes that repeat the page stay out", () => {
  const gone = {
    "src/components/deliverable-variants/d1-numbers/View.tsx": [
      /2025 in numbers/,
      /\{section\.code\} · \{section\.official\}/,
      /Each figure adds up all outputs/,
    ],
    "src/components/country-teams/CountryIntro.tsx": [/<Eyebrow/],
    "src/components/country-teams/Indicators.tsx": [
      /Indicator results · UN INFO/,
    ],
    "src/components/variants/shared/card/ResultDetailPanel.tsx": [
      /Tags: separate classification/,
      /In the budget document<\/Eyebrow>/,
      /at page \$\{budget\.record\.page\}/,
      /subprogramme \{target\.subprogramme\}/,
    ],
    "src/components/variants/n6-stories/ProgrammePanel.tsx": [
      /Money and mandates belong to the whole programme/,
      /chfNote/,
    ],
    "src/components/variants/n6-stories/BudgetPanel.tsx": [
      /Every part and section of the programme budget/,
    ],
    "src/components/variants/n6-stories/View.tsx": [
      /orders the work in parts and sections/,
    ],
    "src/components/system-orgs/OrganizationsExplorer.tsx": [
      /together they spent/,
    ],
    "src/components/system-orgs/EntityPanel.tsx": [
      /checked by a second reader/,
      /without a page reference/,
    ],
  };
  for (const [file, patterns] of Object.entries(gone)) {
    const text = read(file);
    for (const pattern of patterns)
      assert.doesNotMatch(text, pattern, `${file}: ${pattern}`);
  }
  // What stays: the meeting note (it changes how a figure reads), the
  // shared-text note of Section 23, the link to the budget page, the
  // contribution targets, the tag fact as visible text, the credit.
  const deliverables = read(
    "src/components/deliverable-variants/d1-numbers/View.tsx",
  );
  assert.match(deliverables, /One meeting can be counted twice/);
  const panel = read(
    "src/components/variants/shared/card/ResultDetailPanel.tsx",
  );
  assert.match(panel, /The budget reports this result in one text with/);
  // r11: the budget page link is in the header meta ("Budget document").
  assert.match(panel, /label="Budget document"/);
  assert.match(panel, /\{target\.resultTitle\}/);
  // r11 (owner): no tags note; a plan-format result says "plan" in the
  // question of its text section.
  assert.doesNotMatch(panel, /tagsNote|separate classification/);
  assert.match(panel, /`What is the plan for \$\{edition\}\?`/);
  const entity = read("src/components/system-orgs/EntityPanel.tsx");
  assert.match(entity, /highlightsSource\.attribution/);
});

test("round 2: a note behind the source icon (no citation)", () => {
  const html = renderToStaticMarkup(
    createElement(SourceCitation, {
      label: "About these tags",
      note: "A separate classification, not in the budget.",
    }),
  );
  assert.match(html, /aria-label="About these tags"/);
  assert.match(html, /aria-expanded="false"/);
  assert.match(
    html,
    /hidden=""[^>]*><span class="citeLine"><span>A separate classification, not in the budget\.<\/span><\/span>/,
  );
  assert.doesNotMatch(html, /Show original/);
  assert.throws(() => renderToStaticMarkup(createElement(SourceCitation, {})));
  // A note has no original text: fail loudly instead of ignoring it.
  assert.throws(() =>
    renderToStaticMarkup(
      createElement(SourceCitation, {
        note: "x",
        original: [{ role: "paragraph", raw: "y" }],
      }),
    ),
  );
});

test("r10: organizations panel, two names, official name as meta, sister sites last", () => {
  const entity = read("src/components/system-orgs/EntityPanel.tsx");
  // Review R1 #3: the official name is plain meta text in the header, not
  // behind an icon.
  assert.doesNotMatch(entity, /SourceCitation/);
  assert.match(entity, /className=\{styles\.panelOfficial\}/);
  // Sister sites: the last section, after the results.
  const body = entity.slice(entity.indexOf("<PanelSections>"));
  assert.ok(body.indexOf("<Elsewhere") > body.indexOf("<ResultsSection"));
});

const { planMark, isPlanFormat, oictWhereText } = await moduleAt(
  "src/components/variants/shared/card/describe.ts",
);

test("round 2: plan formats get the plan mark, performance formats do not", () => {
  for (const kind of [
    "proposed_plan",
    "planned_results",
    "response_expected",
  ]) {
    assert.ok(isPlanFormat(kind), kind);
    assert.equal(planMark(kind, 2027), "Plan for 2027");
  }
  for (const kind of [
    "performance",
    "performance_and_target",
    "response_provided",
    undefined,
    null,
  ]) {
    assert.equal(isPlanFormat(kind), false, String(kind));
    assert.equal(planMark(kind, 2027), null, String(kind));
  }
});

test("r11: no tags note on the card; the tooltip names the places only", () => {
  assert.equal(oictWhereText({ kind: "global" }), null);
  assert.equal(
    oictWhereText({ kind: "places", names: ["Benin", "Togo"] }),
    "Benin; Togo",
  );
  const describe = read("src/components/variants/shared/card/describe.ts");
  assert.doesNotMatch(describe, /separate classification/);
});

const { officialNameIfDifferent } = await moduleAt(
  "src/components/system-orgs/names.ts",
);

test("round 2: the official name only when it says more (N1)", () => {
  assert.equal(
    officialNameIfDifferent(
      "Joint United Nations Programme on HIV and AIDS",
      "Joint UN Programme on HIV/AIDS",
      "UNAIDS",
    ),
    undefined,
  );
  assert.equal(
    officialNameIfDifferent(
      "Office of the United Nations High Commissioner for Refugees",
      "UN Refugee Agency",
      "UNHCR",
    ),
    "Office of the United Nations High Commissioner for Refugees",
  );
  assert.equal(
    officialNameIfDifferent(
      "United Nations Office for Project Services",
      "UN Office for Project Services",
      "UNOPS",
    ),
    undefined,
  );
  assert.equal(
    officialNameIfDifferent(
      "UN Secretariat",
      "Departments and offices",
      "UN Secretariat",
    ),
    undefined,
  );
});

// r10 (8 Dec 2026): the country box of the default views has no money and
// no SDG breakdown (UN INFO owns that content); the page says
// "expenditure", never "spending" or "spent", in what readers see.
test("r10: the country box shows no money; the country page says expenditure", () => {
  const gateway = read("src/components/country-teams/CountryGateway.tsx");
  for (const file of [
    "src/components/country-teams/CountryGateway.tsx",
    "src/components/country-teams/CountryPanel.tsx",
    "src/components/country-teams/useCountryPlan.ts",
  ])
    for (const pattern of [/FundingBar/, /money\(/, /SdgMix/, /CountryMoney/])
      assert.doesNotMatch(read(file), pattern, file);
  assert.match(gateway, /links\.uninfoOverview/);
  // The words readers see: JSX text and string or template literals (not
  // code names such as `spendingOf` or `resources.spent`).
  const userText = (file) => {
    const source = ts.createSourceFile(
      file,
      read(file),
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX,
    );
    const words = [];
    const visit = (node) => {
      if (
        ts.isJsxText(node) ||
        ts.isStringLiteral(node) ||
        ts.isNoSubstitutionTemplateLiteral(node) ||
        ts.isTemplateHead(node) ||
        ts.isTemplateMiddle(node) ||
        ts.isTemplateTail(node)
      )
        words.push(node.text);
      ts.forEachChild(node, visit);
    };
    visit(source);
    return words.join("\n");
  };
  for (const file of [
    "src/components/CountryResultsFrameworks.tsx",
    "src/components/country-teams/CountryMap.tsx",
    "src/components/country-teams/CountryIntro.tsx",
    "src/components/country-teams/CountryDossier.tsx",
    "src/components/country-teams/CountryGateway.tsx",
    "src/components/country-teams/CountryPanel.tsx",
    "src/app/system/country-teams/page.tsx",
  ])
    assert.doesNotMatch(userText(file), /\b(spent|spending|spend)\b/i, file);
});

// Owner rule (8 Dec 2026, corrected the same day): no thick coloured
// border on one side of an element with a border radius, so that the
// colour runs along and tapers around the rounded corner (the "AI slop"
// card). A flat bar that does not bend is fine: a ::before/::after bar, a
// background band, or a one-side border whose corners on that side are
// square. Hairlines (under 2px) are fine. As far as a regex can tell
// (lengths in px, rem or em; 2px = 0.125rem):
// - a class list (a whole className={…}, cn(…) or clsx(…) expression, all
//   its strings together) with `border-{t,r,b,l,s,e,x,y}-N` of 2px or more
//   and a `rounded…` class on a corner of that side;
// - a CSS rule (all rules with the same selector together) with a
//   one-side border or a one-side inset shadow of 2px or more and a
//   non-zero radius on a corner of that side;
// - an inline style={{…}} with borderTop/Left/… of 2px or more and a
//   borderRadius.
// Limit (on purpose): a radius in a different selector (the parent,
// :first-child, :hover) is not seen; the owner keeps the Finder selection
// mark (an inset shadow on .segment[aria-pressed], radius on :first-child).
// Logical sides are read as left-to-right.
// SourceOverlay (a dev tool) is exempt.
const lengthPx = (value) => {
  const match = /^(-?\d*\.?\d+)(px|rem|em)$/.exec(value.trim());
  if (!match) return null;
  return Number(match[1]) * (match[2] === "px" ? 1 : 16);
};
const atLeast2 = (value) => Math.abs(lengthPx(value) ?? 0) >= 2;
/** The corners (tl, tr, br, bl) that touch each side. */
const sideCorners = {
  t: ["tl", "tr"],
  r: ["tr", "br"],
  b: ["br", "bl"],
  l: ["tl", "bl"],
  s: ["tl", "bl"],
  e: ["tr", "br"],
  x: ["tl", "tr", "br", "bl"],
  y: ["tl", "tr", "br", "bl"],
  ss: ["tl"],
  se: ["tr"],
  ee: ["br"],
  es: ["bl"],
  tl: ["tl"],
  tr: ["tr"],
  br: ["br"],
  bl: ["bl"],
  all: ["tl", "tr", "br", "bl"],
};
const touches = (side, corners) =>
  sideCorners[side].some((corner) => corners.has(corner));
/** The text of each className={…} / className="…" / cn(…) / clsx(…)
 * expression, with balanced brackets. */
function classExpressions(text) {
  const found = [];
  const start = /className=(?=["'{`])|\b(?:cn|clsx|cva)\(/g;
  let covered = 0;
  for (const match of text.matchAll(start)) {
    // A cn(…) inside a className={…} that was read already.
    if (match.index < covered) continue;
    let index = match.index + match[0].length;
    const open = match[0].endsWith("(") ? "(" : text[index];
    if (open === '"' || open === "'") {
      const end = text.indexOf(open, index + 1);
      found.push(text.slice(index, end + 1));
      covered = end + 1;
      continue;
    }
    const close = open === "(" ? ")" : open === "{" ? "}" : "`";
    if (open !== "(") index += 1;
    let depth = 1;
    let cursor = index;
    for (; cursor < text.length && depth > 0; cursor += 1) {
      if (text[cursor] === open && open !== "`") depth += 1;
      else if (text[cursor] === close) depth -= 1;
    }
    found.push(text.slice(index, cursor));
    covered = cursor;
  }
  return found;
}
/** The same, for style={{…}} objects. */
function styleObjects(text) {
  return [...text.matchAll(/style=\{\{/g)].map((match) => {
    let depth = 2;
    let cursor = match.index + match[0].length;
    for (; cursor < text.length && depth > 0; cursor += 1) {
      if (text[cursor] === "{") depth += 1;
      else if (text[cursor] === "}") depth -= 1;
    }
    return text.slice(match.index, cursor);
  });
}
/** Corners with a non-zero radius in a CSS declaration block. */
function cssCorners(body) {
  const corners = new Set();
  const zero = (value) => /^0(?:px|r?em|%)?$/.test(value.trim());
  for (const [, value] of body.matchAll(
    /(?:^|[\s;])border-radius:\s*([^;]+)/g,
  )) {
    const parts = value.split("/")[0].trim().split(/\s+/);
    const [a, b = a, c = a, d = b] = parts;
    [a, b, c, d].forEach((part, index) => {
      const corner = ["tl", "tr", "br", "bl"][index];
      if (zero(part)) corners.delete(corner);
      else corners.add(corner);
    });
  }
  const longhands = {
    "top-left": "tl",
    "top-right": "tr",
    "bottom-right": "br",
    "bottom-left": "bl",
    "start-start": "tl",
    "start-end": "tr",
    "end-end": "br",
    "end-start": "bl",
  };
  for (const [, name, value] of body.matchAll(
    /border-([a-z]+-[a-z]+)-radius:\s*([^;]+)/g,
  )) {
    const corner = longhands[name];
    if (!corner) continue;
    if (zero(value)) corners.delete(corner);
    else corners.add(corner);
  }
  return corners;
}
const cssSides = {
  top: "t",
  right: "r",
  bottom: "b",
  left: "l",
  "inline-start": "s",
  "inline-end": "e",
  "block-start": "t",
  "block-end": "b",
  inline: "x",
  block: "y",
};
const sideRadiusRules = {
  classList: (text) =>
    classExpressions(text)
      .map((expression) =>
        [...expression.matchAll(/["'`]([^"'`]*)["'`]/g)]
          .map((match) => match[1])
          .join(" "),
      )
      .filter((list) => {
        const corners = new Set();
        const sides = [];
        for (const token of list.split(/\s+/)) {
          const bare = token.replace(/^(?:[a-z0-9-]+:)+/, "");
          const round =
            /^rounded(?:-(ss|se|ee|es|tl|tr|br|bl|t|r|b|l|s|e))?(?:-(.+))?$/.exec(
              bare,
            );
          if (round) {
            const value = round[2] ?? "";
            const none = /^(?:none|\[0(?:px|rem)?\])$/.test(value);
            for (const corner of sideCorners[round[1] ?? "all"]) {
              // A variant (hover:, sm:) may only add a radius.
              if (!none) corners.add(corner);
              else if (bare === token) corners.delete(corner);
            }
            continue;
          }
          const border = /^border-([trblsexy])-(?:(\d+)|\[([^\]]+)\])$/.exec(
            bare,
          );
          if (!border) continue;
          const thick = border[2]
            ? Number(border[2]) >= 2
            : atLeast2(border[3]);
          if (thick) sides.push(border[1]);
        }
        return sides.some((side) => touches(side, corners));
      }),
  inlineStyle: (text) =>
    styleObjects(text).filter((style) => {
      const radius = /borderRadius:\s*(["'`]?)([^,}\n]+)\1/.exec(style);
      if (!radius) return false;
      const corners = cssCorners(`border-radius: ${radius[2]};`);
      return [
        ...style.matchAll(
          /border(Top|Right|Bottom|Left|InlineStart|InlineEnd)(?:Width)?:\s*["'`]?([\d.]+(?:px|r?em))/g,
        ),
      ].some((match) => {
        const side = {
          Top: "t",
          Right: "r",
          Bottom: "b",
          Left: "l",
          InlineStart: "s",
          InlineEnd: "e",
        }[match[1]];
        return atLeast2(match[2]) && touches(side, corners);
      });
    }),
  css: (text) => {
    // One body per single selector (a selector list is split).
    const bodies = new Map();
    for (const [, list, body] of text
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      for (const one of list.split(",")) {
        const key = one.trim().replace(/\s+/g, " ");
        bodies.set(key, `${bodies.get(key) ?? ""};${body}`);
      }
    }
    const found = [];
    const length = String.raw`(-?\d*\.?\d+(?:px|r?em))`;
    const offset = String.raw`(-?\d*\.?\d+(?:px|r?em)|0)`;
    for (const [selector, body] of bodies) {
      const corners = cssCorners(body);
      if (corners.size === 0) continue;
      const sides = [];
      for (const [, name, value] of body.matchAll(
        new RegExp(
          String.raw`(?:^|[\s;])border-(top|right|bottom|left|inline-start|inline-end|block-start|block-end|inline|block)(?:-width)?:\s*${length}`,
          "g",
        ),
      ))
        if (atLeast2(value)) sides.push(cssSides[name]);
      // inset x y 0 [0] colour: a one-side inset shadow draws like a border.
      for (const [, x, y] of body.matchAll(
        new RegExp(
          String.raw`inset\s+${offset}\s+${offset}\s+0(?:px)?(?:\s+0(?:px)?)?\s`,
          "g",
        ),
      )) {
        const [dx, dy] = [lengthPx(x), lengthPx(y)];
        if (Math.abs(dx) >= 2) sides.push(dx > 0 ? "l" : "r");
        if (Math.abs(dy) >= 2) sides.push(dy > 0 ? "t" : "b");
      }
      if (sides.some((side) => touches(side, corners))) found.push(selector);
    }
    return found;
  },
};

test("owner rule: the guard catches a thick one-side border on a rounded element", () => {
  const classHits = (source) => sideRadiusRules.classList(source).length;
  // Fails: a one-side border of 2px or more, and a radius on that side.
  for (const source of [
    `<p className="rounded-[var(--radius-card)] border-t-[3px] border-[var(--data-navy)]" />`,
    `<p className="rounded-xl border-l-4 border-(--area)" />`,
    `<p className="rounded-lg border-s-2 border-red-500" />`,
    `<p className="rounded-xl border-t-[0.25rem] border-red-500" />`,
    `<p className="rounded-t-xl border-t-4 border-red-500" />`,
    `<p className="rounded-xl border-b-2 border-red-500" />`,
    // cn() with the radius and the border in separate strings.
    `<p className={cn("rounded-2xl bg-white", open && "border-r-4 border-(--area)")} />`,
  ])
    assert.equal(classHits(source), 1, source);
  // Passes: square corners on that side, a hairline, no radius, a bar.
  for (const source of [
    `<p className="rounded-b-xl border-t-4 border-(--area)" />`,
    `<p className="rounded-xl rounded-t-none border-t-4 border-(--area)" />`,
    `<p className="rounded-r-xl border-l-4 border-(--area)" />`,
    `<p className="rounded-xl border border-t-0" />`,
    `<p className="rounded-xl border-l border-(--area)" />`,
    `<section className="border-s-2 border-un-blue-surface" />`,
    `<p className="relative overflow-hidden rounded-xl before:absolute before:inset-x-0 before:top-0 before:h-1 before:bg-(--area)" />`,
  ])
    assert.equal(classHits(source), 0, source);

  const cssHits = (source) => sideRadiusRules.css(source).length;
  for (const source of [
    `.card { border-radius: 1rem; border-left: 4px solid var(--area); }`,
    `.box { border-radius: 8px; border-top: 0.25rem solid red; }`,
    `.box { border-radius: 8px; border-inline-start: 3px solid red; }`,
    `.tab { border-radius: 12px 12px 0 0; border-top: 4px solid red; }`,
    // The radius and the border in two rules of the same selector.
    `.card { border-radius: 1rem; }\n.card { border-bottom-width: 3px; }`,
    `.card { border-start-start-radius: 1rem; border-left: 4px solid red; }`,
    `.card { border-radius: 1rem; box-shadow: inset 4px 0 0 var(--area); }`,
  ])
    assert.equal(cssHits(source), 1, source);
  for (const source of [
    // Square corners on the bordered side.
    `.header { border-top: 4px solid var(--area); border-radius: 0 0 24px 24px; }`,
    `.side { border-left: 4px solid red; border-radius: 0 1rem 1rem 0; }`,
    // No radius, a hairline, a bar, a band, a ring.
    `.header { border-top: 4px solid var(--panel-color); }`,
    `.a { border-radius: 1rem; border-top: 1px solid #eee; }`,
    `.card { border-radius: 1rem; overflow: hidden; }\n.card::before { content: ""; position: absolute; inset: 0 0 auto; height: 4px; background: var(--area); }`,
    `.tile { border-radius: 14px; background: linear-gradient(red, red) top / 100% 6px no-repeat, white; }`,
    `.c { border: 2px solid #ddd; border-radius: 8px; }`,
    `.ring { border-radius: 8px; box-shadow: inset 0 0 0 2px var(--foreground); }`,
    `.d::before { content: ""; width: 0.5rem; height: 0.5rem; border-radius: 999px; }`,
    // The radius in another selector is not seen: the Finder selection
    // mark (owner decision, 8 Dec 2026, keep it) passes.
    `.segment:first-child { border-end-start-radius: 0.75rem; }\n.segment[aria-pressed="true"] { box-shadow: inset 0 -4px 0 white; }`,
  ])
    assert.equal(cssHits(source), 0, source);

  const styleHits = (source) => sideRadiusRules.inlineStyle(source).length;
  assert.equal(
    styleHits(`style={{ borderLeft: "4px solid red", borderRadius: 12 }}`),
    1,
  );
  assert.equal(
    styleHits(
      `style={{ borderTop: "0.25rem solid red", borderRadius: "0 0 8px 8px" }}`,
    ),
    0,
  );
  assert.equal(styleHits(`style={{ borderTop: "4px solid red" }}`), 0);
});

test("owner rule: no thick one-side border on a rounded element in src", () => {
  const { readdirSync } = require("node:fs");
  const files = readdirSync("src", { recursive: true })
    .map((file) => `src/${file}`)
    .filter((file) => /\.(?:tsx?|css)$/.test(file))
    .filter((file) => !file.endsWith("sources/SourceOverlay.tsx"));
  assert.ok(files.length > 100);
  const found = files.flatMap((file) => {
    const text = read(file);
    const hits = file.endsWith(".css")
      ? sideRadiusRules.css(text)
      : [
          ...sideRadiusRules.classList(text),
          ...sideRadiusRules.inlineStyle(text),
        ];
    return hits.map((hit) => `${file}: ${hit.slice(0, 120)}`);
  });
  assert.deepEqual(found, []);
});

test("Organizations: largest expenditure first in a type and in a Goal (owner, 8 Dec 2026)", async () => {
  const { groupsByLens } = await moduleAt(
    "src/components/system-orgs/model.ts",
  );
  for (const group of groupsByLens.system) {
    const amounts = group.members.map((entity) => entity.spending);
    assert.deepEqual(
      amounts,
      [...amounts].sort((a, b) => b - a),
      group.id,
    );
  }
  for (const group of groupsByLens.goal) {
    const key = String(group.goal.number);
    const amounts = group.members.map((entity) => entity.sdgSpending[key]);
    assert.deepEqual(
      amounts,
      [...amounts].sort((a, b) => b - a),
      group.id,
    );
  }
  // No amounts on the cards; the order is said plainly.
  assert.doesNotMatch(
    read("src/components/system-orgs/EntityCard.tsx"),
    /money\(|spending/,
  );
  assert.match(
    read("src/components/system-orgs/OrganizationsExplorer.tsx"),
    /largest expenditure first/,
  );
});

test("Organizations cards (owner, 10 Dec 2026): browse only, quiet stepper, one colour", async () => {
  const { existsSync } = require("node:fs");
  // No "Rotating results" version.
  assert.equal(existsSync("src/components/system-orgs/Rotation.tsx"), false);
  const switcher = read("src/components/system-orgs/OrganizationsSwitcher.tsx");
  assert.match(
    switcher,
    /export type CardVersion = "none" \| "one" \| "browse";/,
  );
  assert.doesNotMatch(switcher, /id: "live"|label: "Rotating results"/);
  const explorer = read("src/components/system-orgs/OrganizationsExplorer.tsx");
  assert.doesNotMatch(explorer, /Rotation|RotatingIf/);
  // The carousel knows the leaving slide and the direction; nothing
  // moves before the first step.
  const { slideStep, firstSlide } = await moduleAt(
    "src/components/system-orgs/slides.ts",
  );
  assert.equal(firstSlide.from, null);
  assert.deepEqual(slideStep(firstSlide, 1, 3), {
    index: 1,
    from: 0,
    dir: "next",
  });
  assert.deepEqual(slideStep(firstSlide, -1, 3), {
    index: 2,
    from: 0,
    dir: "prev",
  });
  const css = read("src/components/system-orgs/orgs.module.css");
  assert.match(css, /\.slides \{[^}]*overflow: clip;[^}]*mask-image/);
  // A horizontal slide that fits the ‹ › buttons (next: out to the left,
  // in from the right), with side mask bands; Safari has no
  // overflow-clip-margin.
  assert.match(css, /mask-image: linear-gradient\(\s*to right/);
  assert.match(css, /padding-inline: 0\.5rem;\s*margin-inline: -0\.5rem;/);
  assert.match(
    css,
    /@keyframes slideIn \{[^}]*translateX\(calc\(var\(--slide-shift\) \* var\(--slide-sign\)\)\)/,
  );
  assert.match(
    css,
    /@keyframes slideOut \{[\s\S]*?translateX\(calc\(var\(--slide-shift\) \* var\(--slide-sign\) \* -1\)\)/,
  );
  assert.doesNotMatch(css, /overflow-clip-margin:/);
  assert.match(
    css,
    /prefers-reduced-motion: reduce\) \{\s*\.slides\[data-dir\] \.slide\[data-current\],\s*\.slides\[data-dir\] \.slide\[data-leaving\] \{\s*animation: none;/,
  );
  // Transform and opacity only: no height, top or margin in the keyframes.
  for (const frames of css.match(/@keyframes slide\w+ \{[\s\S]*?\n\}/g))
    assert.doesNotMatch(frames, /height|top|margin|width/);
  // Quiet stepper: ghost chevrons (no white circle, no shadow) round a
  // small counter; no dots, no rotation bar.
  const button = css.match(/\n\.slideButton \{[^}]*\}/)[0];
  assert.doesNotMatch(button, /background:|box-shadow/);
  assert.match(css, /\.counter \{/);
  assert.doesNotMatch(css, /\.dots? \{|rotation|data-by|data-live/);
  // One colour: the frame and the monogram take the warm grey of the
  // report pills, no Goal tint on the card.
  const rule = (name) => css.match(new RegExp(`\\n\\.${name} \\{[^}]*\\}`))[0];
  for (const name of ["frame", "monogram", "docPill"])
    assert.match(rule(name), /var\(--surface-warm-strong\)/, name);
  const card = read("src/components/system-orgs/EntityCard.tsx");
  assert.doesNotMatch(card, /toneStyle|entityColor|useRotatingCard/);
  assert.match(card, /\{index \+ 1\} \/ \{count\}/);
  assert.match(card, /aria-live="polite"/);
  assert.match(
    card,
    /data-dir=\{slide\.from === null \? undefined : slide\.dir\}/,
  );
  // "More results" (not "See more": user feedback, 11 Dec 2026; no count;
  // owner, 10 Dec 2026: the results we show may
  // not be all): a real button that opens the panel at its results, in
  // both versions; its name says what opens.
  assert.match(card, /`More results from \$\{title\}`/);
  assert.doesNotMatch(card, /`All \$\{count\} results`|"Details"/);
  assert.match(card, /onOpen\(entity, empty \? undefined : "results"\)/);
  assert.match(card, /`About \$\{title\}`/);
  assert.doesNotMatch(card, /tabIndex=\{-1\}/);
  // Review V-impl1: the cue shows only over the card's open area (not
  // over a pill or a chevron); 2024 placeholder cards have "More results" too.
  assert.match(css, /\.card:has\(\.cardOpen:hover\) \.frameMore \{/);
  assert.doesNotMatch(css, /\.card:hover \.frameMore/);
  assert.equal(
    card.match(/<div className=\{styles\.frameFoot\}>\{all\}<\/div>/g).length,
    3,
  );
  assert.doesNotMatch(css, /\.frame\[data-placeholder\] \{/);
});

test("Goal tiles on the Organizations page are small square filters; five Ps in two rows", () => {
  const tiles = read("src/components/goals/GoalTiles.tsx");
  assert.match(
    tiles,
    /const compact = byPillar \|\| props\.compact \|\| undefined;/,
  );
  assert.match(
    read("src/components/system-orgs/OrganizationsExplorer.tsx"),
    /byPillar=\{byPillar\}\s*compact/,
  );
  const css = read("src/components/goals/goals.module.css");
  // From 640px the five Ps are one grid of 10 columns (two rows).
  assert.match(
    css,
    /@media \(min-width: 640px\) \{\s*\.pillars \{\s*display: grid;\s*grid-template-columns: repeat\(10, minmax\(0, 5\.25rem\)\);/,
  );
  // Compact tiles are squares (owner, 10 Dec 2026) and stay small: at
  // most 84px wide, flat or by the five Ps.
  assert.match(
    css,
    /\.grid\[data-compact\] \{\s*display: grid;\s*grid-template-columns: repeat\(10, minmax\(0, 5\.25rem\)\);/,
  );
  assert.match(css, /\[data-compact\] \.tile \{[^}]*aspect-ratio: 1 \/ 1;/);
  assert.doesNotMatch(css, /aspect-ratio: auto/);
  // Names only where 12px fits (from 1024px); no smaller type in the
  // compact tiles; below that, a caption names the Goal.
  const compactCss = css.slice(
    css.indexOf("/* Compact tiles"),
    css.indexOf("/* Small squares"),
  );
  for (const size of compactCss.matchAll(/font-size: ([\d.]+)rem/g))
    assert.ok(Number(size[1]) >= 0.75, size[0]);
  const explorer = read("src/components/system-orgs/OrganizationsExplorer.tsx");
  assert.match(explorer, /<GoalCaption selected=\{goalNumber\}>/);
  assert.match(tiles, /data-goal=\{goal\.number\}/);
  // The home page keeps its squares (no compact there).
  assert.doesNotMatch(
    read("src/components/home/HomeSystemBand.tsx"),
    /compact|byPillar/,
  );
});

test("owner rule (10 Dec 2026): no all-caps headings or labels in src", () => {
  const { readdirSync } = require("node:fs");
  const files = readdirSync("src", { recursive: true })
    .map((file) => `src/${file}`)
    .filter((file) => /\.(?:tsx?|css)$/.test(file));
  assert.ok(files.length > 100);
  const found = files.flatMap((file) =>
    read(file)
      // Comments may name the rule: blank them, keep the line numbers.
      .replace(/\/\*[\s\S]*?\*\/|(?<!:)\/\/.*$/gm, (comment) =>
        comment.replace(/[^\n]/g, " "),
      )
      .split("\n")
      .map((line, index) => ({ line, at: `${file}:${index + 1}` }))
      .filter(({ line }) =>
        /(?<![\w-])uppercase(?![\w-])|text-transform:\s*uppercase|tracking-widest|font-variant(?:-caps)?:\s*(?:all-)?small-caps/.test(
          line,
        ),
      )
      .map(({ at }) => at),
  );
  // The one allowed rule: the card title's ::first-letter (a first letter
  // set in capitals is sentence case, not all caps).
  assert.deepEqual(found, [
    "src/components/variants/shared/card/card.module.css:162",
  ]);
  assert.match(
    read("src/components/variants/shared/card/card.module.css"),
    /\.title::first-letter \{\s+text-transform: uppercase;/,
  );
});

test("Further resources is a sentence-case section title, as on mandates.un.org", () => {
  const css = read("src/components/site/site.module.css");
  const rule = css.match(/\.resourcesTitle \{([^}]*)\}/)[1];
  assert.match(rule, /font-size: var\(--type-section\)/);
  assert.match(rule, /font-weight: 700/);
  assert.doesNotMatch(rule, /uppercase|letter-spacing: 0\.\d/);
});

test("home header: the sister-site title only (owner, 10 Dec 2026); no ?home= switch", async () => {
  const { siteSwitches, retiredSwitchParams } =
    await import("../src/components/site/header-version.ts");
  assert.ok(!siteSwitches.some((choice) => choice.param === "home"));
  assert.ok(retiredSwitchParams.includes("home"));
  assert.doesNotMatch(
    read("src/components/site/HeaderVersion.tsx"),
    /homeScript|homeSwitch/,
  );
  // The home bar has no switches (Sources toggle only).
  const page = read("src/app/page.tsx");
  assert.doesNotMatch(page, /switches=/);
  assert.match(page, /<div className=\{styles\.homePage\}>/);
  assert.match(
    read("src/components/variants/ResultsPrototypeBar.tsx"),
    /const switches = \["panel"\] as const;/,
  );
  assert.match(
    read("src/components/prototype/PrototypeBar.tsx"),
    /const noSwitches: readonly SiteSwitchParam\[\] = \[\];/,
  );
  // One h1 (the pageTitle tier of @un-eosg/ui: 36/40, 700, tight; 30/36
  // on phones) and the intro once, under the title.
  const hero = read("src/components/home/HomeHero.tsx");
  assert.equal(hero.match(/<h1\b/g).length, 1);
  assert.match(
    hero,
    /className="max-w-5xl text-3xl font-bold tracking-tight text-balance md:text-4xl"/,
  );
  assert.equal(hero.match(/\{intro\}/g).length, 1);
  assert.doesNotMatch(hero, /sisterOnly|largeOnly|DisplayTitle/);
  const css = read("src/components/home/home.module.css");
  // No version or specificity overrides left; section titles are 24px.
  assert.doesNotMatch(
    css,
    /data-home|sisterOnly|largeOnly|html:root|homeTitle/,
  );
  assert.match(css, /\.homePage \{\s+--type-section: 1\.5rem;/);
  // One weight per h2: no light parts.
  assert.doesNotMatch(
    read("src/components/home/HomeSystemBand.tsx"),
    /font-light/,
  );
  assert.doesNotMatch(read("src/components/home/HomeShortcuts.tsx"), /light=/);
});
