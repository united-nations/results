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
const { ResultItem } = await moduleAt(
  "src/components/system-orgs/ResultItem.tsx",
);

const read = (file) => readFileSync(file, "utf8");
/** Text of the markup outside elements with the `hidden` attribute. */
const visibleText = (html) =>
  html
    .replace(/<div [^>]*hidden=""[^>]*>[\s\S]*?<\/div>\s*<\/div>/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

test("source icon: one button with a name, the citation hidden but kept", () => {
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
  const button = html.match(/^<div class="cite"><button ([^>]*)>/);
  assert.ok(button, html);
  assert.match(button[1], /type="button"/);
  assert.match(button[1], /aria-label="Source"/);
  assert.match(button[1], /aria-expanded="false"/);
  const controls = button[1].match(/aria-controls="([^"]+)"/)[1];
  // The controlled element holds the citation, the page link and "Show
  // original", and is hidden until the button opens it.
  const details = html.match(
    new RegExp(`<div id="${controls.replace(/[:]/g, "\\$&")}" hidden=""`),
  );
  assert.ok(details, "details hidden: " + html);
  const after = html.slice(details.index);
  assert.match(after, /A\/81\/6 \(Sect\. 30\), paras 30\.49–30\.50, p\./);
  assert.match(after, /href="[^"]*#page=15"/);
  assert.match(after, /Show original/);
  // Nothing of the citation shows before the button is used.
  assert.equal(visibleText(html), "");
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

test("chart values: hover tooltips, and one keyboard stop in the panel", () => {
  const plain = renderToStaticMarkup(
    createElement(FigureChart, { figure, edition: 2027 }),
  );
  // Card: hidden from assistive technology (an sr-only text says it),
  // not focusable, a tooltip on every point.
  assert.match(plain, /^<span class="chart"[^>]*aria-hidden="true"/);
  assert.doesNotMatch(plain, /tabindex/);
  const tips = [...plain.matchAll(/<span class="pointTip">([^<]*)<\/span>/g)];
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
  // The line of all values shown on focus and hover.
  assert.match(
    panel,
    new RegExp(`<span class="chartValues" aria-hidden="true">${everyValue}`),
  );

  // The panel's figure block uses the focusable chart and no second,
  // sr-only copy of the values.
  const summary = renderToStaticMarkup(
    createElement(FigureSummary, { figure, edition: 2027, detail: true }),
  );
  assert.match(summary, /role="img"/);
  assert.doesNotMatch(summary, /class="sr-only"/);
});

test("chart CSS: tooltips on hover, all values on focus", () => {
  const css = read("src/components/variants/shared/card/card.module.css");
  assert.match(css, /\.point:hover \.pointTip \{\s*opacity: 1;/);
  assert.match(
    css,
    /\.chart\[data-interactive\]:focus-visible \.chartValues,\s*\.chart\[data-interactive\]:hover \.chartValues \{\s*display: block;/,
  );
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
};

test("UN System results: no page or period on cards; 'Read more' in panels", () => {
  const card = renderToStaticMarkup(
    createElement(ResultItem, { result: systemResult, card: true }),
  );
  assert.match(card, /Vaccinated 2 million children\./);
  // (The Sources overlay data attributes may name the page.)
  assert.doesNotMatch(visibleText(card), /p\. 12|page|2024–25|Quote/);
  assert.doesNotMatch(card, /href=|<blockquote/);

  const panel = renderToStaticMarkup(
    createElement(ResultItem, { result: systemResult }),
  );
  assert.match(panel, /href="https:\/\/example\.org\/report\.pdf#page=12"/);
  assert.match(panel, />Read more</);
  // The page is read to screen readers only, never shown.
  assert.doesNotMatch(
    visibleText(panel.replace(/<span class="sr-only">[^<]*<\/span>/g, "")),
    /p\. 12|page 12/,
  );
  assert.match(
    panel,
    /<span class="sr-only"> \(report, page 12, opens in new tab\)<\/span>/,
  );
  // The quote stays.
  assert.match(panel, /<blockquote[^>]*>“We vaccinated two million/);
  assert.match(panel, /2024–25/);

  // No page link on the report's server: the report itself.
  const noLink = renderToStaticMarkup(
    createElement(ResultItem, {
      result: { ...systemResult, pageLink: false },
    }),
  );
  assert.match(noLink, /href="https:\/\/example\.org\/report\.pdf"/);
  assert.match(noLink, /the result is on page 12/);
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
