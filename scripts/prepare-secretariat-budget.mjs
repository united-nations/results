import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { sameProgrammeRow } from "./lib/budget-row-match.mjs";

const [openRoot = "../open"] = process.argv.slice(2);
const sourcePath = "public/data/budget-ppb-expenditure-2025.json";
const bytes = readFileSync(resolve(openRoot, sourcePath));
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
const localMatch = index(results.entities, (entity) => [
  entity.id,
  entity.name,
  entity.code,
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
    ...(node.chf
      ? {
          chf: { amount: node.chf.amount, usdForLayout: node.chf.usdForLayout },
        }
      : {}),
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
  const chf =
    previous.chf || entry.chf
      ? {
          amount: (previous.chf?.amount ?? 0) + (entry.chf?.amount ?? 0),
          usdForLayout:
            (previous.chf?.usdForLayout ?? 0) + (entry.chf?.usdForLayout ?? 0),
        }
      : undefined;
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
    release: source.meta.source.url,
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
writeFileSync(
  "data/secretariat-expenditure-2025.json",
  `${JSON.stringify(snapshot, null, 2)}\n`,
);
console.log(
  `Prepared ${snapshot.year} RB/OA/XB expenditure: ${Object.keys(snapshot.sections).length} sections and ${Object.keys(snapshot.subprogrammes).length} subprogramme allocations. No priority-area totals are inferred.`,
);
