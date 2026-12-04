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

test("the patch writes the result on top and removes it otherwise", () => {
  assert.deepEqual(panelPatch({ kind: "result", id: "r-12" }), {
    result: "r-12",
  });
  assert.deepEqual(panelPatch(undefined), { result: null });
  assert.deepEqual(panelPatch({ kind: "section", id: "3" }), { result: null });
});
