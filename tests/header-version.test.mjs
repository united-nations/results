// Header versions (r10 prototype): ids, default, and the inline script that
// sets data-header on <html> before the first paint.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import {
  defaultHeaderVersion,
  headerScript,
  headerVersions,
  isHeaderVersion,
} from "../src/components/site/header-version.ts";

/** Runs the script with a fake page; returns the attribute and the errors. */
function run(search, storage = {}, { storageThrows = false } = {}) {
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
  vm.runInNewContext(headerScript, {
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
  return { header: attributes["data-header"], errors, storage };
}

test("two versions, default B (C was dropped)", () => {
  assert.deepEqual(
    headerVersions.map((version) => version.id),
    ["a", "b"],
  );
  assert.equal(defaultHeaderVersion, "b");
  assert.ok(isHeaderVersion("b"));
  assert.ok(!isHeaderVersion("c"));
  assert.ok(!isHeaderVersion("d"));
  assert.ok(!isHeaderVersion(null));
});

test("?header= sets the attribute and keeps the choice", () => {
  const result = run("?header=a");
  assert.equal(result.header, "a");
  assert.deepEqual(result.errors, []);
  assert.equal(result.storage["results-header"], "a");
});

test("the stored choice applies when the URL has none", () => {
  const result = run("", { "results-header": "b" });
  assert.equal(result.header, "b");
  assert.deepEqual(result.errors, []);
});

test("nothing chosen: no attribute, so the CSS default shows", () => {
  const result = run("?view=n6");
  assert.equal(result.header, undefined);
  assert.deepEqual(result.errors, []);
});

test("a stored C (dropped) is reported, not applied", () => {
  const result = run("", { "results-header": "c" });
  assert.equal(result.header, undefined);
  assert.equal(result.errors.length, 1);
  assert.match(result.errors[0], /unknown stored value "c"/);
});

test("an unknown value is reported, not applied", () => {
  const result = run("?header=x", { "results-header": "b" });
  assert.equal(result.header, "b");
  assert.equal(result.errors.length, 1);
  assert.match(result.errors[0], /unknown \?header="x"/);
});

test("a storage that throws is reported; the URL value still applies", () => {
  const result = run("?header=a", {}, { storageThrows: true });
  assert.equal(result.header, "a");
  assert.equal(result.errors.length, 1);
  assert.match(result.errors[0], /cannot be stored/);
});

test("CSS: no attribute shows B; B hides repeated view titles", () => {
  const css = readFileSync("src/app/globals.css", "utf8");
  assert.match(
    css,
    /html:not\(\[data-header="a"\]\) \[data-header-only\]:not\(\[data-header-only~="b"\]\)/,
  );
  assert.doesNotMatch(css, /data-header-only~="c"|data-header="c"/);
  assert.doesNotMatch(
    readFileSync("src/components/site/PageIntro.tsx", "utf8"),
    /data-header-only="c"/,
  );
  assert.match(
    css,
    /html:not\(\[data-header="a"\]\) \[data-page-title="repeat"\] \{\s+display: none;/,
  );
});

test("the template layout lets the script change <html>", () => {
  assert.match(
    readFileSync("src/app/layout.tsx", "utf8"),
    /<html[^>]*suppressHydrationWarning/,
  );
});

test("area colours: ?areas=blue sets data-areas and is kept", async () => {
  const { areaColourScript, areaColourSwitch, siteSwitches } =
    await import("../src/components/site/header-version.ts");
  assert.deepEqual(
    areaColourSwitch.versions.map((version) => version.id),
    ["own", "blue"],
  );
  assert.equal(areaColourSwitch.defaultId, "own");
  assert.deepEqual(
    siteSwitches.map((choice) => choice.param),
    ["home", "header", "areas", "bg", "panel"],
  );
  const attributes = {};
  const errors = [];
  const storage = {};
  const page = (search) => ({
    URLSearchParams,
    location: { search },
    localStorage: {
      getItem: (key) => (key in storage ? storage[key] : null),
      setItem: (key, value) => (storage[key] = value),
    },
    console: { error: (...args) => errors.push(args.join(" ")) },
    document: {
      documentElement: {
        setAttribute: (name, value) => (attributes[name] = value),
      },
    },
  });
  vm.runInNewContext(areaColourScript, page("?areas=blue"));
  assert.equal(attributes["data-areas"], "blue");
  assert.equal(storage["results-areas"], "blue");
  assert.equal(attributes["data-header"], undefined);
  vm.runInNewContext(areaColourScript, page("?areas=red"));
  assert.match(errors[0], /Area colours version: unknown \?areas="red"/);
  // UN blue overrides the inline area style of the tiles and stories.
  assert.match(
    readFileSync("src/app/globals.css", "utf8"),
    /html\[data-areas="blue"\] \[data-story\] \{\s+--area: var\(--color-un-blue\) !important;/,
  );
  assert.match(
    readFileSync("src/components/home/home.module.css", "utf8"),
    /:global\(html\[data-areas="blue"\]\) \.tile \{\s+--area: var\(--color-un-blue\) !important;/,
  );
});

test("r11: ?bg=tint|white and ?panel=a|b|c are pre-paint switches", async () => {
  const {
    backgroundSwitch,
    backgroundScript,
    panelStyleSwitch,
    panelStyleScript,
    withoutVersionParams,
  } = await import("../src/components/site/header-version.ts");
  assert.deepEqual(
    backgroundSwitch.versions.map((version) => version.id),
    ["tint", "white"],
  );
  assert.equal(backgroundSwitch.defaultId, "tint");
  assert.equal(backgroundSwitch.attribute, "data-bg");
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
  // A copied panel link leaves the versions out, keeps the panel and
  // the filters.
  assert.equal(
    withoutVersionParams(
      "https://x.org/secretariat/results/?q=water&bg=white&result=r1&panel=c&header=a&areas=blue&sources=1",
    ),
    "https://x.org/secretariat/results/?q=water&result=r1",
  );
  // CSS reads the attributes.
  const stories = readFileSync(
    "src/components/variants/n6-stories/stories.module.css",
    "utf8",
  );
  assert.match(
    stories,
    /:global\(html\[data-bg="white"\]\) \.band \{\s+background: transparent;/,
  );
  const kit = readFileSync("src/components/look/panel-kit.module.css", "utf8");
  assert.match(kit, /:global\(html\[data-panel="c"\]\) \.sections > \*/);
  assert.match(kit, /:global\(html\[data-panel="a"\]\) \.factValue/);
});
