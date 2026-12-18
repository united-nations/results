import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const sourceUrl = "https://mandates.un.org/api/v1/programmes";
const inputIndex = process.argv.indexOf("--input");
const bytes =
  inputIndex >= 0
    ? readFileSync(process.argv[inputIndex + 1], "utf8")
    : await fetch(sourceUrl, { signal: AbortSignal.timeout(60000) }).then(
        async (response) => {
          if (!response.ok)
            throw new Error(`Registry API returned ${response.status}`);
          return response.text();
        },
      );
const source = JSON.parse(bytes);
const results = JSON.parse(readFileSync("data/ppb-2027.json", "utf8"));
assert.equal(
  source.budgetVersion.ppb_year,
  results.edition,
  "Registry and Results budget cycles differ",
);
assert(Array.isArray(source.rows));
const normalize = (value) =>
  String(value ?? "")
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const baseSection = (value) => /^(\d+[A-Z]?)/i.exec(value ?? "")?.[1];
const stripProgramme = (value) =>
  value.replace(/^Sub-?programme\s+\d+\s*[.:–—-]?\s*/i, "");
const rows = source.rows
  .map((row) => {
    const path = JSON.parse(row.id);
    const scope = Object.fromEntries(
      Array.from({ length: path.length / 2 }, (_, index) => [
        path[index * 2],
        path[index * 2 + 1],
      ]),
    );
    assert(Number.isInteger(row.count) && row.count >= 0);
    return {
      ...row,
      scope,
      programme: scope.subprogramme ? JSON.parse(scope.subprogramme) : null,
    };
  })
  .filter((row) => row.scope.stream === "ppb");

function entry(row) {
  const params = new URLSearchParams({
    ppb_version: source.budgetVersion.slug,
    budget_document: "ppb",
    cited: "1",
    group: "0",
  });
  if (row.scope.section) params.set("section", row.scope.section);
  if (row.scope.entity) params.set("entity", row.scope.entity);
  if (row.programme) params.set("subprogramme", row.programme[1]);
  return {
    count: row.count,
    href: `https://mandates.un.org/secretariat?${params}`,
    label: row.kind === "entity" ? (row.detail ?? row.label) : row.label,
    rowId: row.id,
  };
}
const preferCitationScopes = (matches) => {
  const cited = matches.filter((row) => row.citationAvailable !== false);
  return cited.length ? cited : matches;
};
const aliases = {
  "asm-aqmt": ["ASMT"],
  eo: ["Ethics Office", "UNEO"],
  ombud: ["UNOMS"],
  sweo: ["UNSDG-SWEO", "UNSDG SWEO"],
  "osrsg-caac": ["SRSG-CAAC"],
  "osrsg-svc": ["SRSG-SVC"],
  "osrsg-vac": ["SRSG-VAC"],
  unyo: ["UN Youth"],
  // The registry files the Section 1 mandates of the resident coordinator
  // system under "DCO" (Development Coordination Office, 10 documents) and
  // keeps an empty "RC system" row for the budget unit. A/81/6 names the
  // budget unit "Resident coordinator system"; the office is part of it.
  rcs: ["RC system", "DCO"],
  "gom-cyprus": ["OSASG-Cyprus"],
};
const snapshot = {
  budgetVersion: source.budgetVersion.slug,
  retrievedAt: new Date().toISOString(),
  sourceUrl,
  sourceSha256: createHash("sha256").update(bytes).digest("hex"),
  countDefinition:
    "Distinct documents cited at the registry budget location, including its subtree. Counts are independent of Results filters. Counts from different locations may overlap and must not be summed.",
  sections: {},
  entities: {},
  subprogrammes: {},
  unmatched: [],
};
for (const section of results.budgetSections) {
  snapshot.sections[section.section] = rows
    .filter(
      (row) =>
        row.kind === "section" &&
        baseSection(row.scope.section) === section.section,
    )
    .map(entry);
}
for (const entity of results.entities) {
  const keys = new Set(
    [
      entity.id,
      entity.code,
      entity.name,
      ...entity.overview.map((section) => section.name),
      ...(aliases[entity.id] ?? []),
    ]
      .filter(Boolean)
      .map(normalize),
  );
  const matchesEntity = (row) =>
    keys.has(normalize(row.scope.entity)) || keys.has(normalize(row.detail));
  const sections = new Set(
    [
      ...entity.overview,
      ...entity.subprogrammes.flatMap((programme) => programme.sections),
    ].map((content) => content.section),
  );
  for (const section of sections) {
    const matches = preferCitationScopes(
      rows.filter(
        (row) =>
          row.kind === "entity" &&
          baseSection(row.scope.section) === section &&
          matchesEntity(row),
      ),
    );
    snapshot.entities[`${section}:${entity.id}`] = matches.map((row) =>
      // The scope is the budget unit, whatever the registry row calls it.
      entity.id === "rcs" ? { ...entry(row), label: entity.name } : entry(row),
    );
  }
  for (const programme of entity.subprogrammes) {
    const sections = new Set(
      programme.sections.map((section) => section.section),
    );
    const candidates = rows.filter(
      (row) =>
        row.kind === "subprogramme" &&
        sections.has(baseSection(row.scope.section)) &&
        row.programme?.[0] === programme.number &&
        normalize(stripProgramme(row.programme[1])) ===
          normalize(programme.name),
    );
    const scoped = candidates.filter((row) => matchesEntity(row));
    const matches = preferCitationScopes(scoped.length ? scoped : candidates);
    if (matches.length === 1) {
      snapshot.subprogrammes[`${entity.id}:${programme.id}`] = [
        entry(matches[0]),
      ];
    } else {
      snapshot.subprogrammes[`${entity.id}:${programme.id}`] = [];
      snapshot.unmatched.push({
        entity: entity.id,
        subprogramme: programme.id,
        title: programme.name,
        reason: matches.length
          ? "ambiguous registry scopes"
          : "no exact registry scope",
      });
    }
  }
}
writeFileSync(
  "data/secretariat-mandates-2027.json",
  `${JSON.stringify(snapshot, null, 2)}\n`,
);
console.log(
  `Retrieved registry counts for ${Object.keys(snapshot.sections).length} sections and ${Object.values(snapshot.subprogrammes).filter((entries) => entries.length).length} subprogrammes; ${snapshot.unmatched.length} subprogramme headings need review.`,
);
