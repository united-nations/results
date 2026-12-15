import assert from "node:assert/strict";
import { test } from "node:test";
import {
  fallbackFocusId,
  panelFromSearch,
  panelHref,
  panelOnPopstate,
  panelPatch,
} from "../src/components/variants/n6-stories/panel-url.ts";

test("?result=<id> names the result panel", () => {
  assert.deepEqual(panelFromSearch("?for=none&result=r-12"), {
    kind: "result",
    id: "r-12",
  });
  assert.equal(panelFromSearch(""), null);
  assert.equal(panelFromSearch("?result="), null);
});

test("?programme=<unitKey> names the programme panel", () => {
  assert.deepEqual(panelFromSearch("?programme=dppa%3A2"), {
    kind: "unit",
    key: "dppa:2",
  });
  assert.equal(panelFromSearch("?programme="), null);
  // The result is the panel on top.
  assert.deepEqual(panelFromSearch("?programme=dppa%3A2&result=r-1"), {
    kind: "result",
    id: "r-1",
  });
});

const none = {
  result: null,
  programme: null,
  office: null,
  section: null,
  budget: null,
};

test("?budget=1 names the budget browser (plan of 15 Dec 2026, §3.4)", () => {
  assert.deepEqual(panelFromSearch("?budget=1"), { kind: "budget" });
  assert.equal(panelFromSearch("?budget="), null);
  // A deeper level is the panel on top.
  assert.deepEqual(panelFromSearch("?budget=1&section=3"), {
    kind: "section",
    id: "section:3",
  });
});

test("?office=<section>:<office> and ?section=<number> name the budget panels (r11)", () => {
  assert.deepEqual(panelFromSearch("?office=3%3Adppa"), {
    kind: "office",
    section: "section:3",
    entity: "dppa",
  });
  assert.deepEqual(panelFromSearch("?section=29A"), {
    kind: "section",
    id: "section:29A",
  });
  // The deepest level is the panel on top.
  assert.deepEqual(panelFromSearch("?section=3&office=3:dppa"), {
    kind: "office",
    section: "section:3",
    entity: "dppa",
  });
  assert.deepEqual(panelFromSearch("?section=3&programme=dppa%3A2"), {
    kind: "unit",
    key: "dppa:2",
  });
  // A malformed office value fails loudly.
  assert.throws(() => panelFromSearch("?office=dppa"), /<section>:<office>/);
  assert.throws(() => panelFromSearch("?office=3:"), /<section>:<office>/);
});

test("the patch writes the panel on top and removes the other keys", () => {
  assert.deepEqual(panelPatch({ kind: "result", id: "r-12" }), {
    ...none,
    result: "r-12",
  });
  assert.deepEqual(panelPatch({ kind: "unit", key: "dppa:2" }), {
    ...none,
    programme: "dppa:2",
  });
  assert.deepEqual(panelPatch(undefined), none);
  assert.deepEqual(panelPatch({ kind: "section", id: "section:3" }), {
    ...none,
    section: "3",
  });
  assert.deepEqual(
    panelPatch({ kind: "office", section: "section:3", entity: "dppa" }),
    { ...none, office: "3:dppa" },
  );
  assert.deepEqual(panelPatch({ kind: "budget" }), { ...none, budget: "1" });
  // A part of the browser opens the top of it.
  assert.deepEqual(panelPatch({ kind: "budget", part: "VI" }), {
    ...none,
    budget: "1",
  });
  assert.throws(() => panelPatch({ kind: "section", id: "3" }), /section id/);
});

test("the copy link of a panel opened outside the Results page", () => {
  assert.equal(
    panelHref({ kind: "unit", key: "dppa:3-sp-7" }),
    "/secretariat/results/?programme=dppa%3A3-sp-7",
  );
  assert.equal(
    panelHref({ kind: "office", section: "section:3", entity: "dppa" }),
    "/secretariat/results/?office=3%3Adppa",
  );
  assert.equal(panelHref({ kind: "budget" }), "/secretariat/results/?budget=1");
});

test("Back/Forward opens or closes the panel to match the URL", () => {
  const result = { kind: "result", id: "r-1" };
  const unit = { kind: "unit", key: "dppa:2" };
  // The URL names the panel already on top: nothing to do (no loop after
  // our own replace writes).
  assert.deepEqual(panelOnPopstate("?result=r-1", result), { action: "keep" });
  assert.deepEqual(panelOnPopstate("?programme=dppa%3A2", unit), {
    action: "keep",
  });
  // The URL names another panel, or one while none is open: open it.
  assert.deepEqual(panelOnPopstate("?result=r-2", result), {
    action: "open",
    level: { kind: "result", id: "r-2" },
  });
  assert.deepEqual(panelOnPopstate("?result=r-1", undefined), {
    action: "open",
    level: result,
  });
  assert.deepEqual(panelOnPopstate("?result=r-1", unit), {
    action: "open",
    level: result,
  });
  const office = { kind: "office", section: "section:3", entity: "dppa" };
  assert.deepEqual(panelOnPopstate("?office=3:dppa", office), {
    action: "keep",
  });
  assert.deepEqual(panelOnPopstate("?section=3", office), {
    action: "open",
    level: { kind: "section", id: "section:3" },
  });
  // The budget browser, also at a part, is the one the URL names.
  assert.deepEqual(panelOnPopstate("?budget=1", { kind: "budget" }), {
    action: "keep",
  });
  assert.deepEqual(
    panelOnPopstate("?budget=1", { kind: "budget", part: "VI" }),
    { action: "keep" },
  );
  assert.deepEqual(panelOnPopstate("?budget=1", undefined), {
    action: "open",
    level: { kind: "budget" },
  });
  // No key: close the panel.
  assert.deepEqual(panelOnPopstate("?for=none", result), { action: "close" });
  assert.deepEqual(panelOnPopstate("", unit), { action: "close" });
  assert.deepEqual(panelOnPopstate("", office), { action: "close" });
  assert.deepEqual(panelOnPopstate("", { kind: "section", id: "section:3" }), {
    action: "close",
  });
  assert.deepEqual(panelOnPopstate("", { kind: "budget" }), {
    action: "close",
  });
  assert.deepEqual(panelOnPopstate("", undefined), { action: "keep" });
});

test("without an opener, focus goes to the chapter heading or the main content", () => {
  const chapters = [{ id: "story-peace", name: "Peace" }];
  assert.equal(fallbackFocusId("Peace", chapters), "story-peace-heading");
  assert.equal(fallbackFocusId("Unknown", chapters), "main-content");
  assert.equal(fallbackFocusId(null, chapters), "main-content");
});

test("the lead link opens the budget browser in place, with the query", async () => {
  const { readFileSync } = await import("node:fs");
  const read = (path) => readFileSync(path, "utf8");
  const titles = read("src/components/site/page-titles.tsx");
  assert.match(
    titles,
    /<BudgetBrowserLink>by budget section<\/BudgetBrowserLink>/,
  );
  assert.doesNotMatch(titles, /href="\?budget=1"/);
  const link = read("src/components/site/BudgetBrowserLink.tsx");
  assert.match(link, /mergeSearch\(search, \{ budget: "1" \}\)/);
  assert.match(link, /event\.preventDefault\(\)/);
  const view = read("src/components/variants/n6-stories/View.tsx");
  assert.match(view, /addEventListener\(openBudgetEvent/);
});
