// The area of work as a filter on the Stories view (owner, 18 Dec 2026,
// option B): the sentence's topic (`about`) is the only area state; the
// area pills toggle it, "See all" sets it, and old `?area=` links become
// `?about=`. ResultGrid adds cards without moving the page.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  areaPill,
  areaTopic,
  gridMore,
  gridStep,
  oldAreaAbout,
  revealDelay,
} from "../src/components/variants/n6-stories/area-filter.ts";

const peace = { id: "story-peace-and-security", name: "Peace and security" };
const law = { id: "story-international-law", name: "International law" };
const slug = (name) => name.toLowerCase().replaceAll(" ", "-");

test("a pill sets its area, a second click on the active pill clears it", () => {
  assert.equal(areaTopic(peace, null, { toggle: true }), peace.name);
  assert.equal(areaTopic(peace, peace.name, { toggle: true }), null);
  // Another area's pill moves the filter to that area.
  assert.equal(areaTopic(law, peace.name, { toggle: true }), law.name);
});

test("See all does what the pill does, and never clears", () => {
  for (const active of [null, law.name])
    assert.equal(
      areaTopic(peace, active, { toggle: false }),
      areaTopic(peace, active, { toggle: true }),
    );
  assert.equal(areaTopic(peace, peace.name, { toggle: false }), peace.name);
});

test("an old ?area=<chapter id> link becomes its about slug", () => {
  assert.equal(
    oldAreaAbout(
      "?for=women&area=story-peace-and-security",
      [peace, law],
      slug,
    ),
    "peace-and-security",
  );
  assert.equal(oldAreaAbout("?for=women", [peace, law], slug), null);
  // An id that names no chapter fails loudly.
  assert.throws(() => oldAreaAbout("?area=story-gone", [peace, law], slug));
});

test("pill counts are the facet counts; empty pills are disabled unless active", () => {
  const counts = new Map([
    [peace.name, 12],
    [law.name, 0],
  ]);
  assert.deepEqual(areaPill(peace, { active: null, counts }), {
    selected: false,
    count: 12,
    disabled: false,
  });
  assert.deepEqual(areaPill(law, { active: null, counts }), {
    selected: false,
    count: 0,
    disabled: true,
  });
  // The active pill with no results stays clickable, so it can be cleared.
  assert.deepEqual(areaPill(law, { active: law.name, counts }), {
    selected: true,
    count: 0,
    disabled: false,
  });
  // An area missing from the counts has none; no counts yet: no number.
  assert.equal(areaPill(law, { active: null, counts: new Map() }).count, 0);
  assert.deepEqual(areaPill(peace, { active: null, counts: null }), {
    selected: false,
    count: null,
    disabled: false,
  });
});

test("Show more: steps of 12, Show all when 36 or fewer remain", () => {
  assert.equal(gridStep, 12);
  assert.deepEqual(gridMore(12, 100), { next: 12, all: null });
  assert.deepEqual(gridMore(12, 48), { next: 12, all: 48 });
  assert.deepEqual(gridMore(12, 49), { next: 12, all: null });
  // One step left: the step shows all, no second button.
  assert.deepEqual(gridMore(12, 20), { next: 8, all: null });
  assert.deepEqual(gridMore(12, 24), { next: 12, all: null });
  assert.equal(gridMore(12, 12), null);
  assert.equal(gridMore(12, 5), null);
});

test("new cards come in staggered, at most 300 ms late", () => {
  assert.equal(revealDelay(12, 12), 0);
  assert.equal(revealDelay(13, 12), 30);
  assert.equal(revealDelay(40, 12), 300);
});
