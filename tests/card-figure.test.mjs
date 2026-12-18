// Result cards (r10): no small numbers outside a plot; the verdict line
// with the budget's verdict as a label and the printed values, no quote
// and nothing derived from them (D4; T2); no target bar (design review,
// 18 Dec 2026: the verdict says it); the card draws the chart (the owner
// chose "chart" and dropped "plain", 8 Dec 2026). react-dom/server output
// of the real components with the key figure of a real result.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import test from "node:test";
import { moduleAt } from "./moduleAt.mjs";

const require = createRequire(import.meta.url);
const load = (name) => import(pathToFileURL(require.resolve(name)).href);
const { renderToStaticMarkup } = await load("react-dom/server");
const { createElement: h } = await load("react");
const H = await moduleAt("src/lib/result-highlight.ts");
const { targetProgress } = await moduleAt("src/lib/target-progress.ts");
const FigureChartModule = await moduleAt(
  "src/components/variants/shared/card/FigureChart.tsx",
);
const { FigureSummary } = FigureChartModule;
const { VerdictLine } = await moduleAt(
  "src/components/variants/shared/card/TargetBar.tsx",
);
const ppb = JSON.parse(readFileSync("data/ppb-2027.json", "utf8"));
const edition = 2027;

const record = ppb.entities
  .find((entity) => entity.id === "desa")
  .subprogrammes.flatMap((subprogramme) => subprogramme.sections)
  .flatMap((section) => [...section.performance, ...section.planned])
  .find((result) =>
    result.title.startsWith(
      "accelerated achievement of the Sustainable Development Goals through an effective preparatory process",
    ),
  );
const figure = H.resultHighlight(record, "performance", edition);
const progress = targetProgress(record, figure, edition);
const render = (element) => renderToStaticMarkup(element);

test("the example has a 2027 target and a verdict", () => {
  assert.equal(figure.kind, "figure");
  assert.ok(figure.target, "a 2027 target");
  assert.equal(progress.verdict, "exceeded");
});

test("compact card: the number and its label, no caption, no chart", () => {
  const html = render(h(FigureSummary, { figure, edition, size: "sm" }));
  assert.doesNotMatch(html, /class="caption"/);
  assert.doesNotMatch(html, /class="chart"/);
  assert.doesNotMatch(html, /target 2027/i);
});

test("card: the chart of actual and planned values, not interactive", () => {
  const html = render(h(FigureSummary, { figure, edition }));
  assert.match(html, /class="chart"[^>]*aria-hidden="true"/);
  assert.doesNotMatch(html, /tabindex/i);
  assert.doesNotMatch(html, /class="caption"/);
  // The words of the chart for screen readers.
  assert.match(html, /<span class="sr-only">[^<]*2025: 91%/);
});

test("panel: the interactive chart; the caption only where no chart is drawn", () => {
  const html = render(h(FigureSummary, { figure, edition, detail: true }));
  assert.match(html, /role="img"/);
  assert.doesNotMatch(html, /class="caption"/);
});

test("panel chart: values above the dots, years only on the axis; card unchanged", () => {
  const panel = render(h(FigureSummary, { figure, edition, detail: true }));
  assert.match(panel, /data-values="above"/);
  assert.match(panel, /class="valueLabel"[^>]*>91%</);
  assert.doesNotMatch(panel, /class="tickValue"/);
  const card = render(h(FigureSummary, { figure, edition }));
  assert.doesNotMatch(card, /valueLabel|data-values/);
  assert.match(card, /class="tickValue"/);
});

test("verdict line: label, both printed values, no quote, no ratio, no bar", () => {
  const html = render(h(VerdictLine, { progress }));
  assert.match(html, /Target exceeded/);
  assert.match(html, /Planned <strong>90%<\/strong>/);
  assert.match(html, /Actual <strong>91%<\/strong>/);
  assert.match(html, /data-verdict="exceeded"/);
  // No quotation marks and no printed phrase (owner, 8 Dec 2026).
  assert.doesNotMatch(html, /[“”"]Exceeded|planned target of|&quot;E/);
  assert.doesNotMatch(html.replace(/<[^>]+>/g, " "), /[“”]/);
  // Only the two printed values appear as numbers: no share, no gap.
  const numbers = html.replace(/<[^>]+>/g, " ").match(/\d+(?:\.\d+)?/g);
  assert.deepEqual([...new Set(numbers)].sort(), ["90", "91"]);
  assert.doesNotMatch(html, /barTrack|barFill|barTick/);
});

test("under a key figure the verdict does not repeat the 2025 value (V1 #8, #10)", () => {
  const html = render(h(VerdictLine, { progress, valueShown: true }));
  assert.doesNotMatch(html.replace(/<[^>]+>/g, " "), /91/);
  assert.match(html, /Planned <strong>90%<\/strong>/);
});

test("result panel: the verdict line, no target bar", () => {
  const panel = readFileSync(
    "src/components/variants/shared/card/ResultDetailPanel.tsx",
    "utf8",
  );
  assert.match(panel, /<VerdictLine\b/);
  assert.doesNotMatch(panel, /<TargetBar\b/);
});

test("verdict line without figures: the mark and the label only", () => {
  const met = {
    verdict: "met",
    label: "Target met",
    printed: "met the planned target",
    year: 2025,
  };
  const html = render(h(VerdictLine, { progress: met }));
  assert.match(html, /data-verdict="met"/);
  assert.match(
    html,
    /<span class="sr-only">The budget reports: <\/span>Target met<\/span>/,
  );
  assert.doesNotMatch(html, /Planned|Actual|[“”]/);
  // A plan from the words alone: printed as a labelled value.
  const plan = render(
    h(VerdictLine, {
      progress: {
        verdict: "not met",
        label: "Target not met",
        printed: "did not meet the planned target of 350 hours",
        year: 2025,
        planned: "350 hours",
      },
    }),
  );
  assert.match(plan, /Target not met/);
  assert.match(plan, /Planned <strong>350 hours<\/strong>/);
  assert.doesNotMatch(plan, /Actual/);
  // V8 S4: the big number above is of another year: the plan says its year.
  const other = render(
    h(VerdictLine, {
      progress: {
        verdict: "not met",
        label: "Target not met",
        printed: "did not meet the planned target of 500 responses",
        year: 2025,
        planned: "500 responses",
      },
      valueShown: true,
      shownYear: 2024,
    }),
  );
  assert.match(other, /Planned for 2025: <strong>500 responses<\/strong>/);
});

test("lower is better: no arrow up next to a falling value (V8 C3)", () => {
  const base = {
    verdict: "exceeded",
    label: "Target exceeded",
    printed: "exceeded the planned target",
    year: 2025,
  };
  const up = render(h(VerdictLine, { progress: base }));
  const lower = render(
    h(VerdictLine, { progress: { ...base, lowerIsBetter: true } }),
  );
  assert.match(up, /lucide-arrow-up/);
  assert.doesNotMatch(lower, /lucide-arrow-up/);
  assert.match(lower, /lucide-check-check/);
});

test("one card version: no ?card= switch, the card shows the verdict line", () => {
  assert.throws(() =>
    readFileSync("src/components/variants/shared/card/card-version.tsx"),
  );
  const bar = readFileSync(
    "src/components/variants/ResultsPrototypeBar.tsx",
    "utf8",
  );
  assert.doesNotMatch(bar, /CardVersion|cardParam/);
  const card = readFileSync(
    "src/components/variants/shared/card/ResultCard.tsx",
    "utf8",
  );
  assert.doesNotMatch(card, /useCardVersion|<TargetBar\b|cardChart/);
  assert.match(card, /<VerdictLine\s+progress=\{result\.progress\}/);
});

test("qualitative card: no year in front, the text in full (owner, 8 Dec 2026)", () => {
  const card = readFileSync(
    "src/components/variants/shared/card/ResultCard.tsx",
    "utf8",
  );
  // No year label above a statement, and a figure's label puts the year
  // last (V8 M1).
  assert.match(
    card,
    /highlight\?\.kind === "figure" && achievementLabel\(result\)\s*\? `Performance measure · \$\{result\.achievement\?\.year\}`/,
  );
  // The lead ("Target 2027:") only for a planned statement, never "2025:".
  assert.match(
    card,
    /highlight\.type === "planned" && \(\s*<>\s*<span className=\{styles\.statementLead\}>/,
  );
  const css = readFileSync(
    "src/components/variants/shared/card/card.module.css",
    "utf8",
  );
  const rule = (selector) =>
    css.match(
      new RegExp(
        `(?:^|\\n)${selector.replace(/[.[\]"]/g, "\\$&")} \\{([^}]*)\\}`,
      ),
    )?.[1] ?? "";
  assert.match(rule(".statement"), /font-size/);
  assert.doesNotMatch(rule(".statement"), /line-clamp|overflow/);
  assert.doesNotMatch(rule('.card[data-size="lg"] .statement'), /line-clamp/);
  // V8 S3: figure labels and the Section 23 line in full too.
  for (const selector of [
    ".figureLabel",
    '.figure[data-size="lg"] .figureLabel',
    ".cooperation",
  ]) {
    assert.match(rule(selector), /font-size|margin/, selector);
    assert.doesNotMatch(rule(selector), /line-clamp/, selector);
  }
});

test("an earlier-year value names its year after the number (owner, 8 Dec 2026)", () => {
  let earlier = 0;
  for (const entity of ppb.entities)
    for (const section of [
      ...entity.overview,
      ...entity.subprogrammes.flatMap((subprogramme) => subprogramme.sections),
    ])
      for (const kind of ["performance", "planned"])
        for (const result of section[kind]) {
          const shown = H.resultHighlight(result, kind, edition);
          if (shown?.kind !== "figure") continue;
          for (const detail of [false, true]) {
            const text = render(
              h(FigureSummary, { figure: shown, edition, detail }),
            )
              .replace(/<span class="sr-only">.*?<\/span>/g, "")
              .replace(/<[^>]+>/g, " ")
              .replace(/\s+/g, " ")
              .trim();
            // Only "Target 2027:" may stand before the number.
            assert.doesNotMatch(text, /^(?:19|20)\d\d/, text.slice(0, 60));
            if (shown.valueType === "actual" && shown.year < edition - 2) {
              assert.match(
                text,
                /^\$?\d[\d.,]*\s?(?:%|thousand|million|billion)?\s?in (?:19|20)\d\d\b/,
                text.slice(0, 60),
              );
              earlier += 1;
            }
          }
        }
  assert.equal(earlier, 14, "7 figures, card and panel");
});

test("panel draws the key figure's chart wherever it has two years; the card only where the values have a shape", () => {
  const { figureSummaryChart, chartDrawn } = FigureChartModule;
  let flat = 0;
  for (const entity of ppb.entities)
    for (const section of [
      ...entity.overview,
      ...entity.subprogrammes.flatMap((subprogramme) => subprogramme.sections),
    ])
      for (const kind of ["performance", "planned"])
        for (const result of section[kind]) {
          const shown = H.resultHighlight(result, kind, edition);
          if (shown?.kind !== "figure") continue;
          const panel = render(
            h(FigureSummary, { figure: shown, edition, detail: true }),
          );
          const card = render(h(FigureSummary, { figure: shown, edition }));
          const drawn = chartDrawn(shown, edition, true);
          assert.equal(/class="chart"/.test(panel), drawn, shown.label);
          // Where the panel draws no chart, the words carry the values.
          if (!drawn) assert.match(panel, /class="caption"/, shown.label);
          if (drawn && !figureSummaryChart(shown, edition)) {
            flat += 1;
            // The card stays as it was: no chart of the full values.
            assert.doesNotMatch(card, /class="chart"[^>]*aria-hidden/);
          }
        }
  assert.ok(flat > 0, "figures the card leaves undrawn");
});

test("a shared scale: the same value sits lower under a higher domain", () => {
  const { FigureChart } = FigureChartModule;
  const top = (html) =>
    Number(html.match(/class="valueLabel"[^>]*style="top:([\d.]+)%/)[1]);
  const own = render(
    h(FigureChart, { figure, edition, interactive: true, valuesAbove: true }),
  );
  const shared = render(
    h(FigureChart, {
      figure,
      edition,
      interactive: true,
      valuesAbove: true,
      domain: 1000,
    }),
  );
  assert.ok(top(shared) > top(own));
  // A domain under the chart's own values changes nothing.
  const lower = render(
    h(FigureChart, {
      figure,
      edition,
      interactive: true,
      valuesAbove: true,
      domain: 1,
    }),
  );
  assert.equal(top(lower), top(own));
});
