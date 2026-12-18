// The Stories view (default view of the results page) has two modes
// (owner, 7 Dec 2026): browse (photo chapters) when nothing is set, and
// one compact list grouped by area when a filter or a search is set. The
// "Who it serves" pills set the page's "for" and keep a fixed order and
// fixed counts. The rules without React are in mode-switch.ts; the rest
// is checked in the source (the components cannot load in node).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  focusAfterSwitch,
  listChanged,
  matchKey,
  pillAreaFor,
  scrollsToListStart,
} from "../src/components/variants/n6-stories/mode-switch.ts";

const read = (file) =>
  readFileSync(
    new URL(`../src/components/variants/n6-stories/${file}`, import.meta.url),
    "utf8",
  );

// Which choices count as "set" (and so open the list) is isSentenceSet,
// tested in tests/sentence-filter.test.mjs; the view does not offer `show`,
// and the filter hook drops it (useSentenceFilter `offered`). The area
// (`about`) is a filter: with it set the view shows the area's results
// (tests/stories-area-filter.test.mjs).

test("focus after a mode switch", () => {
  const base = {
    pill: false,
    lost: false,
    lastInBar: false,
    dialogOpen: false,
  };
  // A pill: the heading of its area's group.
  assert.equal(focusAfterSwitch({ ...base, pill: true }), "group");
  // Typing, Escape in the field: focus stays in the field.
  assert.equal(focusAfterSwitch(base), "stay");
  assert.equal(focusAfterSwitch({ ...base, lastInBar: true }), "stay");
  // Reset in the bar went away: back to the bar (search field).
  assert.equal(
    focusAfterSwitch({ ...base, lost: true, lastInBar: true }),
    "bar",
  );
  // Back with focus in the old mode: the heading of the area in view.
  assert.equal(focusAfterSwitch({ ...base, lost: true }), "heading");
  // The phone sheet (a dialog) keeps its focus.
  assert.equal(
    focusAfterSwitch({
      ...base,
      lost: true,
      lastInBar: true,
      dialogOpen: true,
    }),
    "stay",
  );
});

test("the page scrolls to the list start only when it is above the bars", () => {
  assert.equal(scrollsToListStart(-400, 136), true);
  assert.equal(scrollsToListStart(100, 136), true);
  assert.equal(scrollsToListStart(136, 136), false);
  assert.equal(scrollsToListStart(600, 136), false);
});

test("pills: fixed order and counts of the whole area, plain buttons, no Everyone", () => {
  const story = read("Story.tsx");
  assert.match(story, /const chips = story\.beneficiaries;/);
  assert.doesNotMatch(story, /countBeneficiaries/);
  assert.doesNotMatch(story, /Everyone/);
  assert.match(story, /aria-pressed=\{undefined\}/);
  assert.doesNotMatch(story, /selected=\{/);
  assert.match(story, /onClick=\{\(\) => onChooseWho\(story\.id, value\)\}/);
  // Each pill shows its count once the filter is ready.
  assert.match(story, /count=\{ready \? count : undefined\}/);
  // The chapters show only while nothing is set: no filter branches left.
  assert.doesNotMatch(story, /Matching results|matchedOf|match\?\.|filter\./);
});

test("the mode follows the deferred choices; no anchor hack", () => {
  const view = read("View.tsx");
  assert.match(view, /const settled = useDeferredValue\(filter\.state\);/);
  assert.match(
    view,
    /const listMode = filter\.ready && isSentenceSet\(settled\);/,
  );
  assert.doesNotMatch(view, /keepInView|onAnchor/);
  assert.match(view, /\}, \[listMode\]\);/);
  // Every programmatic scroll of a switch is instant; the later list
  // scroll respects reduced motion.
  assert.match(view, /behavior: reducedMotion\(\) \? "instant" : "smooth"/);
});

test("the list: one group per area, chapter ids, no photos or pills", () => {
  const list = read("MatchList.tsx");
  assert.match(list, /id=\{story\.id\}\s+data-story/);
  assert.match(list, /id=\{headingId\}[\s\S]*?tabIndex=\{-1\}/);
  assert.match(list, /scrollMarginTop: "4\.5rem"/);
  assert.doesNotMatch(list, /next\/image|Reveal|Chip|ProgrammeTiles/);
  // No drawers or panels of their own: the list uses the grid of
  // featured cards, the chapter goes through the view's navigation
  // (?about=, ?programme=).
  assert.match(list, /<ResultGrid/);
  for (const file of ["MatchList.tsx", "Story.tsx", "ProgrammeTiles.tsx"])
    assert.doesNotMatch(
      read(file),
      /AreaPanels|<ResultsPanel|<ProgrammePanel|<Drawer/,
      file,
    );
  assert.match(read("Story.tsx"), /useShowArea\(\)/);
  assert.match(read("Story.tsx"), /useOpenUnit\(\)/);
});

test("S1: a pill acts only while the settled choices have its group", () => {
  const pill = { area: "story-peace-and-security", who: "Women" };
  assert.equal(pillAreaFor(pill, "Women"), "story-peace-and-security");
  // Back before the list showed, then a search: the old pill is ignored.
  assert.equal(pillAreaFor(pill, null), null);
  // Another group (cleaned out or changed): ignored.
  assert.equal(pillAreaFor(pill, "Children"), null);
  assert.equal(pillAreaFor(null, "Women"), null);
  const view = read("View.tsx");
  assert.match(
    view,
    /pillAreaFor\(pendingPill\.current, settledWho\.current\)/,
  );
  // Cleared at every switch and when the click ended in the chapters.
  assert.match(view, /pendingPill\.current = null;\n/);
  assert.match(
    view,
    /if \(filter\.ready && !listMode && settled === filter\.state\)\s+\{?\s*pendingPill\.current = null;/,
  );
});

test("S2: only the load honours a hash in the list", () => {
  const view = read("View.tsx");
  assert.match(
    view,
    /useEffect\(\(\) => \{\s+if \(filter\.ready\) atLoad\.current = false;\s+\}, \[filter\.ready\]\);/,
  );
  assert.match(view, /const linked = loading && hash \? hash : null;/);
});

test("S3: the list scrolls only when the matches change", () => {
  assert.equal(matchKey(["a", "b"]), "a b");
  // "water" and "water " give the same matches: no scroll.
  assert.equal(listChanged(matchKey(["a", "b"]), matchKey(["a", "b"])), false);
  assert.equal(listChanged(matchKey(["a", "b"]), matchKey(["a"])), true);
  // Entering or leaving the list is the switch's job, not this scroll.
  assert.equal(listChanged(null, "a"), false);
  assert.equal(listChanged("a", null), false);
  assert.match(
    read("View.tsx"),
    /const listKey = listMode \? matchesKey : null;/,
  );
});

test("list: calm groups, featured cards, no area-colour buttons", () => {
  const list = read("MatchList.tsx");
  assert.doesNotMatch(list, /variant="primary"/);
  assert.match(list, /text-xl font-bold/);
  assert.match(list, /focus-visible:outline-ring/);
  // Every card of the list is the grid's featured card.
  assert.doesNotMatch(list, /<ResultCard/);
  assert.match(read("ResultGrid.tsx"), /<ResultCard\s+featured/);
  // No money in the list.
  assert.doesNotMatch(list, /useAreaMoney/);
});

test("pills: accessible group hint, full tag as tooltip; empty list says so", () => {
  const story = read("Story.tsx");
  assert.match(story, /role="group"/);
  assert.match(story, /title=\{value\}/);
  assert.doesNotMatch(read("stories.module.css"), /areaChips/);
  const view = read("View.tsx");
  assert.match(view, /No results match this sentence\./);
  assert.match(view, /`No results for “\$\{settled\.query\.trim\(\)\}”\.`/);
});
