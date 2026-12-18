// Owner feedback on the Secretariat result panel (7 Dec 2026): no
// programme block in the result panel (a link to the programme instead),
// long result texts behind "Read more", the source icon at the end of the
// text it cites, Escape closes an open citation first.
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
const { SourceText } = await moduleAt(
  "src/components/variants/shared/card/SourceText.tsx",
);

const read = (file) => readFileSync(file, "utf8");
const panel = read("src/components/variants/shared/card/ResultDetailPanel.tsx");

test("result panel: a link to the programme, no programme block", () => {
  assert.doesNotMatch(panel, /aria-label="The programme"/);
  assert.doesNotMatch(panel, /<SourceText/);
  assert.match(panel, /<ProgrammeLink/);
  assert.match(panel, /\?programme=\$\{encodeURIComponent\(key\)\}/);
  // The direct links to the other results stay.
  assert.match(panel, /<RelatedResults/);
});

test("result panel: long result text behind the one panel 'Read more' (r11)", () => {
  assert.match(
    panel,
    /<PanelReadMore length=\{text\.length\} reveal=\{match\} revealKey=\{search\}>/,
  );
  const kit = read("src/components/look/PanelKit.tsx");
  assert.match(kit, /export const readMoreAt = 400;/);
  assert.match(kit, /\{open \? "Show less" : "Read more"\}/);
  const css = read("src/components/look/panel-kit.module.css");
  assert.match(
    css,
    /\.readMoreText\[data-clipped\] \{\s+max-height: calc\(var\(--panel-body\) \* var\(--panel-body-leading\) \* 4\);/,
  );
});

test("source icon: at the end of the last paragraph of a text", () => {
  const html = renderToStaticMarkup(
    createElement(SourceText, {
      collapsible: false,
      groups: [
        {
          title: null,
          paragraphs: ["9.87\tThe objective is peace."],
          source: "A/81/6 (Sect. 9)",
          symbol: "A/81/6 (Sect. 9)",
          origin: [{ position: 1, page: 31, text: "9.87\tThe objective." }],
        },
      ],
    }),
  );
  assert.match(
    html,
    /<p>The objective is peace\.<span class="cite"><span class="citeJoiner">\u2060<\/span><button [^>]*aria-label="Source"/,
  );
});

test("source icon: also inline for a short text that can collapse (S1)", () => {
  // Default `collapsible`: one short paragraph, no "Show full text".
  const html = renderToStaticMarkup(
    createElement(SourceText, {
      groups: [
        {
          title: null,
          paragraphs: ["9.87\tThe objective is peace."],
          source: "A/81/6 (Sect. 9)",
          symbol: "A/81/6 (Sect. 9)",
          origin: [{ position: 1, page: 31, text: "9.87\tThe objective." }],
        },
      ],
    }),
  );
  assert.match(html, /<p>The objective is peace\.<span class="cite">/);
  assert.doesNotMatch(html, /Show full text/);
  // One icon only (not also in the action row).
  assert.equal([...html.matchAll(/aria-label="Source"/g)].length, 1);
});

test("result panel: the programme opens in the side panel; the path ends at the programme", async () => {
  const view = read("src/components/variants/n6-stories/View.tsx");
  assert.match(view, /onOpenProgramme=\{go\}/);
  // The path of a result: area, then office (the programme is the line
  // under the title).
  const { areaPath } = await moduleAt(
    "src/components/variants/n6-stories/office-level.ts",
  );
  const steps = areaPath(
    {
      key: "dppa:3-sp-2",
      subprogrammeId: "3-sp-2",
      name: "Electoral assistance",
      entity: { id: "dppa", code: "DPPA", name: "DPPA" },
      section: { id: "section:3", number: "3", name: "Political affairs" },
    },
    { kind: "office", section: "section:3", entity: "dppa" },
    { id: "story-peace", label: "Peace and security" },
    "result",
  );
  assert.deepEqual(steps.at(-1).level, {
    kind: "office",
    section: "section:3",
    entity: "dppa",
  });
});

test("source icon: Escape closes an open citation before the panel", () => {
  const source = read("src/components/variants/shared/card/SourceCitation.tsx");
  assert.match(
    source,
    /window\.addEventListener\("keydown", onKeyDown, true\)/,
  );
  assert.match(source, /event\.key !== "Escape"/);
  assert.match(source, /event\.preventDefault\(\);/);
});
