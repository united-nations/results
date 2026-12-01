import type { ExplorerResult } from "@/lib/result-explorer";
import type { SecretariatContext } from "@/lib/secretariat-context";
import { beneficiaryColors } from "@/lib/beneficiary-colors";
import { normalizeSearchText } from "@/lib/search-text";
import {
  entityLabel,
  shortEntityName,
  type ProgrammeUnit,
} from "../shared/units";

export type Reading = "topic" | "beneficiary" | "place" | "budget" | "entity";
export const readings: Reading[] = [
  "topic",
  "beneficiary",
  "place",
  "budget",
  "entity",
];
export type KindFilter = "all" | "performance" | "planned";

export type NodeKind =
  | "priority"
  | "beneficiary-group"
  | "beneficiary"
  | "place"
  | "search"
  | "part"
  | "section"
  | "entity"
  | "unit";

export type TreeNode = {
  /** Semantic id, unique among siblings ("entity:dppa", "unit:dppa:2", …). */
  id: string;
  /** Semantic ids that identify the same thing in another reading. */
  aliases: string[];
  /** Ids from the root to this node, joined with "/". Unique in a reading. */
  path: string;
  kind: NodeKind;
  label: string;
  caption?: string;
  /** Full name for the reading pane and the hover title. */
  title: string;
  depth: number;
  parent?: TreeNode;
  children: TreeNode[];
  /** Programme units under this node, in reading order. */
  units: ProgrammeUnit[];
  /** Restricts the units' results, e.g. to one beneficiary group. */
  filter?: (result: ExplorerResult) => boolean;
  /** Results of the node (after `filter`), in unit order. */
  results: ExplorerResult[];
  counts: Record<KindFilter, number>;
  searchText: string;
  priority?: string;
  entityId?: string;
  sectionNumber?: string;
};

type Draft = Omit<
  TreeNode,
  "path" | "depth" | "parent" | "children" | "results" | "counts" | "searchText"
> & { children?: Draft[] };

function countKinds(results: ExplorerResult[]) {
  let performance = 0;
  for (const result of results)
    if (result.kind === "performance") performance++;
  return {
    all: results.length,
    performance,
    planned: results.length - performance,
  };
}

function finish(drafts: Draft[], parent?: TreeNode): TreeNode[] {
  return drafts.map((draft) => {
    const { children = [], ...rest } = draft;
    const results = draft.units.flatMap((unit) =>
      draft.filter ? unit.results.filter(draft.filter) : unit.results,
    );
    const node: TreeNode = {
      ...rest,
      path: parent ? `${parent.path}/${draft.id}` : draft.id,
      depth: parent ? parent.depth + 1 : 0,
      parent,
      children: [],
      results,
      counts: countKinds(results),
      searchText: normalizeSearchText(
        [draft.label, draft.caption, draft.title].filter(Boolean).join(" "),
      ),
    };
    node.children = finish(children, node);
    return node;
  });
}

const unitId = (unit: ProgrammeUnit) => `unit:${unit.key}`;

/** Subprogramme name, or the short name of an entity without subprogrammes. */
export function unitLabel(unit: ProgrammeUnit) {
  return unit.subprogrammeId ? unit.name : shortEntityName(unit.entity.name);
}

/** Units with the most matching results first, then by name. With `spread`,
 * units whose matching results name fewer places come first. */
function sortUnits(
  units: ProgrammeUnit[],
  filter?: (result: ExplorerResult) => boolean,
  spread?: (result: ExplorerResult) => number,
) {
  return units
    .map((unit) => {
      const matching = filter ? unit.results.filter(filter) : unit.results;
      return {
        unit,
        count: matching.length,
        spread: spread
          ? Math.min(...matching.map(spread), Number.POSITIVE_INFINITY)
          : 0,
        label: unitLabel(unit),
      };
    })
    .filter((entry) => entry.count > 0)
    .sort(
      (a, b) =>
        a.spread - b.spread ||
        b.count - a.count ||
        a.label.localeCompare(b.label, "en", { sensitivity: "base" }),
    )
    .map((entry) => entry.unit);
}

function unitDraft(
  unit: ProgrammeUnit,
  options: {
    label?: string;
    caption?: string | null;
    filter?: Draft["filter"];
  } = {},
): Draft {
  return {
    id: unitId(unit),
    aliases: unit.subprogrammeId
      ? [unitId(unit)]
      : [unitId(unit), `entity:${unit.entity.id}`],
    kind: "unit",
    label: options.label ?? unitLabel(unit),
    caption:
      options.caption === null
        ? undefined
        : (options.caption ??
          (unit.entity.code && unit.entity.code !== unitLabel(unit)
            ? unit.entity.code
            : undefined)),
    title: unit.name,
    units: [unit],
    filter: options.filter,
    priority: unit.priority,
    entityId: unit.entity.id,
    sectionNumber: unit.section?.number,
  };
}

/** An entity with its subprogrammes, or a single row when it has none. */
function entityDraft(units: ProgrammeUnit[], sectionNumber?: string): Draft {
  const entity = units[0].entity;
  const label = entityLabel(entity);
  const ordered = [...units].sort((a, b) => (a.number ?? 0) - (b.number ?? 0));
  const only = ordered.length === 1 && !ordered[0].subprogrammeId;
  return {
    id: `entity:${entity.id}`,
    aliases: only
      ? [`entity:${entity.id}`, unitId(ordered[0])]
      : [`entity:${entity.id}`],
    kind: "entity",
    label,
    caption: label !== entity.name ? shortEntityName(entity.name) : undefined,
    title: entity.name,
    units: ordered,
    entityId: entity.id,
    sectionNumber: sectionNumber ?? ordered[0].section?.number,
    children: only
      ? []
      : ordered.map((unit) =>
          unitDraft(unit, {
            label: unit.subprogrammeId
              ? `${unit.number ? `${unit.number}. ` : ""}${unit.name}`
              : `${label} (no subprogramme)`,
            caption: null,
          }),
        ),
  };
}

function byEntityLabel(a: ProgrammeUnit[], b: ProgrammeUnit[]) {
  return entityLabel(a[0].entity).localeCompare(
    entityLabel(b[0].entity),
    "en",
    { sensitivity: "base" },
  );
}

function topics(units: ProgrammeUnit[], context: SecretariatContext): Draft[] {
  return context.priorities.flatMap((priority) => {
    const members = sortUnits(
      units.filter((unit) => unit.priority === priority.name),
    );
    if (!members.length) return [];
    return [
      {
        id: `priority:${priority.name}`,
        aliases: [`priority:${priority.name}`],
        kind: "priority" as const,
        label: priority.shortName,
        title: priority.name,
        units: members,
        priority: priority.name,
        children: members.map((unit) => unitDraft(unit)),
      },
    ];
  });
}

const memberStates = "Member States in ";

function beneficiaries(units: ProgrammeUnit[]): Draft[] {
  const order = Object.keys(beneficiaryColors).map((name) =>
    name.toLowerCase(),
  );
  const values = [
    ...new Set(
      units.flatMap((unit) => unit.results.flatMap((r) => r.beneficiaries)),
    ),
  ].sort((a, b) => {
    const rank = (value: string) => {
      const index = order.indexOf(value.toLowerCase());
      return index < 0 ? order.length : index;
    };
    return rank(a) - rank(b) || a.localeCompare(b);
  });
  const group = (
    value: string,
    filter: (result: ExplorerResult) => boolean,
    label: string,
  ): Draft => {
    const members = sortUnits(units, filter);
    return {
      id: `beneficiary:${value}`,
      aliases: [`beneficiary:${value}`],
      kind: "beneficiary",
      label,
      title: value === "Enabling" ? "Enabling work" : value,
      units: members,
      filter,
      children: members.map((unit) => unitDraft(unit, { filter })),
    };
  };
  const drafts: Draft[] = [];
  const regions = values.filter((value) => value.startsWith(memberStates));
  for (const value of values) {
    if (value.startsWith(memberStates)) {
      if (value !== regions[0]) continue;
      const isMemberState = (result: ExplorerResult) =>
        result.beneficiaries.some((entry) => entry.startsWith(memberStates));
      drafts.push({
        id: "beneficiary:Member States",
        aliases: ["beneficiary:Member States"],
        kind: "beneficiary-group",
        label: "Member States",
        title: "Member States",
        units: sortUnits(units, isMemberState),
        filter: isMemberState,
        children: regions.map((region) =>
          group(
            region,
            (result) => result.beneficiaries.includes(region),
            region.slice(memberStates.length),
          ),
        ),
      });
      continue;
    }
    drafts.push(
      group(
        value,
        (result) => result.beneficiaries.includes(value),
        value === "Enabling" ? "Enabling work" : value,
      ),
    );
  }
  const untagged = (result: ExplorerResult) => !result.beneficiaries.length;
  if (units.some((unit) => unit.results.some(untagged)))
    drafts.push(group("No beneficiary tag", untagged, "No beneficiary tag"));
  return drafts;
}

function budget(units: ProgrammeUnit[]): Draft[] {
  const parts = [...Map.groupBy(units, (unit) => unit.part?.number ?? "")].sort(
    ([, a], [, b]) => (a[0].part?.order ?? 999) - (b[0].part?.order ?? 999),
  );
  return parts.map(([number, partUnits]) => {
    const part = partUnits[0].part;
    const sections = [
      ...Map.groupBy(partUnits, (unit) => unit.section?.number ?? ""),
    ].sort(([a], [b]) => a.localeCompare(b, "en", { numeric: true }));
    return {
      id: `part:${number}`,
      aliases: [`part:${number}`],
      kind: "part" as const,
      label: part ? `Part ${part.number} · ${part.title}` : "Other",
      title: part ? `Part ${part.number} · ${part.title}` : "Other",
      units: sections.flatMap(([, members]) => members),
      children: sections.map(([sectionNumber, sectionUnits]) => {
        const section = sectionUnits[0].section;
        const entities = [
          ...Map.groupBy(sectionUnits, (unit) => unit.entity.id).values(),
        ].sort(byEntityLabel);
        return {
          id: `section:${sectionNumber}`,
          aliases: [`section:${sectionNumber}`],
          kind: "section" as const,
          label: section
            ? `${section.number} · ${section.name}`
            : sectionNumber,
          title: section
            ? `Section ${section.number}. ${section.name}`
            : sectionNumber,
          units: entities.flat(),
          sectionNumber,
          children: entities.map((members) =>
            entityDraft(members, sectionNumber),
          ),
        };
      }),
    };
  });
}

function entities(units: ProgrammeUnit[]): Draft[] {
  return [...Map.groupBy(units, (unit) => unit.entity.id).values()]
    .sort(byEntityLabel)
    .map((members) => entityDraft(members));
}

export const locationCount = (result: ExplorerResult) =>
  Array.isArray(result.locations) ? result.locations.length : 1000;

function places(
  units: ProgrammeUnit[],
  context: SecretariatContext,
  locationNames: Record<string, string>,
): Draft[] {
  const name = (code: string) => locationNames[code] ?? code;
  const byName = (a: string, b: string) =>
    name(a).localeCompare(name(b), "en", { sensitivity: "base" });
  const regions = new Map<string, Map<string, Set<string>>>();
  const other = new Set<string>();
  for (const unit of units)
    for (const result of unit.results) {
      if (!Array.isArray(result.locations)) continue;
      for (const code of result.locations) {
        const entry = context.countryRegions[code];
        if (!entry) {
          other.add(code);
          continue;
        }
        const subregions = regions.get(entry.region) ?? new Map();
        regions.set(entry.region, subregions);
        const codes = subregions.get(entry.subregion) ?? new Set<string>();
        subregions.set(entry.subregion, codes);
        codes.add(code);
      }
    }
  const inCodes = (codes: Set<string>) => (result: ExplorerResult) =>
    Array.isArray(result.locations) &&
    result.locations.some((code) => codes.has(code));
  const place = (
    id: string,
    label: string,
    filter: (result: ExplorerResult) => boolean,
    children?: Draft[],
  ): Draft => {
    const members = sortUnits(units, filter, locationCount);
    return {
      id,
      aliases: [id],
      kind: "place",
      label,
      title: label,
      units: members,
      filter,
      children: children ?? members.map((unit) => unitDraft(unit, { filter })),
    };
  };
  const country = (code: string) =>
    place(`place:${code}`, name(code), inCodes(new Set([code])));
  const drafts: Draft[] = [];
  drafts.push(
    place("place:global", "Global", (result) => result.locations === "global"),
  );
  for (const [region, subregions] of [...regions].sort(([a], [b]) =>
    a.localeCompare(b),
  )) {
    const all = new Set(
      [...subregions.values()].flatMap((codes) => [...codes]),
    );
    drafts.push(
      place(
        `place:region:${region}`,
        region,
        inCodes(all),
        [...subregions]
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([subregion, codes]) =>
            place(
              `place:subregion:${subregion}`,
              subregion,
              inCodes(codes),
              [...codes].sort(byName).map(country),
            ),
          ),
      ),
    );
  }
  if (other.size)
    drafts.push(
      place(
        "place:other",
        "Other countries and territories",
        inCodes(other),
        [...other].sort(byName).map(country),
      ),
    );
  drafts.push(
    place(
      "place:none",
      "No location tags",
      (result) => result.locations !== "global" && !result.locations?.length,
    ),
  );
  return drafts.filter((draft) => draft.units.length);
}

export function buildReading(
  reading: Reading,
  units: ProgrammeUnit[],
  context: SecretariatContext,
  locationNames: Record<string, string>,
): TreeNode[] {
  const drafts =
    reading === "topic"
      ? topics(units, context)
      : reading === "beneficiary"
        ? beneficiaries(units)
        : reading === "place"
          ? places(units, context, locationNames)
          : reading === "budget"
            ? budget(units)
            : entities(units);
  return finish(drafts);
}

/** A node outside the tree: the results that match a search. */
export function resultsNode(
  units: ProgrammeUnit[],
  filter: (result: ExplorerResult) => boolean,
  title: string,
): TreeNode {
  return finish([
    {
      id: "search",
      aliases: [],
      kind: "search",
      label: title,
      title,
      units: sortUnits(units, filter),
      filter,
    },
  ])[0];
}

export function* walk(nodes: TreeNode[]): Generator<TreeNode> {
  for (const node of nodes) {
    yield node;
    yield* walk(node.children);
  }
}

export function ancestors(node: TreeNode) {
  const list: TreeNode[] = [];
  for (let current = node.parent; current; current = current.parent)
    list.unshift(current);
  return list;
}
