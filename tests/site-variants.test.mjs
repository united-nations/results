// The site profiles (config/site-variants.mjs): placeholder, public and
// extended, selected with SITE_VARIANT at build time.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  PROFILES,
  SITE_VARIANTS,
  resolveSiteVariant,
} from "../config/site-variants.mjs";

test("SITE_VARIANT: unset is placeholder; an unknown value fails", () => {
  assert.equal(resolveSiteVariant({ SITE_VARIANT: "" }), "placeholder");
  assert.equal(resolveSiteVariant({}), "placeholder");
  assert.equal(resolveSiteVariant({ CI: "true" }), "placeholder");
  for (const variant of SITE_VARIANTS)
    assert.equal(
      resolveSiteVariant({ SITE_VARIANT: variant, CI: "true" }),
      variant,
    );
  // The Open UN names are not valid here.
  for (const value of ["full", "preview", "Public"])
    assert.throws(
      () => resolveSiteVariant({ SITE_VARIANT: value }),
      /Invalid SITE_VARIANT/,
    );
});

test("every profile has the same boolean features", () => {
  assert.deepEqual(Object.keys(PROFILES), [...SITE_VARIANTS]);
  const keys = Object.keys(PROFILES.extended);
  for (const variant of SITE_VARIANTS) {
    assert.deepEqual(Object.keys(PROFILES[variant]), keys, variant);
    for (const key of keys)
      assert.equal(typeof PROFILES[variant][key], "boolean", key);
  }
  // Extended has everything; public has the pages only; placeholder none.
  assert.ok(keys.every((key) => PROFILES.extended[key]));
  assert.deepEqual(
    keys.filter((key) => PROFILES.public[key]),
    ["portal"],
  );
  assert.ok(keys.every((key) => !PROFILES.placeholder[key]));
});

test("the deploy workflow names its profile; CI builds all three", () => {
  const deploy = readFileSync(".github/workflows/nextjs.yml", "utf8");
  assert.match(deploy, /SITE_VARIANT: placeholder/);
  const checks = readFileSync(".github/workflows/checks.yml", "utf8");
  for (const variant of SITE_VARIANTS)
    assert.match(checks, new RegExp(variant));
});

test("pnpm build prunes and checks the export", () => {
  const { scripts } = JSON.parse(readFileSync("package.json", "utf8"));
  assert.match(
    scripts.build,
    /next build && node scripts\/prune-site-variant\.mjs/,
  );
});

test("placeholder: the announcement links to the archived dashboard", () => {
  const page = readFileSync("src/components/home/ComingSoon.tsx", "utf8");
  assert.match(page, /A new results\.un\.org is coming soon\./);
  assert.match(
    page,
    /"https:\/\/united-nations\.github\.io\/results-legacy-website\/"/,
  );
});
