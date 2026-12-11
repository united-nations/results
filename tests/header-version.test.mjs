// Pre-paint versions (site/header-version.ts): ids, defaults, and the
// inline scripts that set an attribute on <html> before the first paint.
// Owner, 10 Dec 2026: header B is the only header (no ?header=), each
// area keeps its own colour (no ?areas=), and the Results page is white
// by default (?bg=tint keeps the tinted bands).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import {
  backgroundScript,
  backgroundSwitch,
  panelStyleScript,
  panelStyleSwitch,
  retiredSwitchParams,
  siteSwitches,
  versionParams,
  withoutVersionParams,
} from "../src/components/site/header-version.ts";

/** Runs a script with a fake page; returns the attributes and the errors. */
function run(script, search, storage = {}, { storageThrows = false } = {}) {
  const attributes = {};
  const errors = [];
  const localStorage = {
    getItem: (key) => {
      if (storageThrows) throw new Error("denied");
      return key in storage ? storage[key] : null;
    },
    setItem: (key, value) => {
      if (storageThrows) throw new Error("denied");
      storage[key] = value;
    },
  };
  vm.runInNewContext(script, {
    URLSearchParams,
    location: { search },
    localStorage,
    console: { error: (...args) => errors.push(args.join(" ")) },
    document: {
      documentElement: {
        setAttribute: (name, value) => (attributes[name] = value),
      },
    },
  });
  return { attributes, errors, storage };
}

test("the switches: background and panels; header, areas and home are gone", () => {
  assert.deepEqual(
    siteSwitches.map((choice) => choice.param),
    ["bg", "panel"],
  );
  assert.deepEqual(retiredSwitchParams, ["header", "areas", "home"]);
  const source = readFileSync("src/components/site/header-version.ts", "utf8");
  assert.doesNotMatch(
    source,
    /headerSwitch|areaColourSwitch|homeSwitch|data-areas|data-home|persist/,
  );
  const version = readFileSync("src/components/site/HeaderVersion.tsx", "utf8");
  assert.doesNotMatch(version, /headerScript|areaColourScript|homeScript/);
});

test("background: white is the default, tint is the option", () => {
  assert.deepEqual(
    backgroundSwitch.versions.map((version) => version.id),
    ["white", "tint"],
  );
  assert.equal(backgroundSwitch.defaultId, "white");
  assert.equal(backgroundSwitch.attribute, "data-bg");
});

test("?bg= sets the attribute and keeps the choice", () => {
  const result = run(backgroundScript, "?bg=tint");
  assert.equal(result.attributes["data-bg"], "tint");
  assert.deepEqual(result.errors, []);
  assert.equal(result.storage["results-bg"], "tint");
});

test("the stored choice applies when the URL has none", () => {
  const result = run(backgroundScript, "", { "results-bg": "tint" });
  assert.equal(result.attributes["data-bg"], "tint");
  assert.deepEqual(result.errors, []);
});

test("nothing chosen: no attribute, so the CSS default (white) shows", () => {
  const result = run(backgroundScript, "?view=n5-finder&header=a&areas=blue");
  assert.deepEqual(result.attributes, {});
  assert.deepEqual(result.errors, []);
});

test("an unknown value is reported, not applied", () => {
  const result = run(backgroundScript, "?bg=x", { "results-bg": "tint" });
  assert.equal(result.attributes["data-bg"], "tint");
  assert.equal(result.errors.length, 1);
  assert.match(result.errors[0], /Background version: unknown \?bg="x"/);
  const stored = run(backgroundScript, "", { "results-bg": "x" });
  assert.equal(stored.attributes["data-bg"], undefined);
  assert.match(stored.errors[0], /unknown stored value "x"/);
});

test("a storage that throws is reported; the URL value still applies", () => {
  const result = run(backgroundScript, "?bg=tint", {}, { storageThrows: true });
  assert.equal(result.attributes["data-bg"], "tint");
  assert.equal(result.errors.length, 1);
  assert.match(result.errors[0], /cannot be stored/);
});

test("CSS: white unless ?bg=tint; the section header has no versions", () => {
  const stories = readFileSync(
    "src/components/variants/n6-stories/stories.module.css",
    "utf8",
  );
  assert.match(
    stories,
    /:global\(html:not\(\[data-bg="tint"\]\)\) \.band \{\s+background: transparent;/,
  );
  assert.doesNotMatch(stories, /data-bg="white"/);
  const css = readFileSync("src/app/globals.css", "utf8");
  assert.doesNotMatch(css, /data-header|data-areas/);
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

test("the template layout lets the script change <html>", () => {
  assert.match(
    readFileSync("src/app/layout.tsx", "utf8"),
    /<html[^>]*suppressHydrationWarning/,
  );
});

test("r11: ?panel=a|b|c is a pre-paint switch; copied links drop the versions", () => {
  assert.deepEqual(
    panelStyleSwitch.versions.map((version) => version.id),
    ["a", "b", "c"],
  );
  assert.equal(panelStyleSwitch.defaultId, "b");
  assert.equal(panelStyleSwitch.attribute, "data-panel");
  const version = readFileSync("src/components/site/HeaderVersion.tsx", "utf8");
  assert.match(version, /<InlineScript html=\{backgroundScript\} \/>/);
  assert.match(version, /<InlineScript html=\{panelStyleScript\} \/>/);
  assert.match(backgroundScript, /"bg"/);
  assert.match(panelStyleScript, /"panel"/);
  // Old links may still carry the retired keys: a copied link drops them.
  assert.ok(versionParams.includes("header"));
  assert.ok(versionParams.includes("areas"));
  assert.equal(
    withoutVersionParams(
      "https://x.org/secretariat/results/?q=water&bg=white&result=r1&panel=c&header=a&areas=blue&home=sister&sources=1",
    ),
    "https://x.org/secretariat/results/?q=water&result=r1",
  );
  const kit = readFileSync("src/components/look/panel-kit.module.css", "utf8");
  assert.match(kit, /:global\(html\[data-panel="c"\]\) \.sections > \*/);
  assert.match(kit, /:global\(html\[data-panel="a"\]\) \.factValue/);
});
