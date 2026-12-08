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
