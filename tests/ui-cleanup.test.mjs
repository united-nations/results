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
const { ResultItem, cardResult, cardStatementMax, cumulativeNote, periodText } =
  await moduleAt("src/components/system-orgs/ResultItem.tsx");

const read = (file) => readFileSync(file, "utf8");
/** Text of the markup outside elements with the `hidden` attribute. */
const visibleText = (html) =>
  html
    .replace(/<div [^>]*hidden=""[^>]*>[\s\S]*?<\/div>\s*<\/div>/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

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

test("UN System results: cards show only the sentence; panels one sentence and a Details button", () => {
  const shared = { ...systemResult, attribution: "supported" };
  const card = renderToStaticMarkup(
    createElement(ResultItem, { result: shared, card: true }),
  );
  assert.match(card, /Vaccinated 2 million children\./);
  // (The Sources overlay data attributes may name the page.)
  assert.doesNotMatch(
    visibleText(card),
    /p\. 12|page|2024–25|Quote|With partners|Details/,
  );
  assert.doesNotMatch(card, /href=|<blockquote|<button/);

  const panel = renderToStaticMarkup(
    createElement(ResultItem, { result: shared }),
  );
  // One toggle, closed, that controls the hidden details.
  const button = panel.match(/<button ([^>]*)>/)[1];
  assert.match(button, /aria-expanded="false"/);
  const controls = button.match(/aria-controls="([^"]+)"/)[1];
  assert.match(
    panel,
    new RegExp(`<div id="${controls.replace(/[:]/g, "\\$&")}"[^>]*hidden=""`),
  );
  // Default view: the sentence and the visible "Details" button only;
  // tags, period, quote and link wait in the details.
  assert.equal(
    visibleText(panel.replace(/<span class="sr-only">[^<]*<\/span>/g, "")),
    "Vaccinated 2 million children. Details",
  );
  // The details: period and credit explained, the quote, a link that
  // opens the report at the page (the number read to screen readers only).
  assert.match(panel, /<dt[^>]*>Period<\/dt>/);
  assert.match(
    panel,
    /2024–25<\/span>\. The figure is not for the calendar year 2025 alone\./,
  );
  assert.match(
    panel,
    /<dt[^>]*>With partners<\/dt><dd>The organization achieved this together/,
  );
  assert.match(panel, /<blockquote[^>]*>“We vaccinated two million/);
  assert.match(panel, /href="https:\/\/example\.org\/report\.pdf#page=12"/);
  assert.match(panel, />Open the report at this page</);
  assert.doesNotMatch(panel, /Read more/);
  assert.match(
    panel,
    /<span class="sr-only"> \(report, page 12, opens in new tab\)<\/span>/,
  );

  // A direct 2025 result has no facts list in its details.
  const plain = renderToStaticMarkup(
    createElement(ResultItem, {
      result: { ...systemResult, periodLabel: null },
    }),
  );
  assert.doesNotMatch(plain, /<dl/);

  // No page link on the report's server: the report itself.
  const noLink = renderToStaticMarkup(
    createElement(ResultItem, {
      result: { ...systemResult, pageLink: false },
    }),
  );
  assert.match(noLink, /href="https:\/\/example\.org\/report\.pdf"/);
  assert.match(noLink, /the result is on page 12/);
  assert.match(noLink, />Open the report</);
});

test("UN System results: the details explain a period from the result's data", () => {
  const several = {
    ...systemResult,
    periodLabel: "Several years",
    flags: ["cumulative_multi_year"],
    metrics: [{ period: "programme to date", cumulative: true }],
  };
  assert.equal(
    periodText(several),
    `${cumulativeNote} The report gives the period as: programme to date.`,
  );
  assert.equal(
    periodText({ ...several, metrics: [{ period: "not stated" }] }),
    `${cumulativeNote} The report does not state the exact period.`,
  );
  assert.equal(
    periodText(systemResult),
    "The figure is not for the calendar year 2025 alone.",
  );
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
      /panelOfficial/,
    ],
  };
  for (const [file, patterns] of Object.entries(gone)) {
    const text = read(file);
    for (const pattern of patterns)
      assert.doesNotMatch(text, pattern, `${file}: ${pattern}`);
  }
  // What stays: the meeting note (it changes how a figure reads), the
  // shared-text note of Section 23, the link to the budget page, the
  // contribution targets, the tag fact behind the icon, the credit.
  const deliverables = read(
    "src/components/deliverable-variants/d1-numbers/View.tsx",
  );
  assert.match(deliverables, /One meeting can be counted twice/);
  const panel = read(
    "src/components/variants/shared/card/ResultDetailPanel.tsx",
  );
  assert.match(panel, /The budget reports this result in one text with/);
  assert.match(panel, /Open in the budget document/);
  assert.match(panel, /\{target\.resultTitle\}/);
  assert.match(panel, /note=\{tagsNote\}/);
  assert.match(panel, /\{plan && <Eyebrow as="div">\{plan\}<\/Eyebrow>\}/);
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

test("round 2: organizations panel, two names and the sister sites at the end", () => {
  const entity = read("src/components/system-orgs/EntityPanel.tsx");
  // The official name is no longer a third line in the header.
  assert.doesNotMatch(entity, /<p className=\{styles\.panelOfficial\}>/);
  assert.match(
    entity,
    /<SourceCitation label="Official name" note=\{official\} \/>/,
  );
  // The link text tells screen readers that it opens a new tab.
  assert.match(
    entity,
    /\{link\.label\}\s*<span className="sr-only"> \(opens in a new tab\)<\/span>\s*<\/a>/,
  );
  // Sister sites: one quiet line after the sources, not under "Reports
  // and plans".
  const documents = entity.slice(
    entity.indexOf("function PanelDocuments"),
    entity.indexOf("function PanelSpending"),
  );
  assert.doesNotMatch(documents, /sisterLinks/);
  assert.match(entity, /More on other sites:/);
  const body = entity.slice(entity.indexOf("function PanelBody"));
  assert.ok(
    body.indexOf("<PanelElsewhere") > body.indexOf("Description and logo"),
  );
});

const { planMark, isPlanFormat, tagsNote, oictWhereText } = await moduleAt(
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

test("round 2: one text for the tags note on card and panel", () => {
  assert.equal(oictWhereText({ kind: "global" }), tagsNote);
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
