// The panel kit (r10, src/components/look/PanelKit.tsx): question headings
// in <h3>, disclosures as <h3><button aria-expanded aria-controls>, the
// `i` mark opened by click only, and one glyph rule for links (chevron
// inside the site; ArrowUpRight, new tab and "(opens in a new tab)" for
// another site). react-dom/server output of the real components.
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
const kit = await moduleAt("src/components/look/PanelKit.tsx");
const { SourceCitation } = await moduleAt(
  "src/components/variants/shared/card/SourceCitation.tsx",
);
const render = (element) => renderToStaticMarkup(element);

test("PanelSection: a labelled section with an h3 question, hint and mark beside it", () => {
  const html = render(
    h(
      kit.PanelSection,
      {
        id: "key",
        question: "What was achieved in 2025?",
        hint: "3 results",
        source: h(kit.SourceMark, { label: "About these results" }, "Note"),
      },
      h("p", null, "Body"),
    ),
  );
  assert.match(html, /<section id="key" aria-labelledby="key-heading"/);
  assert.match(
    html,
    /<h3 id="key-heading" class="question">What was achieved in 2025\?<\/h3>/,
  );
  assert.match(html, /<span class="hint">3 results<\/span>/);
  assert.match(html, /aria-label="About these results"/);
  assert.doesNotMatch(html, /uppercase/i);
});

test("PanelDisclosure: APG accordion, closed by default, hint in the button name", () => {
  const html = render(
    h(
      kit.PanelDisclosure,
      {
        id: "eval",
        question: "Has it been evaluated?",
        hint: "2 completed in 2025",
      },
      h("p", null, "Evaluation text"),
    ),
  );
  assert.match(
    html,
    /<h3 id="eval-heading" class="question"><button type="button" class="disclosure" aria-expanded="false" aria-controls="eval-content"><span>Has it been evaluated\? <span class="hint">2 completed in 2025<\/span><\/span>/,
  );
  // The content stays in the page (hidden), so nothing is lost.
  assert.match(
    html,
    /<div id="eval-content" hidden="" class="content"><p>Evaluation text<\/p><\/div>/,
  );
  const open = render(
    h(kit.PanelDisclosure, { id: "o", question: "Q?", defaultOpen: true }, "x"),
  );
  assert.match(open, /aria-expanded="true"/);
  assert.doesNotMatch(open, /hidden=""/);
});

test("SourceMark: a named button, closed, its content hidden but kept", () => {
  const html = render(
    h(kit.SourceMark, { label: "Source of the result text" }, "A/81/6"),
  );
  assert.match(
    html,
    /<button type="button" class="markButton" aria-label="Source of the result text" title="Source of the result text" aria-expanded="false" aria-controls="[^"]+">/,
  );
  assert.match(html, /hidden="" class="markDetails">A\/81\/6<\/span>/);
  // Click only: no hover handler, no hover rule that opens it.
  assert.doesNotMatch(html, /onmouseenter|onpointerenter/i);
  const css = readFileSync("src/components/look/panel-kit.module.css", "utf8");
  assert.doesNotMatch(css, /:hover[^{]*\.markDetails/);
  // The Secretariat citation as a mark keeps its name and "Show original".
  const cite = render(
    h(SourceCitation, {
      citation: {
        symbol: "A/81/6 (Sect. 9)",
        locator: "para. 9.28",
        pages: [31],
      },
      original: [{ role: "paragraph", raw: "9.28 Text" }],
      variant: "mark",
      label: "Source of the result text",
    }),
  );
  assert.match(
    cite,
    /class="markButton" aria-label="Source of the result text"/,
  );
  assert.match(cite, /A\/81\/6 \(Sect\. 9\), para\. 9\.28, p\. /);
  assert.match(cite, /Show original/);
});

test("link glyphs: chevron inside the site, ArrowUpRight + new tab outside", () => {
  const inside = render(h(kit.PanelLink, { href: "/secretariat/" }, "Results"));
  assert.match(inside, /lucide-chevron-right/);
  assert.doesNotMatch(inside, /target="_blank"|opens in a new tab/);
  const outside = render(
    h(
      kit.PanelLink,
      { href: "https://open.un.org", external: true },
      "Open UN",
    ),
  );
  assert.match(outside, /target="_blank"/);
  assert.match(outside, /lucide-arrow-up-right/);
  assert.match(
    outside,
    /<span class="sr-only"> \(opens in a new tab\)<\/span>/,
  );
  const site = render(
    h(kit.PanelSiteLink, {
      site: "Open UN",
      title: "Revenue and expenditure",
      href: "https://open.un.org/x",
    }),
  );
  assert.match(site, /target="_blank"/);
  assert.match(site, /lucide-arrow-up-right/);
  const source = render(
    h(kit.PanelSourceLink, {
      href: "https://example.org/report.pdf#page=9",
      label: "p. 9",
      srName: "Annual report 2025, page 9",
    }),
  );
  assert.match(
    source,
    /aria-label="Annual report 2025, page 9 \(opens in a new tab\)"/,
  );
  assert.match(source, /lucide-arrow-up-right/);
});

test("facts, items and lists render as definition and list markup", () => {
  const facts = render(
    h(
      kit.PanelFacts,
      null,
      h(kit.PanelFact, { label: "Expenditure", value: "$1M" }),
    ),
  );
  assert.match(
    facts,
    /<dl class="facts"><div class="fact"><dt class="factLabel">Expenditure<\/dt><dd class="factValue">\$1M<\/dd><\/div><\/dl>/,
  );
  const list = render(
    h(
      kit.PanelList,
      { label: "Results" },
      h(kit.PanelItem, { meta: "2024–25" }, "Reached"),
    ),
  );
  assert.match(
    list,
    /<ul aria-label="Results" class="list"><li class="item"><div class="itemText">Reached<\/div><div class="itemMeta">2024–25<\/div><\/li><\/ul>/,
  );
});

test("no uppercase in the panel body; the header eyebrow is sentence case", () => {
  const kitCss = readFileSync(
    "src/components/look/panel-kit.module.css",
    "utf8",
  );
  assert.doesNotMatch(kitCss, /text-transform:\s*uppercase/);
  const panelCss = readFileSync("src/components/look/panel.module.css", "utf8");
  const eyebrow = panelCss.match(/\.eyebrow \{[^}]*\}/)[0];
  assert.doesNotMatch(eyebrow, /uppercase/);
  for (const file of [
    "src/components/variants/n6-stories/Evaluations.tsx",
    "src/components/variants/n6-stories/SectionTexts.tsx",
    "src/components/variants/n6-stories/ProgrammePanel.tsx",
    "src/components/variants/n6-stories/BudgetPanel.tsx",
    "src/components/variants/shared/card/ResultDetailPanel.tsx",
  ])
    assert.doesNotMatch(
      readFileSync(file, "utf8"),
      /\buppercase\b|<Eyebrow/,
      file,
    );
});

test("disclosure row wraps (an open mark takes a full line); a closed one adds no space (V1 #17, #18)", () => {
  const css = readFileSync("src/components/look/panel-kit.module.css", "utf8");
  const row = css.match(/\.headRow:has\(\.disclosure\) \{[^}]*\}/)[0];
  assert.doesNotMatch(row, /nowrap/);
  assert.match(css, /\.content\[hidden\] \{\s*margin-top: 0;/);
});
