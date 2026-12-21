// The removed site-wide versions (site/header-version.ts). Owner, 10 Dec
// 2026: no ?header=, ?areas=, ?home=. Owner, 15 Dec 2026: no ?bg=, no
// panel style A. Owner, 21 Dec 2026: no ?panel= (style B only).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { withoutVersionParams } from "../src/components/site/header-version.ts";

test("a copied link drops the old version parameters", () => {
  assert.equal(
    withoutVersionParams(
      "https://x.org/secretariat/results/?q=water&bg=white&result=r1&panel=c&header=a&areas=blue&home=sister&sources=1",
    ),
    "https://x.org/secretariat/results/?q=water&result=r1",
  );
});

test("one panel body style: no html[data-panel] rules", () => {
  for (const file of [
    "src/components/look/panel-kit.module.css",
    "src/components/look/panel.module.css",
    "src/components/variants/n6-stories/budget.module.css",
  ])
    assert.doesNotMatch(readFileSync(file, "utf8"), /data-panel=/, file);
});

test("CSS: the Results page is white, with no background versions", () => {
  const stories = readFileSync(
    "src/components/variants/n6-stories/stories.module.css",
    "utf8",
  );
  assert.match(stories, /\.band \{\s+background: transparent;/);
  assert.doesNotMatch(stories, /data-bg/);
  const css = readFileSync("src/app/globals.css", "utf8");
  assert.doesNotMatch(css, /data-header|data-areas|data-bg/);
  // No hidden repeat titles any more: the view titles that repeated the
  // page h1 are gone with header A.
  assert.doesNotMatch(css, /data-page-title="repeat"/);
  for (const file of [
    "src/components/CountryResultsFrameworks.tsx",
    "src/components/deliverable-variants/d1-numbers/View.tsx",
    "src/components/system-orgs/OrganizationsExplorer.tsx",
    "src/components/variants/n6-stories/View.tsx",
  ])
    assert.doesNotMatch(readFileSync(file, "utf8"), /data-page-title="repeat"/);
  assert.match(
    css,
    /html:root \[data-page-title="own"\] \{\s+font-size: var\(--type-section\);/,
  );
  assert.match(
    css,
    /html:has\(\[data-section-intro\]\) \{\s+--type-section: 1\.5rem;/,
  );
  const intro = readFileSync("src/components/site/PageIntro.tsx", "utf8");
  assert.match(intro, /<div data-section-intro>/);
  assert.doesNotMatch(intro, /data-header-only|ColorStrip/);
  for (const file of [
    "src/components/site/site.module.css",
    "src/components/home/home.module.css",
  ])
    assert.doesNotMatch(readFileSync(file, "utf8"), /data-header|data-areas/);
});
