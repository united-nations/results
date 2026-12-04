import assert from "node:assert/strict";
import { test } from "node:test";
import {
  fallbackFocusId,
  panelFromSearch,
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

test("the patch writes the panel on top and removes the other key", () => {
  assert.deepEqual(panelPatch({ kind: "result", id: "r-12" }), {
    result: "r-12",
    programme: null,
  });
  assert.deepEqual(panelPatch({ kind: "unit", key: "dppa:2" }), {
    result: null,
    programme: "dppa:2",
  });
  assert.deepEqual(panelPatch(undefined), { result: null, programme: null });
  assert.deepEqual(panelPatch({ kind: "section", id: "3" }), {
    result: null,
    programme: null,
  });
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
  // No key: close a result or programme panel; keep levels without a key.
  assert.deepEqual(panelOnPopstate("?for=none", result), { action: "close" });
  assert.deepEqual(panelOnPopstate("", unit), { action: "close" });
  assert.deepEqual(panelOnPopstate("", { kind: "section", id: "3" }), {
    action: "keep",
  });
  assert.deepEqual(panelOnPopstate("", undefined), { action: "keep" });
});

test("without an opener, focus goes to the chapter heading or the main content", () => {
  const chapters = [{ id: "story-peace", name: "Peace" }];
  assert.equal(fallbackFocusId("Peace", chapters), "story-peace-heading");
  assert.equal(fallbackFocusId("Unknown", chapters), "main-content");
  assert.equal(fallbackFocusId(null, chapters), "main-content");
});
