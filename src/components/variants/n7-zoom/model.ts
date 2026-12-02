import type { ExplorerResult } from "@/lib/result-explorer";
import { figureHasUnit } from "@/lib/result-highlight";
import type {
  PriorityContext,
  SecretariatContext,
} from "@/lib/secretariat-context";
import type { SecretariatBudget } from "@/lib/secretariat-budget";
import {
  priorityAreaPhoto,
  type PriorityAreaPhoto,
} from "@/lib/priority-area-context";
import {
  buildProgrammeUnits,
  entityLabel,
  shortEntityName,
  type ProgrammeUnit,
} from "../shared/units";
import {
  officeMoney,
  sectionOnlyMoney,
  sumMoney,
  type Money,
  type SectionOnlyMoney,
} from "../shared/money";
import {
  areaShortName,
  areaStyle,
  otherAreaColor,
  type AreaStyle,
} from "@/components/look";

export type { Money };

export type SizeBy = "results" | "money" | "regular";
export type LabelMode = "names" | "acronyms";

export type Area = PriorityContext & {
  /** One short name for the area (areaShortName), e.g. "Peace and
   * Security", "Other work". */
  title: string;
  photo: PriorityAreaPhoto | undefined;
  /** Shared area tokens (--area, --area-ink, --area-strong, tints). */
  style: AreaStyle;
};

/** Results of offices without a main priority area. */
export const otherPriority = "Other";

export const peaceArea = "Maintenance of international peace and security";

export type ZoomNode = {
  id: string;
  kind: "root" | "area" | "office" | "more" | "unit" | "rest";
  area: Area | null;
  unit?: ProgrammeUnit;
  /** The office (entity) of an office or rest node. */
  entity?: ProgrammeUnit["entity"];
  /** All results below this node, the most telling first within each unit. */
  results: ExplorerResult[];
  /** 2025 expenditure, all sources. Offices count their whole budget line
   * (programmes with results plus a "rest" child for everything else), so
   * every level adds up on the same basis. Null when not reported. */
  money: Money | null;
  /** A programme without money of its own whose office reports spending
   * for the office as a whole (in the office's rest). */
  officeOnly?: boolean;
  /** A programme (budget line) whose money is reported only for its whole
   * budget section (Section 23); also set on that section's rest node. */
  section?: SectionOnlyMoney;
  /** Rest nodes: ids of the programmes whose spending is in this rest. */
  covers?: string[];
  children: ZoomNode[];
};

function slug(text: string) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function nodesMoney(nodes: ZoomNode[]): Money | null {
  return sumMoney(nodes.map((node) => node.money));
}

function buildOffice(
  areaId: string,
  area: Area,
  members: ZoomNode[],
  budget: SecretariatBudget,
): ZoomNode {
  const entity = members[0].unit!.entity;
  const id = `${areaId}/office:${entity.id}`;
  const money = officeMoney(
    budget,
    entity.id,
    members.map((member) => member.unit!),
  );
  members.forEach((member, index) => {
    member.money = money.programmes[index];
    member.officeOnly = member.money === null && money.rest !== null;
  });
  const children = [...members];
  if (money.rest)
    children.push({
      id: `${id}/rest`,
      kind: "rest",
      area,
      entity,
      results: [],
      money: money.rest,
      covers: members
        .filter((member) => member.money === null)
        .map((member) => member.id),
      children: [],
    });
  return {
    id,
    kind: "office",
    area,
    entity,
    results: members.flatMap((member) => member.results),
    money: money.total,
    children,
  };
}

export function buildTree(
  results: ExplorerResult[],
  context: SecretariatContext,
  budget: SecretariatBudget,
): ZoomNode {
  const byPriority = Map.groupBy(results, (result) => result.priority);
  // The areas of the annual report, then "Other work" (offices without a
  // main priority area), so that the map holds every result.
  const priorities: PriorityContext[] = [
    ...context.priorities,
    {
      name: otherPriority,
      shortName: "Other work",
      color: otherAreaColor,
      goals: [],
      context: [],
    },
  ];
  const areas = priorities.flatMap((priority): ZoomNode[] => {
    const areaResults = byPriority.get(priority.name) ?? [];
    if (!areaResults.length) return [];
    const area: Area = {
      ...priority,
      title: areaShortName(priority.name, context),
      photo: priorityAreaPhoto(priority.name),
      style: areaStyle(priority.name, context),
    };
    const id = `area:${slug(priority.shortName)}`;
    const units = buildProgrammeUnits(areaResults, context).map(
      (unit): ZoomNode => {
        return {
          id: `${id}/${unit.key}`,
          kind: "unit",
          area,
          unit,
          results: unit.results,
          // Set by buildOffice, by the shared money rule.
          money: null,
          children: [],
        };
      },
    );
    // Group the programmes by office, as in the programme budget.
    const offices = [
      ...Map.groupBy(units, (unit) => unit.unit!.entity.id).values(),
    ].map((members) => buildOffice(id, area, members, budget));
    // Budget lines with money only for their whole budget section (Other
    // work, Section 23): one tile for the section's money.
    const sections = sectionOnlyMoney(budget, areaResults).map(
      (section): ZoomNode => {
        const covered = units.filter((unit) =>
          section.entityIds.includes(unit.unit!.entity.id),
        );
        for (const unit of covered) unit.section = section;
        return {
          id: `${id}/${section.sectionId}`,
          kind: "rest",
          area,
          results: [],
          money: section.money,
          section,
          covers: covered.map((unit) => unit.id),
          children: [],
        };
      },
    );
    const children = [...offices, ...sections];
    return [
      {
        id,
        kind: "area",
        area,
        results: units.flatMap((unit) => unit.results),
        money: nodesMoney(children),
        children,
      },
    ];
  });
  const placed = areas.reduce((sum, area) => sum + area.results.length, 0);
  if (placed !== results.length)
    throw new Error(
      `Zoom map: ${results.length - placed} results have a priority area that the map does not know.`,
    );
  return {
    id: "root",
    kind: "root",
    area: null,
    results: areas.flatMap((area) => area.results),
    money: nodesMoney(areas),
    children: areas,
  };
}

export type Size = {
  /** Tile size: matching results, or US dollars. */
  value: number;
  matching: number;
  /** Swiss francs that come on top of `value` (not converted). */
  chf: number;
};

/** Size of every node for one filter and size measure. */
export type Measure = {
  sizes: Map<string, Size>;
  sizeBy: SizeBy;
  filtered: boolean;
};

export function measureTree(
  root: ZoomNode,
  sizeBy: SizeBy,
  match: Set<string> | null,
): Measure {
  const sizes = new Map<string, Size>();
  const units = new Map<string, ZoomNode>();
  const collect = (node: ZoomNode) => {
    if (node.kind === "unit") units.set(node.id, node);
    node.children.forEach(collect);
  };
  collect(root);
  const moneyOf = (node: ZoomNode) => ({
    value:
      sizeBy === "regular"
        ? (node.money?.regular ?? 0)
        : (node.money?.usd ?? 0),
    chf: sizeBy === "money" ? (node.money?.chf ?? 0) : 0,
  });
  const visit = (node: ZoomNode): Size => {
    let entry: Size;
    if (node.kind === "unit") {
      const matching = match
        ? node.results.filter((result) => match.has(result.id)).length
        : node.results.length;
      entry =
        sizeBy === "results"
          ? { value: matching, matching, chf: 0 }
          : matching
            ? { ...moneyOf(node), matching }
            : { value: 0, chf: 0, matching };
    } else if (node.kind === "rest") {
      // Money not linked to results: shown without a filter, and under a
      // filter only when a matching programme has no money of its own (its
      // spending is reported for the whole office or budget section).
      const needed =
        !match ||
        (node.covers ?? []).some((id) =>
          units.get(id)?.results.some((result) => match.has(result.id)),
        );
      entry =
        sizeBy === "results" || !needed
          ? { value: 0, chf: 0, matching: 0 }
          : { ...moneyOf(node), matching: 0 };
    } else {
      entry = { value: 0, matching: 0, chf: 0 };
      for (const child of node.children) {
        const sub = visit(child);
        entry.value += sub.value;
        entry.matching += sub.matching;
        entry.chf += sub.chf;
      }
    }
    sizes.set(node.id, entry);
    return entry;
  };
  visit(root);
  return { sizes, sizeBy, filtered: match !== null };
}

export type Shown = Size & {
  node: ZoomNode;
  /** Size used for the layout: at least a minimum share, so it stays usable. */
  layoutValue: number;
  /** The tile is bigger than its value because of the minimum share. */
  floored: boolean;
};

export function measureOf(measure: Measure, node: ZoomNode): Size {
  const known = measure.sizes.get(node.id);
  if (known) return known;
  // A "more" group: the sum of its members.
  return node.children.reduce(
    (sum, child) => {
      const sub = measureOf(measure, child);
      return {
        value: sum.value + sub.value,
        matching: sum.matching + sub.matching,
        chf: sum.chf + sub.chf,
      };
    },
    { value: 0, matching: 0, chf: 0 },
  );
}

/** Groups with this many children or fewer are never folded into "More". */
const foldAbove = 8;

/** Children that take no tile: no matching result under a filter, or money
 * not linked to results when it does not count. */
function hidden(measure: Measure, node: ZoomNode, size: Size) {
  if (node.kind === "rest") return size.value + size.chf <= 0;
  return measure.filtered && size.matching === 0;
}

/** Children without any matching result (listed under the map). */
export function unmatchedChildren(node: ZoomNode, measure: Measure) {
  if (!measure.filtered) return [];
  return node.children.filter(
    (child) =>
      child.kind !== "rest" && measureOf(measure, child).matching === 0,
  );
}

/** The children to draw as tiles. Children below `minShare` of the total are
 * folded into one "More" tile (when there are many) or given a minimum size
 * (when there are few). With `minShare` 0, every child is shown as is. */
export function shownChildren(
  node: ZoomNode,
  measure: Measure,
  minShare: number,
): Shown[] {
  const share = (kid: { node: ZoomNode; matching: number }) =>
    kid.node.results.length ? kid.matching / kid.node.results.length : 0;
  const kids = node.children
    .map((child) => ({ node: child, ...measureOf(measure, child) }))
    .filter((kid) => !hidden(measure, kid.node, kid))
    .toSorted(
      (a, b) =>
        // With a filter, the most relevant first: the largest share of
        // matching results (all of UNHCR before part of UNRWA).
        (measure.filtered ? share(b) - share(a) : 0) ||
        b.value + b.chf - (a.value + a.chf) ||
        b.matching - a.matching ||
        b.node.results.length - a.node.results.length,
    );
  // Swiss francs size their tile at par: only a layout aid, never a value.
  const sizeOf = (kid: Size) => kid.value + kid.chf;
  const total = kids.reduce((sum, kid) => sum + sizeOf(kid), 0);
  if (minShare <= 0 || total <= 0)
    return kids.map((kid) => ({
      ...kid,
      // Nothing to size by: equal tiles, all marked as floored.
      layoutValue: total > 0 ? sizeOf(kid) : 1,
      floored: total <= 0,
    }));
  // Few children: a larger floor, so that small ones get a readable tile.
  const fold = node.kind !== "root" && kids.length > foldAbove;
  const floor = total * (fold ? minShare : Math.max(minShare, 0.05));
  const small = kids.filter(
    (kid) => sizeOf(kid) < floor && kid.node.kind !== "rest",
  );
  if (fold && small.length >= 2) {
    const big = kids.filter((kid) => !small.includes(kid));
    const more: ZoomNode = {
      id: `${node.id}/more`,
      kind: "more",
      area: node.area,
      results: small.flatMap((kid) => kid.node.results),
      money: nodesMoney(small.map((kid) => kid.node)),
      children: small.map((kid) => kid.node),
    };
    const sum = (key: keyof Size) =>
      small.reduce((total, kid) => total + kid[key], 0);
    const size = {
      value: sum("value"),
      matching: sum("matching"),
      chf: sum("chf"),
    };
    return [
      ...big.map((kid) => ({
        ...kid,
        layoutValue: Math.max(sizeOf(kid), floor),
        floored: sizeOf(kid) < floor,
      })),
      {
        node: more,
        ...size,
        layoutValue: Math.max(sizeOf(size), floor * 1.6),
        floored: sizeOf(size) < floor * 1.6,
      },
    ];
  }
  return kids.map((kid) => ({
    ...kid,
    layoutValue: Math.max(sizeOf(kid), floor),
    floored: sizeOf(kid) < floor,
  }));
}

/** Nodes of a path of ids, from the root; stops where an id is not found. */
export function resolvePath(
  root: ZoomNode,
  ids: string[],
  measure: Measure,
  minShare: number,
): ZoomNode[] {
  const nodes = [root];
  for (const id of ids.slice(1)) {
    const current = nodes[nodes.length - 1];
    const next =
      current.children.find((child) => child.id === id) ??
      // A programme drawn inside its office group, one level down.
      current.children
        .flatMap((child) => (child.kind === "office" ? child.children : []))
        .find((child) => child.id === id) ??
      shownChildren(current, measure, minShare).find(
        (shown) => shown.node.id === id,
      )?.node;
    if (!next || next.kind === "rest") break;
    nodes.push(next);
  }
  return nodes;
}

/** The only child worth a zoom step, when a node has exactly one. */
export function onlyChild(node: ZoomNode, measure: Measure): ZoomNode | null {
  if (node.kind === "unit" || node.kind === "rest") return null;
  const kids = shownChildren(node, measure, 0);
  return kids.length === 1 && kids[0].node.kind !== "rest"
    ? kids[0].node
    : null;
}

/** Up to `count` real results that show what a tile holds: achieved results
 * with a figure first, one from each of the largest children. */
/** The shared figure rule (E6, src/lib/result-highlight.ts) for an
 * achieved result. Same as its hasUnitFigure, which does not yet accept
 * ExplorerResult (its `kind` is optional there). */
export function hasUnitFigure(result: ExplorerResult) {
  return result.kind === "performance" && figureHasUnit(result.highlight);
}

export function peekResults(
  node: ZoomNode,
  match: Set<string> | null,
  measure: Measure,
  count = 2,
): ExplorerResult[] {
  const matches = (result: ExplorerResult) => !match || match.has(result.id);
  if (node.kind === "unit") return node.results.filter(matches).slice(0, count);
  const picked: ExplorerResult[] = [];
  const kids = node.children
    .filter((kid) => kid.results.length)
    .toSorted(
      (a, b) => measureOf(measure, b).value - measureOf(measure, a).value,
    );
  const best = (kid: ZoomNode) =>
    kid.results.find((result) => matches(result) && hasUnitFigure(result)) ??
    kid.results.find(
      (result) => matches(result) && result.kind === "performance",
    ) ??
    kid.results.find(matches);
  for (const kid of kids) {
    const result = best(kid);
    if (result) picked.push(result);
    if (picked.length >= count) break;
  }
  return picked;
}

/** Achieved and planned results of a node (matching ones under a filter). */
export function resultSplit(node: ZoomNode, match: Set<string> | null) {
  let achieved = 0;
  let planned = 0;
  for (const result of node.results) {
    if (match && !match.has(result.id)) continue;
    if (result.kind === "performance") achieved++;
    else planned++;
  }
  return { achieved, planned };
}

/** Programme name for readers: the subprogramme, or a short office name. */
export function unitName(unit: ProgrammeUnit) {
  return unit.subprogrammeId ? unit.name : shortEntityName(unit.name);
}

export function unitAcronym(unit: ProgrammeUnit) {
  return entityLabel(unit.entity);
}

/** Label of a tile in the chosen mode: [main, secondary]. */
export function nodeLabels(
  node: ZoomNode,
  mode: LabelMode,
): [string, string | null] {
  if (node.kind === "unit" && node.unit) {
    const name = unitName(node.unit);
    const acronym = unitAcronym(node.unit);
    if (mode === "acronyms") {
      const sub = node.unit.number ? ` ${node.unit.number}` : "";
      return [`${acronym}${sub}`, name === acronym ? null : name];
    }
    return [name, acronym === name ? null : acronym];
  }
  if (node.kind === "office" && node.entity) {
    const name = shortEntityName(node.entity.name);
    const acronym = entityLabel(node.entity);
    if (mode === "acronyms") return [acronym, name === acronym ? null : name];
    return [name, acronym === name ? null : acronym];
  }
  if (node.kind === "more") return [`${node.children.length} more`, null];
  if (node.kind === "rest")
    return node.section
      ? [
          `${node.section.label}, ${node.section.name}`,
          "reported for the whole budget section",
        ]
      : [
          "Reported for the office as a whole",
          node.entity ? entityLabel(node.entity) : null,
        ];
  if (node.kind === "area" && node.area) return [node.area.title, null];
  return ["All priority areas", null];
}

/** Breadcrumb step: the name when it fits (about 26 characters for a
 * step on the way, two lines for the current step), else the official
 * short name (acronym; "DMSPC, programme 1"). Never cut with "…". */
export function crumbLabel(node: ZoomNode, mode: LabelMode, current = false) {
  if (node.kind === "root") return current ? "All priority areas" : "All";
  if (node.kind === "more") return "More";
  const [main] = nodeLabels(node, mode);
  if (main.length <= (current ? 70 : 26)) return main;
  if (node.kind === "unit" && node.unit) {
    const acronym = unitAcronym(node.unit);
    return node.unit.number
      ? `${acronym}, programme ${node.unit.number}`
      : acronym;
  }
  const [short] = nodeLabels(node, "acronyms");
  return short.length < main.length ? short : main;
}
