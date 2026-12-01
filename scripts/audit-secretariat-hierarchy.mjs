import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const load = (path) => {
  const contents = readFileSync(new URL(path, import.meta.url));
  return {
    data: JSON.parse(contents),
    sha256: createHash("sha256").update(contents).digest("hex"),
  };
};
const snapshot = load("../data/ppb-2027.json");
const deliverables = load("../public/data/secretariat-deliverables-2027.json");

// Match budget-result-index: one card per performance/planned result, without
// duplicating records for their beneficiary or location tags.
const results = snapshot.data.entities.flatMap((entity) =>
  [
    ...entity.overview.map((content) => ({ content, subprogramme: null })),
    ...entity.subprogrammes.flatMap((subprogramme) =>
      subprogramme.sections.map((content) => ({ content, subprogramme })),
    ),
  ].flatMap(({ content, subprogramme }) =>
    ["performance", "planned"].flatMap((kind) =>
      content[kind].map(() => ({
        entity,
        kind,
        section: content.section,
        subprogramme,
      })),
    ),
  ),
);

function counts(rows) {
  const outsideSubprogramme = rows.filter((row) => !row.subprogramme).length;
  return {
    total: rows.length,
    inSubprogramme: rows.length - outsideSubprogramme,
    outsideSubprogramme,
    outsidePercent: rows.length
      ? Number(((100 * outsideSubprogramme) / rows.length).toFixed(1))
      : 0,
  };
}

const byEntity = [...Map.groupBy(results, (row) => row.entity.id)].map(
  ([id, rows]) => ({
    id,
    name: rows[0].entity.name,
    priority: rows[0].entity.mainPriority ?? "Other",
    sections: [...new Set(rows.map((row) => row.section))],
    ...counts(rows),
  }),
);

console.log(
  JSON.stringify(
    {
      sources: {
        results: { path: "data/ppb-2027.json", sha256: snapshot.sha256 },
        deliverables: {
          path: "public/data/secretariat-deliverables-2027.json",
          sha256: deliverables.sha256,
        },
      },
      results: {
        ...counts(results),
        entities: byEntity.length,
        entitiesOnlyOutside: byEntity.filter((entity) => !entity.inSubprogramme)
          .length,
        entitiesMixed: byEntity.filter(
          (entity) => entity.inSubprogramme && entity.outsideSubprogramme,
        ).length,
        byKind: [...Map.groupBy(results, (row) => row.kind)].map(
          ([kind, rows]) => ({ kind, ...counts(rows) }),
        ),
        byPriority: [
          ...Map.groupBy(results, (row) => row.entity.mainPriority ?? "Other"),
        ].map(([priority, rows]) => ({ priority, ...counts(rows) })),
        byEntity,
      },
      deliverables: {
        ...counts(deliverables.data.records),
        bySourceLevel: [
          ...Map.groupBy(deliverables.data.records, (row) => row.sourceLevel),
        ].map(([sourceLevel, rows]) => ({ sourceLevel, ...counts(rows) })),
      },
    },
    null,
    2,
  ),
);
