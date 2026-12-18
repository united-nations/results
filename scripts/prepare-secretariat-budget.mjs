import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { sameProgrammeRow } from "./lib/budget-row-match.mjs";

// The Open UN input is pinned: read with `git show <commit>:<path>` from the
// Open UN repository (default ../open; its working tree may hold newer,
// unrelated changes), and its sha256 must equal the pinned value.
// d435db4 (18 Dec 2026, financial-data-v1.11; same as open.un.org) was the newest commit of Open
// UN main that changed this file when it was pinned. Check
// `git log origin/main -- <path>` in Open UN before relying on that.
const sourcePin = {
  commit: "d435db43f263f7a1285b19de20c1c85332584477",
  path: "public/data/budget-ppb-expenditure-2025.json",
  sha256: "7b8582fb61d9df8f484e90b1134305a7041066bdfe8483e6bc4e47ac53211605",
};
const [openRoot = "../open"] = process.argv.slice(2);
const sourcePath = sourcePin.path;
const bytes = execFileSync(
  "git",
  ["-C", resolve(openRoot), "show", `${sourcePin.commit}:${sourcePin.path}`],
  { maxBuffer: 256 * 1024 * 1024 },
);
assert.equal(
  createHash("sha256").update(bytes).digest("hex"),
  sourcePin.sha256,
  `${sourcePin.path} at ${sourcePin.commit} is not the pinned file`,
);
const source = JSON.parse(bytes);
const results = JSON.parse(readFileSync("data/ppb-2027.json"));
assert.equal(source.meta.edition, results.edition);
assert.equal(source.meta.year, 2025);
assert.equal(source.meta.measure, "expenditure");
const fundingSources = ["regular_budget", "other_assessed", "extrabudgetary"];
assert.deepEqual(source.meta.fundingSources, fundingSources);

const normalize = (value) =>
  String(value ?? "")
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const index = (rows, names) => {
  const map = new Map();
  for (const row of rows)
    for (const name of names(row)) {
      const key = normalize(name);
      if (key) map.set(key, [...(map.get(key) ?? []), row]);
    }
  return (names) => [
    ...new Set(names.flatMap((name) => map.get(normalize(name)) ?? [])),
  ];
};
// Names that Open UN prints differently from the results data (the same
// table as scripts/prepare-secretariat-mandates.mjs). ASM-AQMT: Open UN
// gives the acronym ASMT and the label "... pursuant to Security Council
// resolutions 1526 ...".
const aliases = {
  "asm-aqmt": ["ASMT"],
  eo: ["Ethics Office", "UNEO"],
  ombud: ["UNOMS"],
  sweo: ["UNSDG-SWEO", "UNSDG SWEO"],
  "osrsg-caac": ["SRSG-CAAC"],
  "osrsg-svc": ["SRSG-SVC"],
  "osrsg-vac": ["SRSG-VAC"],
  unyo: ["UN Youth"],
  rcs: ["RC system"],
  "gom-cyprus": ["OSASG-Cyprus"],
};
for (const id of Object.keys(aliases))
  assert.ok(
    results.entities.some((entity) => entity.id === id),
    `alias for unknown entity ${id}`,
  );
const localMatch = index(results.entities, (entity) => [
  entity.id,
  entity.name,
  entity.code,
  ...(aliases[entity.id] ?? []),
  ...entity.overview.map((section) => section.name),
]);
const byId = new Map(source.nodes.map((node) => [node.id, node]));
const children = Map.groupBy(source.nodes, (node) => node.parentId);
const namesFor = (node) => [
  node.entity?.name,
  node.entity?.acronym,
  node.label,
];
const sectionOf = (node) => {
  let current = node;
  while (current && current.tier !== "section")
    current = byId.get(current.parentId);
  return current;
};
const sectionKeyOf = (node) => {
  const section = sectionOf(node);
  return `section:${section.code}`;
};
const descendants = (node) =>
  (children.get(node.id) ?? []).flatMap((child) => [
    child,
    ...descendants(child),
  ]);
// ITC reports its extrabudgetary spending in Swiss francs. The source gives
// the printed CHF amount and its US dollar equivalent at the rate that the
// budget document applies to the same year's expenditure (CHF 0.8322 per
// USD for 2025, A/81/6 (Sect. 13), table 13.5, footnote a); the expenditure
// values (`extrabudgetary`, `amount`) already hold that US dollar
// equivalent. The site shows `amount` as US dollars and never converts the
// francs again.
const chfOf = (node) => {
  const { amount, usdEquivalent, chfPerUsd, rateYear } = node.chf;
  for (const [name, value] of Object.entries({ amount, usdEquivalent }))
    assert.ok(Number.isFinite(value), `${node.id}: chf.${name} ${value}`);
  const rate = Number(chfPerUsd);
  assert.ok(
    Number.isFinite(rate) && rate > 0,
    `${node.id}: chfPerUsd ${chfPerUsd}`,
  );
  assert.ok(Number.isInteger(rateYear), `${node.id}: rateYear ${rateYear}`);
  // The US dollars are the francs at the stated rate (to the cent).
  assert.ok(
    Math.abs(amount / rate - usdEquivalent) < 0.01,
    `${node.id}: CHF ${amount} / ${rate} is not USD ${usdEquivalent}`,
  );
  const extrabudgetary = node.metricValues?.expenditure?.extrabudgetary;
  assert.ok(
    typeof extrabudgetary === "number" &&
      extrabudgetary >= usdEquivalent - 0.01,
    `${node.id}: extrabudgetary ${extrabudgetary} does not hold the CHF equivalent`,
  );
  return { amount, usdEquivalent, chfPerUsd: rate, rateYear };
};
const sumChf = (a, b) => {
  if (!a || !b) return a ?? b;
  assert.equal(a.chfPerUsd, b.chfPerUsd, "Two CHF rates in one sum");
  assert.equal(a.rateYear, b.rateYear, "Two CHF rate years in one sum");
  return {
    amount: a.amount + b.amount,
    usdEquivalent: a.usdEquivalent + b.usdEquivalent,
    chfPerUsd: a.chfPerUsd,
    rateYear: a.rateYear,
  };
};
const record = (node) => {
  const values = Object.fromEntries(
    fundingSources.flatMap((key) => {
      const value = node.metricValues?.expenditure?.[key];
      return typeof value === "number" ? [[key, value]] : [];
    }),
  );
  if (!Object.keys(values).length) return null;
  return {
    amount: Object.values(values).reduce((sum, value) => sum + value, 0),
    values,
    ...(node.chf ? { chf: chfOf(node) } : {}),
    nodeIds: [node.id],
    sources: [
      ...new Set(
        fundingSources.flatMap((key) =>
          (node.metricSources?.expenditure?.[key] ?? []).map(
            (item) => item.url,
          ),
        ),
      ),
    ],
  };
};
const add = (target, key, node) => {
  const entry = record(node);
  if (!entry) return;
  const previous = target[key];
  if (!previous) {
    target[key] = entry;
    return;
  }
  const values = Object.fromEntries(
    fundingSources.flatMap((key) => {
      const reported = [previous.values[key], entry.values[key]].filter(
        (value) => typeof value === "number",
      );
      return reported.length
        ? [[key, reported.reduce((sum, value) => sum + value, 0)]]
        : [];
    }),
  );
  const chf = sumChf(previous.chf, entry.chf);
  target[key] = {
    amount: previous.amount + entry.amount,
    values,
    ...(chf ? { chf } : {}),
    nodeIds: [...previous.nodeIds, ...entry.nodeIds],
    sources: [...new Set([...previous.sources, ...entry.sources])],
  };
};
const snapshot = {
  year: source.meta.year,
  label: source.meta.scopeLabel,
  total: source.meta.total,
  source: {
    file: sourcePath,
    sha256: createHash("sha256").update(bytes).digest("hex"),
    commit: sourcePin.commit,
    release: source.meta.source.release,
    document: source.meta.documentUrl,
  },
  fundingSources,
  sections: {},
  entities: {},
  subprogrammes: {},
  openNodes: Object.fromEntries(
    source.nodes.map((node) => [
      node.id,
      {
        parentId: node.parentId,
        label: node.label,
        available: true,
        // For the row test and the link: the kind and printed number of the
        // row, and whether it holds regular-budget money.
        kind: node.kind ?? null,
        code: node.code ?? null,
        regularBudget:
          typeof node.metricValues?.expenditure?.regular_budget === "number",
      },
    ]),
  ),
};
// Section totals are the published financial scopes, independent of priorities.
for (const node of source.nodes.filter((node) => node.tier === "section")) {
  add(snapshot.sections, `section:${node.code}`, node);
}

// Bind an entity to its highest printed financial scope, never both a parent
// and its descendants. Subprogramme matches also require its number and title.
for (const entity of results.entities) {
  const candidates = source.nodes
    .filter((node) => node.tier === "budget_unit" || node.entity)
    .filter((node) => {
      const matches = localMatch(namesFor(node));
      return matches.length === 1 && matches[0] === entity;
    });
  const roots = candidates.filter(
    (node) =>
      !candidates.some(
        (parent) => parent !== node && descendants(parent).includes(node),
      ),
  );
  for (const node of roots) {
    add(snapshot.entities, `${entity.id}|${sectionKeyOf(node)}`, node);
    for (const programme of entity.subprogrammes) {
      const matches = descendants(node).filter(
        (child) =>
          child.kind === "subprogramme" &&
          String(child.code) === String(programme.number) &&
          sameProgrammeRow(child.label, programme.name),
      );
      const highest = matches.filter(
        (child) =>
          !matches.some(
            (parent) => parent !== child && descendants(parent).includes(child),
          ),
      );
      for (const child of highest)
        add(snapshot.subprogrammes, `${entity.id}:${programme.id}`, child);
    }
  }
}

// Section 23 (regular programme of technical cooperation): one component
// per implementing office (DESA, UNCTAD, ..., ESCWA). Its results count
// for that office (src/lib/programme-budget.ts withTechnicalCooperation),
// so each component row is the office's Section 23 line:
// `<office>|section:23`. The office's whole amount then includes it, and
// the section is counted once, through the 11 offices.
{
  const officeByName = new Map(
    results.entities.map((entity) => [entity.name, entity]),
  );
  const section23 = source.nodes.find(
    (node) => node.tier === "section" && String(node.code) === "23",
  );
  const rows = descendants(section23).filter(
    (node) => node.kind === "subprogramme",
  );
  let bound = 0;
  for (const unit of results.entities.filter(
    (entity) => entity.kind === "budget-unit",
  ))
    for (const component of unit.overview.filter(
      (content) => content.section === "23",
    )) {
      const names = new Set(
        [...component.performance, ...component.planned].map(
          (result) => result.implementingEntity?.name,
        ),
      );
      assert.equal(names.size, 1, `Section 23 ${component.name}: offices`);
      const office = officeByName.get([...names][0]);
      assert.ok(office, `Section 23 ${component.name}: no office`);
      const matches = rows.filter(
        (node) =>
          normalize(node.label) === normalize(component.component) &&
          normalize(byId.get(node.parentId).label) === normalize(unit.name),
      );
      assert.equal(matches.length, 1, `Section 23 ${component.name}: rows`);
      const key = `${office.id}|section:23`;
      assert.ok(!snapshot.entities[key], `${key} twice`);
      add(snapshot.entities, key, matches[0]);
      bound += 1;
    }
  assert.equal(bound, 11, "Section 23: 11 components");
  const sum = Object.entries(snapshot.entities)
    .filter(([key]) => key.endsWith("|section:23"))
    .reduce((total, [, entry]) => total + entry.amount, 0);
  assert.equal(sum, snapshot.sections["section:23"].amount);
}

// Every entity with results has 2025 money, unless the budget prints a
// dash for it (reviewed list). A name that matches no Open UN row fails
// here instead of showing "No reported expenditure".
const printedNil = {
  "poe-iran":
    "A/81/6 (Sect. 3)/Add.1, table 6: Panel of Experts on Iran, 2025 expenditure printed as a dash",
  "senior-representative-for-the-implementation-of-security-council-resolution-2792-2025":
    "A/81/6 (Sect. 3)/Add.1, table 6: Senior Representative (resolution 2792 (2025)), 2025 expenditure printed as a dash",
};
const hasResults = (value) =>
  Array.isArray(value)
    ? value.some(hasResults)
    : value && typeof value === "object"
      ? Object.entries(value).some(([key, child]) =>
          ["performance", "planned"].includes(key)
            ? Array.isArray(child) && child.length > 0
            : hasResults(child),
        )
      : false;
for (const entity of results.entities) {
  // Section 23 budget units: their results and money belong to the
  // implementing offices (above).
  if (entity.kind === "budget-unit") continue;
  if (!hasResults(entity)) continue;
  const amount = Object.entries(snapshot.entities)
    .filter(([key]) => key.startsWith(`${entity.id}|`))
    .reduce((sum, [, entry]) => sum + entry.amount, 0);
  if (printedNil[entity.id])
    assert.equal(amount, 0, `${entity.id} now has money: review printedNil`);
  else
    assert.ok(
      amount > 0,
      `${entity.id} (${entity.name}) has results but no 2025 expenditure row in Open UN: add an alias or a reviewed printedNil entry`,
    );
}

writeFileSync(
  "data/secretariat-expenditure-2025.json",
  `${JSON.stringify(snapshot, null, 2)}\n`,
);
console.log(
  `Prepared ${snapshot.year} RB/OA/XB expenditure: ${Object.keys(snapshot.sections).length} sections and ${Object.keys(snapshot.subprogrammes).length} subprogramme allocations. No priority-area totals are inferred.`,
);
