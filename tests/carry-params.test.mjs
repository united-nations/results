import assert from "node:assert/strict";
import { test } from "node:test";
import { carryParams, withCarried } from "../src/lib/carry-params.ts";

const sentence = ["show", "about", "for", "in", "by", "q"];

test("a version switch carries only the sentence keys, not panel keys", () => {
  assert.equal(
    carryParams(
      "?view=n5-finder&about=peace&result=r1&programme=p&by=a&by=b&q=x",
      sentence,
    ),
    "?about=peace&by=a&by=b&q=x",
  );
  assert.equal(carryParams("?view=n5-finder&result=r1", sentence), "");
  assert.equal(carryParams("", sentence), "");
});

test("Results to Deliverables carries only about", () => {
  assert.equal(
    withCarried(
      "/secretariat/deliverables/",
      "?view=n5-finder&show=achieved&about=peace-and-security&for=none",
      ["about"],
    ),
    "/secretariat/deliverables/?about=peace-and-security",
  );
  assert.equal(
    withCarried("/secretariat/deliverables/", "?for=none", ["about"]),
    "/secretariat/deliverables/",
  );
  assert.equal(
    withCarried("/a/#top", "?about=x", ["about"]),
    "/a/?about=x#top",
  );
  assert.throws(() => withCarried("/a/?b=1", "?about=x", ["about"]));
});

test("Country teams keep the country across views", () => {
  assert.equal(
    carryParams("?view=full&country=KEN&x=1", ["country"]),
    "?country=KEN",
  );
});
