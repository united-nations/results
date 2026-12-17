// The reach badge on every result card (country filter V1, owner, 15 Dec
// 2026), and the one Member States group (plan §3.6).
import assert from "node:assert/strict";
import { test } from "node:test";
import { moduleAt } from "./moduleAt.mjs";

const { resultReach, locationName } = await moduleAt(
  "src/components/variants/shared/card/world.ts",
);
const { taggedEntities, groupBeneficiaries } = await moduleAt(
  "src/lib/tagged-budget-results.ts",
);

const context = {
  countryRegions: {
    AR: { region: "Americas", subregion: "South America" },
    BR: { region: "Americas", subregion: "South America" },
    UY: { region: "Americas", subregion: "South America" },
    CL: { region: "Americas", subregion: "South America" },
    KE: { region: "Africa", subregion: "Eastern Africa" },
    CN: { region: "Asia", subregion: "Eastern Asia" },
    HK: { region: "Asia", subregion: "Eastern Asia" },
    MO: { region: "Asia", subregion: "Eastern Asia" },
  },
};
const label = (locations, place = null) =>
  resultReach(locations, context, place).label;

test("reach badge: global, no place, the countries", () => {
  assert.equal(label("global"), "Global");
  assert.equal(label(null), "No specific place");
  assert.equal(label([]), "No specific place");
  assert.equal(label(["AR", "BR", "UY"]), "3 countries in Americas");
  assert.equal(label(["AR", "BR", "UY", "KE"]), "4 countries");
  // A set with a territory says so (data review TG-10).
  assert.equal(
    label(["CN", "HK", "MO"]),
    "3 countries and territories in Asia",
  );
});

test("place names are the UN names (data review TG-06)", () => {
  assert.equal(locationName("TR"), "Türkiye");
  assert.equal(locationName("TW"), "Taiwan Province of China");
  assert.equal(
    locationName("GB"),
    "United Kingdom of Great Britain and Northern Ireland",
  );
  assert.equal(locationName("NL"), "Netherlands (Kingdom of the)");
  assert.equal(locationName("VI"), "United States Virgin Islands");
});

test("reach badge with one country as the place", () => {
  const place = { code: "AR", name: "Argentina" };
  assert.equal(label(["AR"], place), "Argentina");
  assert.equal(label(["AR", "UY"], place), "Argentina + 1 other");
  assert.equal(
    label(["AR", "BR", "UY", "CL", "KE"], place),
    "Argentina + 4 others",
  );
  // A result without the place keeps its own words.
  assert.equal(label(["BR", "UY"], place).includes("Argentina"), false);
  assert.equal(label("global", place), "Global");
});

test("one Member States group: the regional tags merge at load", () => {
  assert.deepEqual(
    groupBeneficiaries([
      "Member States in Africa",
      "Youth",
      "Member States in Asia and the Pacific",
    ]),
    ["Member States", "Youth"],
  );
  const tags = taggedEntities.flatMap((entity) =>
    entity.results.flatMap((result) => result.beneficiaries),
  );
  assert.equal(
    tags.some((tag) => /^member states in/i.test(tag)),
    false,
  );
  assert.ok(tags.includes("Member States"));
});
