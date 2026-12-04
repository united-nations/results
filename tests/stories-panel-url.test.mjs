import assert from "node:assert/strict";
import { test } from "node:test";
import {
  panelFromSearch,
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
