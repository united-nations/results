// Every printed subprogramme row of the 2025 expenditure tables reaches its
// subprogramme with all its funding sources (A14 of the PPB review: a
// footnote letter or a wrapped row label must not drop a funding row).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  normalizeLabel,
  sameProgrammeRow,
} from "../scripts/lib/budget-row-match.mjs";

const snapshot = JSON.parse(
  readFileSync("data/secretariat-expenditure-2025.json", "utf8"),
);
const ppb = JSON.parse(readFileSync("data/ppb-2027.json", "utf8"));

test("row labels match with a glued footnote letter or a shorter label", () => {
  assert.ok(
    sameProgrammeRow(
      "Coordination of humanitarian action and emergency responsea",
      "Coordination of humanitarian action and emergency response",
    ),
  );
  assert.ok(
    sameProgrammeRow(
      "Technology, innovation, connectivity and infrastructure",
      "Technology, innovation, connectivity and infrastructure development",
    ),
  );
  // A one- or two-word label is not taken as a cut label.
  assert.ok(!sameProgrammeRow("Policy", "Policy and analysis"));
  assert.ok(!sameProgrammeRow("Policy and", "Policy and analysis"));
  assert.ok(
    !sameProgrammeRow("Emergency support services", "Emergency support"),
  );
  assert.equal(normalizeLabel("Policy, and  analysis"), "policy and analysis");
});

test("OCHA subprogramme 2 and ECA subprogramme 3 show all printed sources", () => {
  // A/81/6 (Sect. 27), pp. 27–28: RB 5,711.2 and XB 253,238.2 thousand.
  const ocha = snapshot.subprogrammes["ocha:27-sp-2"];
  assert.deepEqual(ocha.values, {
    regular_budget: 5_711_200,
    extrabudgetary: 253_238_200,
  });
  assert.equal(ocha.amount, 258_949_400);
  // A/81/6 (Sect. 18), pp. 81–82: RB 2,329.7 and XB 893.2 thousand.
  const eca = snapshot.subprogrammes["eca:18-sp-3"];
  assert.deepEqual(eca.values, {
    regular_budget: 2_329_700,
    extrabudgetary: 893_200,
  });
});

// Printed subprogramme rows (Open UN `kind: "subprogramme"`, with their
// printed number) under an office that are not bound to a subprogramme of
// the results data, each with its reason and PPB page. The test finds rows
// by kind and number, not by name, so a row whose label the matcher does
// not know shows up here as a new gap.
const knownGaps = new Map([
  [
    "section-15~section-wide-allocations~2020-2025-programmatic-structure~reduced-spatial-inequality-and-poverty-in-communitie-ce8b915",
    "A/81/6 (Sect. 15), p. 37: subprogramme 1 of the 2020–2025 structure; the results data has no subprogramme of that name (its subprogramme 1 is the 2026–2029 one).",
  ],
  [
    "section-15~section-wide-allocations~2020-2025-programmatic-structure~enhanced-shared-prosperity-of-cities-and-regions",
    "A/81/6 (Sect. 15), p. 37: subprogramme 2 of the 2020–2025 structure; no such subprogramme in the results data.",
  ],
  [
    "section-14~section-wide-allocations~executive-direction-and-management~office-of-the-executive-director",
    "A/81/6 (Sect. 14): part of executive direction and management, which Open UN numbers 1 like a subprogramme; not a subprogramme of the programme of work.",
  ],
  [
    "section-14~section-wide-allocations~executive-direction-and-management~united-nations-scientific-committee-on-the-effects-o-22ba08a",
    "A/81/6 (Sect. 14): UNSCEAR under executive direction and management, numbered 2 by Open UN; not a subprogramme of the programme of work.",
  ],
]);

test("every printed subprogramme row of an office is bound to the subprogramme with its number", () => {
  const nodes = snapshot.openNodes;
  const ancestors = (id) => {
    const found = [];
    for (let at = nodes[id]?.parentId; at; at = nodes[at]?.parentId)
      found.push(at);
    return found;
  };
  const boundTo = new Map(
    Object.entries(snapshot.subprogrammes).flatMap(([key, entry]) =>
      entry.nodeIds.map((id) => [id, key]),
    ),
  );
  const subprogrammeRows = Object.keys(nodes).filter(
    (id) => nodes[id].kind === "subprogramme",
  );
  assert.ok(subprogrammeRows.length > 200, "openNodes lack kind and code");
  const unbound = [];
  const wrong = [];
  const underOffice = new Set();
  for (const [key, office] of Object.entries(snapshot.entities)) {
    const entity = ppb.entities.find((entry) => entry.id === key.split("|")[0]);
    assert.ok(entity, `no programme budget entity for ${key}`);
    // Rows below the office's own row (a special political mission is
    // itself a "subprogramme" row of Sect. 3 and is bound as the office).
    for (const id of subprogrammeRows) {
      if (!office.nodeIds.some((root) => ancestors(id).includes(root)))
        continue;
      underOffice.add(id);
      const bound = boundTo.get(id);
      if (!bound) {
        unbound.push(id);
        continue;
      }
      const programme = entity.subprogrammes.find(
        (entry) => `${entity.id}:${entry.id}` === bound,
      );
      if (String(programme?.number) !== String(nodes[id].code))
        wrong.push(`${id} → ${bound}`);
    }
  }
  assert.deepEqual(wrong, [], "rows bound to a subprogramme of another number");
  assert.deepEqual(
    unbound.filter((id) => !knownGaps.has(id)),
    [],
    "printed subprogramme rows without their subprogramme",
  );
  assert.deepEqual(
    [...knownGaps.keys()].filter((id) => !unbound.includes(id)),
    [],
    "rows that are bound now: remove them from knownGaps",
  );
  // No row outside every office: the Section 23 components are the
  // Section 23 lines of their implementing offices, and the 1526/2253
  // Monitoring Team (ASM-AQMT, Open UN "ASMT") is bound by its alias.
  const outside = subprogrammeRows.filter(
    (id) =>
      !underOffice.has(id) &&
      !Object.values(snapshot.entities).some((office) =>
        office.nodeIds.includes(id),
      ),
  );
  assert.deepEqual(outside, []);
});

test("the printed rows that A14 and F2 found reach their subprogramme", () => {
  const amounts = Object.fromEntries(
    [
      "oda:4-sp-4",
      "oda:4-sp-5",
      "dmspc:29a-sp-1",
      "dos:29b-sp-2",
      "un-habitat:15-sp-3-strengthened-climate-action-and-improved-urban-environment",
    ].map((key) => [key, snapshot.subprogrammes[key]?.values]),
  );
  assert.deepEqual(amounts, {
    // A/81/6 (Sect. 4), p. 35: "(formerly Information and outreach)".
    "oda:4-sp-4": { regular_budget: 1_429_800, extrabudgetary: 112_100 },
    // "(to be discontinued in 2027)".
    "oda:4-sp-5": { regular_budget: 3_348_200, extrabudgetary: 4_111_100 },
    // "Subprogramme 1. Enterprise resource planning solution, …" (Open UN
    // sum of the printed components).
    "dmspc:29a-sp-1": {
      regular_budget: 9_240_100,
      other_assessed: 18_985_300,
      extrabudgetary: 7_317_700,
    },
    "dos:29b-sp-2": {
      regular_budget: 4_618_100,
      other_assessed: 47_894_400,
      extrabudgetary: 2_711_700,
    },
    // A/81/6 (Sect. 15), p. 37, 2020–2025 structure.
    "un-habitat:15-sp-3-strengthened-climate-action-and-improved-urban-environment":
      { regular_budget: 2_193_100, extrabudgetary: 36_387_700 },
  });
  assert.ok(
    sameProgrammeRow(
      "Subprogramme 2. Supply chain management",
      "Supply chain management",
    ),
  );
  assert.ok(
    sameProgrammeRow(
      "Regional disarmament (to be discontinued in 2027)",
      "Regional disarmament",
    ),
  );
  assert.ok(
    !sameProgrammeRow(
      "Regional disarmament, capacity-building and outreach (formerly Information and outreach)",
      "Information and outreach",
    ),
  );
});

test("the money link opens the subprogramme's regular-budget row (F6)", async () => {
  const { moduleAt } = await import("./moduleAt.mjs");
  const { openBudgetLink } = await moduleAt("src/lib/secretariat-budget.ts");
  const ocha = openBudgetLink(
    snapshot,
    snapshot.subprogrammes["ocha:27-sp-2"].nodeIds,
  );
  assert.equal(
    ocha.label,
    "Coordination of humanitarian action and emergency response",
  );
  assert.match(ocha.href, /programme-of-work~coordination-of-humanitarian/);
  // Open UN reads the year and the stage from the URL (globalYear.ts).
  assert.match(
    ocha.href,
    /^https:\/\/open\.un\.org\/secretariat\/programme-budget\/\?year=2025&stage=expenditure#regular-budget=section-27~/,
  );
  const eca = openBudgetLink(
    snapshot,
    snapshot.subprogrammes["eca:18-sp-3"].nodeIds,
  );
  // The regular-budget row (p. 81), not the "Programme of work" above it.
  assert.match(
    eca.href,
    /technology-innovation-connectivity-and-infrastructur-37b53dd$/,
  );
  // Rows of two subprogrammes still open their common parent.
  const both = openBudgetLink(snapshot, [
    ...snapshot.subprogrammes["ocha:27-sp-2"].nodeIds,
    ...snapshot.subprogrammes["ocha:27-sp-3"].nodeIds,
  ]);
  // Since the Open UN pin of 17 Dec 2026, both rows of each OCHA subprogramme sit under
  // OCHA's "Programme of work".
  assert.equal(both.label, "Programme of work");
  assert.match(
    both.href,
    /office-for-the-coordination-of-humanitarian-affairs~programme-of-work$/,
  );
  // R3: same-numbered subprogrammes of two offices, and two entries of
  // one office with the same number, open a common parent.
  const offices = openBudgetLink(snapshot, [
    ...snapshot.subprogrammes["ocha:27-sp-2"].nodeIds,
    ...snapshot.subprogrammes["desa:9-sp-2"].nodeIds,
  ]);
  assert.notEqual(
    offices.label,
    "Coordination of humanitarian action and emergency response",
  );
  const habitat = openBudgetLink(snapshot, [
    ...snapshot.subprogrammes["un-habitat:15-sp-3"].nodeIds,
    ...snapshot.subprogrammes[
      "un-habitat:15-sp-3-strengthened-climate-action-and-improved-urban-environment"
    ].nodeIds,
  ]);
  assert.equal(habitat.label, "Section-wide allocations");
});

// MO-01: Section 23 (regular programme of technical cooperation). Each
// implementing office has its component as a line of its own; its Section
// 23 results carry that line, and the section is counted once.
test("Section 23: each office's component is its own line, counted once", async () => {
  const { moduleAt } = await import("./moduleAt.mjs");
  const M = await moduleAt("src/components/variants/shared/money/money.ts");
  const lines = Object.entries(snapshot.entities).filter(([key]) =>
    key.endsWith("|section:23"),
  );
  // A/81/6 (Sect. 23), resources by component (thousands of US dollars).
  assert.deepEqual(
    Object.fromEntries(lines.map(([key, entry]) => [key, entry.amount])),
    {
      "desa|section:23": 10_070_000,
      "unctad|section:23": 2_039_500,
      "un-habitat|section:23": 1_316_500,
      "unodc|section:23": 1_081_200,
      "ohchr|section:23": 2_779_900,
      "ocha|section:23": 756_000,
      "eca|section:23": 9_517_400,
      "escap|section:23": 3_783_000,
      "ece|section:23": 2_574_900,
      "eclac|section:23": 5_156_600,
      "escwa|section:23": 5_215_500,
    },
  );
  assert.equal(
    lines.reduce((sum, [, entry]) => sum + entry.amount, 0),
    snapshot.sections["section:23"].amount,
  );
  const result = (subprogramme, section) => ({
    id: `${section}:${subprogramme ?? "office"}`,
    reference: {
      entity: "desa",
      context: subprogramme ? { subprogramme: { id: subprogramme } } : {},
    },
    budgetSection: { id: `section:${section}`, number: section },
  });
  const units = [
    { subprogrammeId: "9-sp-1", results: [result("9-sp-1", "9")] },
    { results: [result(null, "23")] },
  ];
  const office = M.officeMoney(snapshot, "desa", units);
  const sp1 = snapshot.subprogrammes["desa:9-sp-1"].amount;
  const own = snapshot.entities["desa|section:9"].amount;
  // The Section 23 results carry DESA's component, not the office rest.
  assert.equal(office.programmes[1].usd, 10_070_000);
  // The office total is its own lines: Section 9, not the component.
  assert.equal(office.total.usd, own);
  assert.equal(office.separate.usd, 10_070_000);
  assert.equal(M.officeTotal(snapshot, "desa").usd, own);
  // The rest is the Section 9 money that no programme covers.
  assert.equal(Math.round(office.rest.usd), Math.round(own - sp1));
  // Section 23 has office lines now: no "whole section" money besides.
  assert.deepEqual(M.sectionOnlyMoney(snapshot, units[1].results), []);
  // Unfiltered, the selection counts the office and, beside it, the
  // component, each once.
  const all = units.flatMap((unit) => unit.results);
  assert.equal(
    M.selectionMoney({
      budget: snapshot,
      results: all,
      universe: all,
      filtered: false,
    }).usd,
    own + 10_070_000,
  );
});

// MO-08: ODA subprogramme 4 of the 2025 results ("Information and
// outreach") was renamed in the 2027 budget; its 2025 row is labelled
// "... (formerly Information and outreach)" and stays with the renamed
// subprogramme. The old one says where its money is (money.ts).
test("a renamed subprogramme points to the row that holds its 2025 money", async () => {
  const { moduleAt } = await import("./moduleAt.mjs");
  const model = await moduleAt("src/components/variants/shared/money/money.ts");
  const unit = (subprogrammeId, name) => ({
    key: `oda:${subprogrammeId}`,
    subprogrammeId,
    number: 4,
    name,
    entity: { id: "oda", code: "ODA", name: "Office for Disarmament Affairs" },
    results: [],
  });
  assert.equal(
    model.renamedSubprogrammeText(
      snapshot,
      unit("4-sp-4-information-and-outreach", "Information and outreach"),
    ),
    "2025 spending shown under subprogramme 4, renamed Regional disarmament, capacity-building and outreach",
  );
  assert.equal(
    model.renamedSubprogrammeText(
      snapshot,
      unit("4-sp-4", "Regional disarmament, capacity-building and outreach"),
    ),
    null,
  );
});
