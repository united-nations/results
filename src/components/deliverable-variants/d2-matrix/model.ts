import { areaShortName } from "@/components/look/area";
import type { SecretariatContext } from "@/lib/secretariat-context";
import { normalizeSearchText } from "@/lib/search-text";
import {
  entityLabel,
  shortEntityName,
} from "@/components/variants/shared/units";
import { categoryTitles } from "../shared/categories";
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
  /** Category of the budget (A to E). */
  category: string;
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

/** A type of deliverable that the budget describes in words. */
export type WordsType = {
  key: string;
  category: string;
  /** Short name for the cells ("Advice"). */
  name: string;
  /** Name in the budget. */
  official: string;
  offices: number;
};

/** One of the five categories: counted types (A, B) or types in words
 * (C, D, E), most entities first. */
export type Category = {
  code: string;
  /** Value of `?focus=`. */
  slug: string;
  title: string;
  counted: OutputType[];
  words: WordsType[];
};

/** One column of the table: a counted type, the rare counted types of a
 * category together, or one or more types in words. */
export type Column =
  | { kind: "counted"; key: string; category: string; type: OutputType }
  | { kind: "rare"; key: string; category: string; types: OutputType[] }
  | {
      kind: "words";
      key: string;
      category: string;
      title: string;
      types: WordsType[];
      /** Entities that list at least one of `types`. */
      offices: number;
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
  /** `narrative` by type (WordsType key). */
  words: Map<string, Deliverable[]>;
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

/** Short names of the types in words. A type that is not here shows the
 * name in the budget. */
const wordsNames: Record<string, string> = {
  "Consultation, advice and advocacy": "Advice",
  "Good offices": "Good offices",
  "Databases and substantive digital materials": "Databases",
  "Direct service delivery": "Direct services",
  "Outreach programmes, special events and information materials": "Outreach",
  "External and media relations": "Media relations",
  "Digital platforms and multimedia content": "Digital content",
  "Library services": "Libraries",
  "Internal justice and oversight": "Oversight and justice",
  "Information and communications technology": "Technology",
  "Safety and security": "Security",
};

/** Shorter column heads for two counted types; the tooltip gives the
 * official name. */
const countedNames: Record<string, string> = {
  "Substantive services for meetings (number of three-hour meetings)":
    "Meetings supported",
  "Conference and secretariat services for meetings (number of three-hour meetings)":
    "Meetings serviced",
};

const wordsKey = (row: Deliverable) =>
  `${row.categoryCode}|${row.standardizedSubcategory ?? ""}`;

const categorySlugs: Record<string, string> = {
  A: "meetings",
  B: "knowledge",
  C: "advice",
  D: "communication",
  E: "organization",
};

/** Counted types that the overview shows: those of this many entities or
 * more. The others show when the reader zooms in on the category. */
const overviewEntities = 40;

/** Counted types of fewer entities share one column when the reader zooms
 * in: a column of their own would be almost empty. */
const columnEntities = 3;

/** Most type columns of a category in words; the last one takes all other
 * types together. */
const wordsColumns = 4;

export function wordsColumn(
  offices: Office[],
  category: string,
  title: string,
  types: WordsType[],
): Extract<Column, { kind: "words" }> {
  return {
    kind: "words",
    key: `words|${types.map((type) => type.key).join("|")}`,
    category,
    title,
    types,
    offices: offices.filter(
      (office) =>
        office.office && types.some((type) => office.words.has(type.key)),
    ).length,
  };
}

/** The columns of the overview (`focus` null) or of one category. */
export function matrixColumns(
  { categories, offices }: Pick<Matrix, "categories" | "offices">,
  focus: Category | null,
): Column[] {
  const counted = (types: OutputType[]): Column[] =>
    types.map((type) => ({
      kind: "counted",
      key: type.key,
      category: type.category,
      type,
    }));
  const words = (category: string, title: string, types: WordsType[]) =>
    wordsColumn(offices, category, title, types);
  if (!focus)
    return categories.flatMap((category) => [
      ...counted(
        category.counted.filter((type) => type.offices >= overviewEntities),
      ),
      ...(category.words.length
        ? [words(category.code, category.title, category.words)]
        : []),
    ]);
  const own =
    focus.words.length > wordsColumns
      ? focus.words.slice(0, wordsColumns - 1)
      : focus.words;
  const rest = focus.words.slice(own.length);
  const rare = focus.counted.filter((type) => type.offices < columnEntities);
  return [
    ...counted(focus.counted.filter((type) => type.offices >= columnEntities)),
    ...(rare.length
      ? [
          {
            kind: "rare" as const,
            key: `rare|${focus.code}`,
            category: focus.code,
            types: rare,
          },
        ]
      : []),
    ...own.map((type) => words(focus.code, type.name, [type])),
    ...(rest.length ? [words(focus.code, "Other types", rest)] : []),
  ];
}

/** Does the entity have anything in the column? */
export function hasColumn(office: Office, column: Column) {
  if (column.kind === "counted") return office.cells.has(column.type.key);
  return column.kind === "rare"
    ? column.types.some((type) => office.cells.has(type.key))
    : column.types.some((type) => office.words.has(type.key));
}

/** The types in words of one cell with their texts, in column order. */
export function wordsCell(
  office: Office,
  column: Extract<Column, { kind: "words" }>,
) {
  return column.types.flatMap((type) => {
    const rows = office.words.get(type.key);
    return rows ? [{ type, rows }] : [];
  });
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
      priority: office ? (priority ?? rows[0].priority) : "Other",
      part: budgetPart(rows[0].budgetSection.number),
      sectionId: rows[0].budgetSection.id,
      cells: new Map([...byType].map(([key, lines]) => [key, cell(lines)])),
      unsummed,
      narrative,
      words: Map.groupBy(narrative, wordsKey),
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
      const name =
        countedNames[first.standardizedSubcategory ?? ""] ??
        stripUnit(outputName(first));
      const unit = unitLabel(first.unit);
      return {
        key,
        category: first.categoryCode,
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

  const wordsTypes: WordsType[] = [
    ...Map.groupBy(
      records.filter((row) => row.kind === "narrative"),
      wordsKey,
    ),
  ]
    .map(([key, rows]) => {
      const official = rows[0].standardizedSubcategory;
      return {
        key,
        category: rows[0].categoryCode,
        name: official ? (wordsNames[official] ?? official) : "Other",
        official: official ?? "No standard type",
        offices: offices.filter((entry) => entry.office && entry.words.has(key))
          .length,
      };
    })
    .sort((a, b) => b.offices - a.offices || a.name.localeCompare(b.name));
  // No two types may read the same: the rarer one says what sets it apart
  // (its category, or that it is another entry of the same category).
  for (const same of Map.groupBy(wordsTypes, (type) => type.name).values())
    for (const type of same.slice(1))
      type.name =
        type.category === same[0].category
          ? `${type.name} (other)`
          : `${type.name} (${categoryTitles[type.category]})`;
  const categories: Category[] = Object.entries(categoryTitles).map(
    ([code, title]) => ({
      code,
      slug: categorySlugs[code],
      title,
      counted: types.filter((type) => type.category === code),
      words: wordsTypes.filter((type) => type.category === code),
    }),
  );
  const placed = categories.flatMap((entry) => [
    ...entry.counted,
    ...entry.words,
  ]).length;
  if (placed !== types.length + wordsTypes.length)
    throw new Error("Deliverables with a category that the matrix lacks");

  const topicOrder = new Map(
    context.priorities.map((entry, index) => [
      areaShortName(entry.name, context),
      index,
    ]),
  );
  return { offices, types, categories, topicOrder };
}

export type Matrix = ReturnType<typeof buildMatrix>;

export type Grouping = "topic" | "budget" | "none";

/** Groups of offices (one group of all for "none"); budget units that are not offices come last. */
export function groupOffices(
  offices: Office[],
  by: Grouping,
  topicOrder: Map<string, number>,
): Group[] {
  if (by === "none")
    return offices.length
      ? [{ id: "all", title: "All entities", offices }]
      : [];
  const keyOf = (office: Office) =>
    !office.office
      ? "other"
      : by === "topic"
        ? office.topic
        : office.part.number;
  const titleOf = (office: Office) => {
    if (!office.office) return "Other work";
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
