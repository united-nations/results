// The citation line as it renders (R1): react-dom/server output of the
// real component, and the CSS rule that lays it out. The text of the line
// must keep its spaces ("…, p. 15"), so the citation text is one inline
// run and `.citeLine` is not a flex box (flex removes the spaces at the
// start and end of each flex item).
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

const render = (props) =>
  renderToStaticMarkup(createElement(SourceCitation, props));
/** The text of the citation line before the toggle button, as the
 * browser shows it in normal flow. */
const lineText = (html) => {
  const line = html.match(
    /<span class="citeLine">(<span>[\s\S]*?<\/span>)(<button|<\/span>)/,
  );
  assert.ok(line, "no citation line in " + html);
  // The line's direct children: one span with all the text.
  assert.match(line[1], /^<span>[\s\S]*<\/span>$/);
  return line[1]
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ");
};

test("the citation line renders with its spaces (R1)", () => {
  assert.equal(
    lineText(
      render({
        citation: {
          symbol: "A/81/6 (Sect. 30)",
          locator: "paras 30.49–30.50",
          pages: [15],
        },
      }),
    ),
    "A/81/6 (Sect. 30), paras 30.49–30.50, p. 15",
  );
  assert.equal(
    lineText(
      render({
        citation: {
          symbol: "A/81/6 (Sect. 3)/Add.2",
          locator: "",
          pages: [59, 60],
        },
        original: [{ role: "narrative", raw: "x" }],
      }),
    ),
    "A/81/6 (Sect. 3)/Add.2, pp. 59–60",
  );
  assert.equal(
    lineText(
      render({
        citation: {
          symbol: "A/81/6 (Sect. 9)",
          locator: "para. 9.12",
          pages: [],
          missReason: "no_anchor",
        },
      }),
    ),
    "A/81/6 (Sect. 9), para. 9.12, page not located",
  );
});

test("the citation line is not a flex box (R1)", () => {
  const css = readFileSync(
    "src/components/variants/shared/card/card.module.css",
    "utf8",
  );
  const rule = css.match(/\n\.citeLine \{([^}]*)\}/);
  assert.ok(rule);
  assert.match(rule[1], /display: block;/);
  assert.doesNotMatch(rule[1], /flex/);
});

test("the page links go to the PDF page", () => {
  const html = render({
    citation: { symbol: "A/81/6 (Sect. 30)", locator: "", pages: [15, 16] },
  });
  const pages = [...html.matchAll(/href="[^"]*#page=(\d+)"[^>]*>(\d+)</g)];
  assert.deepEqual(
    pages.map((match) => [match[1], match[2]]),
    [
      ["15", "15"],
      ["16", "16"],
    ],
  );
});

// R8: the place tags are words, not only a tooltip. (The owner removed
// the "Chosen and labelled by this site" lines, 7 Dec 2026: see
// tests/ui-cleanup.test.mjs.)
const { oictWhereText } = await moduleAt(
  "src/components/variants/shared/card/describe.ts",
);

test("place tags are visible words (R8)", () => {
  assert.equal(
    oictWhereText({ kind: "places", names: ["Kenya", "Somalia"] }),
    "Kenya; Somalia · Tags: separate classification, not in the budget",
  );
  assert.equal(
    oictWhereText({ kind: "global" }),
    "Tags: separate classification, not in the budget",
  );
});

test("objective and strategy originals name the Word file (R9)", async () => {
  const { outlineSource } = await moduleAt("src/lib/budget-citation.ts");
  const html = renderToStaticMarkup(
    createElement(SourceCitation, {
      ...outlineSource("A/81/6 (Sect. 3)/Add.2", [
        { position: 1, page: 60, text: "215.\tWith regard to …" },
      ]),
    }),
  );
  assert.match(html, /Show original/);
  // The region is closed at first; the note is part of its content.
  const { originalFrom } = outlineSource("A/81/6 (Sect. 3)/Add.2", []);
  assert.equal(
    originalFrom,
    "Text from the Word version of A/81/6 (Sect. 3)/Add.2: white space and hyphens made plain, note marks left out.",
  );
});
