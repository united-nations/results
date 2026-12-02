import { areaShortName } from "@/components/look";
import type { SecretariatContext } from "@/lib/secretariat-context";
import { normalizeSearchText } from "@/lib/search-text";
import {
  entityLabel,
  shortEntityName,
} from "@/components/variants/shared/units";
import {
  aggregate2025,
  isOffice,
  outputName,
  quantityKey,
  reportingUnitName,
  subcategoryName,
  unitLabel,
  type Deliverable,
} from "../shared/data";

/** Lines of one office and one output type, with their 2025 figures. */
export type Cell = {
  lines: Deliverable[];
  agg: ReturnType<typeof aggregate2025>;
};

export type OutputType = {
  key: string;
  /** Plain name without the unit, for the column header. */
  name: string;
  /** The unit adds information to the name (not "Publications"). */
  showUnit: boolean;
  /** Official standardized subcategory. */
  official: string;
  unit: string;
  offices: number;
  total: Cell;
};

export type Office = {
  id: string;
  label: string;
  name: string;
  shortName: string;
  /** Office in the budget context (has an overview sidebar). */
  known: boolean;
  /** False for budget units that are not offices (see isOffice). */
  office: boolean;
  topic: string;
  /** Priority area name, for the area colour. */
  priority: string;
  part: { number: string; title: string; order: number };
  sectionId: string;
  cells: Map<string, Cell>;
  /** Numerical lines without a standardized subcategory or unit. */
  unsummed: Deliverable[];
  narrative: Deliverable[];
  search: string;
};

export type Group = { id: string; title: string; offices: Office[] };

/** Parts of the programme budget by section number, as in
 * data/ppb-2027.json `budgetSections` (copied to keep that 3 MB file out of
 * the browser bundle). */
const budgetParts: [last: number, number: string, title: string][] = [
  [2, "I", "Overall policymaking, direction and coordination"],
  [6, "II", "Political affairs"],
  [8, "III", "International justice and law"],
  [17, "IV", "International cooperation for development"],
  [23, "V", "Regional cooperation for development"],
  [27, "VI", "Human rights and humanitarian affairs"],
  [28, "VII", "Global communications"],
  [29, "VIII", "Common support services"],
  [30, "IX", "Internal oversight"],
  [32, "X", "Jointly financed administrative activities and special expenses"],
  [33, "XI", "Capital expenditures"],
  [34, "XII", "Safety and security"],
];

function budgetPart(section: string) {
  const number = Number.parseInt(section, 10);
  const order = budgetParts.findIndex(([last]) => number <= last);
  if (!Number.isFinite(number) || order < 0)
    return { number: "", title: "Other budget sections", order: 99 };
  return { number: budgetParts[order][1], title: budgetParts[order][2], order };
}

function cell(lines: Deliverable[]): Cell {
  return { lines, agg: aggregate2025(lines) };
}

export function stripUnit(name: string) {
  return name.replace(/\s*\([^)]*\)\s*$/, "");
}

/** Office → output type → 2025 aggregate, computed once per snapshot. */
export function buildMatrix(
  records: Deliverable[],
  context: SecretariatContext,
) {
  const byOffice = Map.groupBy(records, (record) => record.entity.id);
  const offices: Office[] = [...byOffice].map(([id, rows]) => {
    const entity = rows[0].entity;
    const known = context.entities[id];
    const priority = known?.mainPriority ?? rows[0].priority;
    const byType = new Map<string, Deliverable[]>();
    const unsummed: Deliverable[] = [];
    const narrative: Deliverable[] = [];
    for (const row of rows) {
      if (row.kind === "narrative") {
        narrative.push(row);
        continue;
      }
      const key = quantityKey(row);
      if (!key) {
        unsummed.push(row);
        continue;
      }
      const list = byType.get(key);
      if (list) list.push(row);
      else byType.set(key, [row]);
    }
    const office = isOffice(entity);
    const label = office ? entityLabel(entity) : reportingUnitName(rows[0]);
    const shortName = office ? shortEntityName(entity.name) : label;
    return {
      id,
      label,
      name: office ? entity.name : label,
      shortName,
      known: Boolean(known) && office,
      office,
      topic: priority ? areaShortName(priority, context) : "Other",
      priority: office ? (priority ?? rows[0].priority) : "Other budget units",
      part: budgetPart(rows[0].budgetSection.number),
      sectionId: rows[0].budgetSection.id,
      cells: new Map([...byType].map(([key, lines]) => [key, cell(lines)])),
      unsummed,
      narrative,
      search: normalizeSearchText(`${label} ${entity.name} ${shortName}`),
    };
  });

  const typeLines = new Map<string, Deliverable[]>();
  for (const office of offices)
    for (const [key, entry] of office.cells) {
      const list = typeLines.get(key);
      if (list) list.push(...entry.lines);
      else typeLines.set(key, [...entry.lines]);
    }
  const types: OutputType[] = [...typeLines]
    .map(([key, lines]) => {
      const first = lines[0];
      const name = stripUnit(outputName(first));
      const unit = unitLabel(first.unit);
      return {
        key,
        name,
        showUnit: !name.toLowerCase().includes(unit.toLowerCase()),
        official: subcategoryName(first.standardizedSubcategory),
        unit,
        offices: offices.filter((entry) => entry.office && entry.cells.has(key))
          .length,
        total: cell(lines),
      };
    })
    .sort(
      (a, b) =>
        b.offices - a.offices || b.total.lines.length - a.total.lines.length,
    );
  // No two columns may read the same: the less common ones get their unit.
  for (const same of Map.groupBy(types, (type) => type.name).values())
    for (const type of same.slice(1)) {
      type.name = `${type.name} (${type.unit})`;
      type.showUnit = false;
    }

  const topicOrder = new Map(
    context.priorities.map((entry, index) => [
      areaShortName(entry.name, context),
      index,
    ]),
  );
  return { offices, types, topicOrder };
}

export type Matrix = ReturnType<typeof buildMatrix>;

/** Groups of offices; budget units that are not offices come last. */
export function groupOffices(
  offices: Office[],
  by: "topic" | "budget",
  topicOrder: Map<string, number>,
): Group[] {
  const keyOf = (office: Office) =>
    !office.office
      ? "other"
      : by === "topic"
        ? office.topic
        : office.part.number;
  const titleOf = (office: Office) => {
    if (!office.office) return "Other budget units";
    if (by === "topic") return office.topic;
    return office.part.number
      ? `Part ${office.part.number}. ${office.part.title}`
      : office.part.title;
  };
  const orderOf = (office: Office) => {
    if (!office.office) return 1000;
    return by === "topic"
      ? (topicOrder.get(office.topic) ?? 99)
      : office.part.order;
  };
  return [...Map.groupBy(offices, keyOf)]
    .map(([id, members]) => ({
      id,
      title: titleOf(members[0]),
      order: orderOf(members[0]),
      offices: members,
    }))
    .sort((a, b) => a.order - b.order)
    .map(({ id, title, offices: members }) => ({
      id,
      title,
      offices: members,
    }));
}
