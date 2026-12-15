// The place filter with one country (user feedback, 11 Dec 2026): results
// for that country alone or with a few others come first.
import assert from "node:assert/strict";
import { test } from "node:test";
import { moduleAt } from "./moduleAt.mjs";

const { byFewerCountries, countryCount, placeSpecificMax } = await moduleAt(
  "src/components/variants/n6-stories/place-order.ts",
);

const result = (id, locations) => ({
  id,
  locations,
});

test("fewer countries first; global and untagged last", () => {
  const results = [
    result(
      "a",
      Array.from({ length: 54 }, (_, i) => `C${i}`),
    ),
    result("b", ["SD", "SS"]),
    result("c", "global"),
    result("d", ["SD"]),
    result(
      "e",
      Array.from({ length: 20 }, (_, i) => `D${i}`),
    ),
  ];
  const order = byFewerCountries(results).map((item) => item.id);
  assert.deepEqual(order.slice(0, 3), ["d", "b", "e"]);
  assert.equal(order.at(-1), "c");
  assert.equal(countryCount(results[2]), null);
  assert.equal(placeSpecificMax, 5);
});

// Country filter V1 (owner, 15 Dec 2026): "<Country> only", then
// "<Country> and other countries", fewer countries first.
const { reachSections, globalLineText } = await moduleAt(
  "src/components/variants/n6-stories/place-order.ts",
);

test("the list by reach: the country only, then with other countries", () => {
  const { only, shared } = reachSections([
    result("many", ["AR", "BR", "CL"]),
    result("one", ["AR"]),
    result("two", ["AR", "UY"]),
    result("one-b", ["AR"]),
  ]);
  assert.deepEqual(
    only.map((item) => item.id),
    ["one", "one-b"],
  );
  assert.deepEqual(
    shared.map((item) => item.id),
    ["two", "many"],
  );
  // A global or untagged result never matches a country: loud.
  assert.throws(() => reachSections([result("g", "global")]), /country/);
  assert.equal(
    globalLineText(318),
    "318 global results are not tied to one country.",
  );
  assert.equal(
    globalLineText(1),
    "1 global result is not tied to one country.",
  );
});
