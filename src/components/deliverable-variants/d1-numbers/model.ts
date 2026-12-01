import {
  aggregate2025,
  formatQuantity,
  isOffice,
  outputName,
  quantityKey,
  subcategoryName,
  sumPeriod,
  unitLabel,
  type Deliverable,
} from "../shared/data";
import {
  entityLabel,
  shortEntityName,
} from "@/components/variants/shared/units";
import { normalizeSearchText } from "@/lib/search-text";

/** Plain section titles; the official category name stays as a caption. */
export const sectionTitles: Record<string, string> = {
  A: "Supporting Member States' meetings and decisions",
  B: "Sharing knowledge",
  C: "Advice and services",
  D: "Communication",
  E: "Running the Organization",
};

export type Office = Deliverable["entity"];
export type Aggregate = ReturnType<typeof aggregate2025>;

export type Bar = {
  label: string;
  total: number;
  lines: number;
  actual: boolean;
};

export type NumericType = {
  kind: "numeric";
  key: string;
  official: string;
  name: string;
  /** Section title when the same name also appears in another section. */
  note?: string;
  unit: string;
  rows: Deliverable[];
  agg: Aggregate;
  /** Each period over all lines that report it (one base per bar). */
  bars: Bar[];
  /** Offices (isOffice) and other budget units that report it. */
  offices: number;
  units: number;
};

export type NarrativeType = {
  kind: "narrative";
  key: string;
  official: string;
  name: string;
  note?: string;
  rows: Deliverable[];
  offices: number;
  units: number;
  examples: Deliverable[];
};

export type OutputType = NumericType | NarrativeType;

export type Section = {
  code: string;
  title: string;
  official: string;
  types: OutputType[];
  /** Numerical lines without a standardized subcategory or unit: listed,
   * never added up. */
  unsummed: Deliverable[];
};

/** Narrative text as the current view shows it: the description first (the
 * title of some records carries another subcategory's text), without the
 * leading "Subcategory:" label. */
export function narrativeText(item: Deliverable) {
  const text = item.description.trim() || item.title.trim();
  const separator = text.indexOf(":");
  const body = separator > 0 ? text.slice(separator + 1).trim() : text;
  return body ? body[0].toUpperCase() + body.slice(1) : body;
}

/** Parts of a narrative text, split on ";" like the current view. */
export function narrativeParts(item: Deliverable) {
  return narrativeText(item)
    .split(";")
    .map((part) => part.trim().replace(/^and\s+/, ""))
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1));
}

export function officeName(entity: Office) {
  const label = entityLabel(entity);
  const short = shortEntityName(entity.name);
  return label === entity.name ? short : `${label} · ${short}`;
}

function counts(rows: Deliverable[]) {
  const entities = [
    ...new Map(rows.map((row) => [row.entity.id, row.entity])).values(),
  ];
  const offices = entities.filter(isOffice).length;
  return { offices, units: entities.length - offices };
}

function numericType(key: string, rows: Deliverable[]): NumericType {
  const agg = aggregate2025(rows);
  const plan2025 = sumPeriod(rows, 2025, "planned");
  return {
    kind: "numeric",
    key,
    official: rows[0].standardizedSubcategory ?? "",
    name: outputName(rows[0]),
    unit: unitLabel(rows[0].unit),
    rows,
    agg,
    bars: [
      {
        label: "2025 plan",
        total: plan2025.total,
        lines: plan2025.lines,
        actual: false,
      },
      {
        label: "2025 actual",
        total: agg.actual,
        lines: agg.actualLines,
        actual: true,
      },
      {
        label: "2026 plan",
        total: agg.planned2026,
        lines: agg.planned2026Lines,
        actual: false,
      },
      {
        label: "2027 plan",
        total: agg.planned2027,
        lines: agg.planned2027Lines,
        actual: false,
      },
    ],
    ...counts(rows),
  };
}

/** Two short example texts from two different offices. */
function examples(rows: Deliverable[]) {
  const picked: Deliverable[] = [];
  const seen = new Set<string>();
  const candidates = [...rows].sort((a, b) => {
    const score = (row: Deliverable) => {
      const length = narrativeText(row).length;
      return (
        (isOffice(row.entity) ? 0 : 500) +
        (length < 30 ? 1000 : Math.abs(length - 90))
      );
    };
    return score(a) - score(b);
  });
  for (const row of candidates) {
    if (seen.has(row.entity.id)) continue;
    seen.add(row.entity.id);
    picked.push(row);
    if (picked.length === 2) break;
  }
  return picked;
}

function narrativeType(key: string, rows: Deliverable[]): NarrativeType {
  const official = rows[0].standardizedSubcategory;
  return {
    kind: "narrative",
    key,
    official: official ?? "",
    name: official ? subcategoryName(official) : "Other",
    rows,
    ...counts(rows),
    examples: examples(rows),
  };
}

/** Number of offices and budget units that report a type. */
export function reporters(type: OutputType) {
  return type.offices + type.units;
}

/** Sections A–E with one output type per summable quantity (subcategory AND
 * unit) or narrative subcategory. */
export function buildSections(records: Deliverable[]): Section[] {
  const sections = [...Map.groupBy(records, (row) => row.categoryCode)]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([code, rows]) => {
      const numeric = Map.groupBy(
        rows.filter((row) => quantityKey(row)),
        (row) => `${code}|${quantityKey(row)}`,
      );
      const narrative = Map.groupBy(
        rows.filter((row) => row.kind === "narrative"),
        (row) => `${code}|narrative|${row.standardizedSubcategory ?? ""}`,
      );
      const types: OutputType[] = [
        ...[...numeric]
          .map(([key, group]) => numericType(key, group))
          .sort(
            (a, b) =>
              b.rows.length - a.rows.length || a.name.localeCompare(b.name),
          ),
        ...[...narrative]
          .map(([key, group]) => narrativeType(key, group))
          .sort(
            (a, b) =>
              Number(!a.official) - Number(!b.official) ||
              reporters(b) - reporters(a) ||
              a.name.localeCompare(b.name),
          ),
      ];
      // Same name: with other units, add the unit where the name does not say
      // it; with the same unit, fall back to the official names.
      for (const group of Map.groupBy(types, (type) => type.name).values()) {
        if (group.length < 2) continue;
        const units = new Set(
          group.map((type) => (type.kind === "numeric" ? type.unit : "")),
        );
        for (const type of group) {
          if (type.kind !== "numeric") continue;
          if (units.size > 1) {
            if (!type.name.toLowerCase().includes(type.unit.toLowerCase()))
              type.name = `${type.name} (${type.unit})`;
          } else type.name = subcategoryName(type.official);
        }
      }
      return {
        code,
        title: sectionTitles[code] ?? rows[0].category,
        official: rows[0].category,
        types,
        unsummed: rows.filter(
          (row) => row.kind === "numeric" && !quantityKey(row),
        ),
      };
    });
  // The same name in two sections: say which section each one is in.
  const all = sections.flatMap((section) =>
    section.types.map((type) => ({ type, section })),
  );
  for (const group of Map.groupBy(all, ({ type }) => type.name).values())
    if (group.length > 1)
      for (const { type, section } of group) type.note = section.title;
  return sections;
}

/** Output types reported by fewer offices or units go in a compact list
 * under the tiles. */
export const tileThreshold = 3;

/** How well the text matches: 2 = every term is a whole word ("media"),
 * 1 = every term starts a word ("econ") or, with 4+ letters, is inside one
 * ("media" in "multimedia", also "Mediation"), 0 = no match. */
export function matchScore(text: string, terms: string[]) {
  if (!terms.length) return 2;
  const words = normalizeSearchText(text).split(/[^\p{L}\p{N}]+/u);
  let score = 2;
  for (const part of terms
    .flatMap((term) => term.split(/[^\p{L}\p{N}]+/u))
    .filter(Boolean)) {
    if (words.some((word) => word === part || word === `${part}s`)) continue;
    if (
      words.some(
        (word) =>
          word.startsWith(part) || (part.length >= 4 && word.includes(part)),
      )
    )
      score = 1;
    else return 0;
  }
  return score;
}

export function typeScore(type: OutputType, terms: string[]) {
  return matchScore(
    `${type.name} ${type.official} ${type.kind === "numeric" ? type.unit : ""}`,
    terms,
  );
}

/** Lead phrases for plain output types: verb, singular, plural, rest. */
const leadPhrases: Record<string, [string, string, string, string]> = {
  "Conference and secretariat services for meetings (number of three-hour meetings)":
    ["serviced", "three-hour meeting", "three-hour meetings", ""],
  "Seminars, workshops and training events (number of days)": [
    "held",
    "day",
    "days",
    " of seminars, workshops and training",
  ],
  "Publications (number of publications)": [
    "issued",
    "publication",
    "publications",
    "",
  ],
  "Substantive services for meetings (number of three-hour meetings)": [
    "supported",
    "three-hour meeting",
    "three-hour meetings",
    "",
  ],
  "Parliamentary documentation (number of documents)": [
    "prepared",
    "document",
    "documents",
    " for Member State bodies",
  ],
  "Technical materials (number of materials)": [
    "produced",
    "technical material",
    "technical materials",
    "",
  ],
  "Field and technical cooperation projects (number of projects)": [
    "ran",
    "field and technical cooperation project",
    "field and technical cooperation projects",
    "",
  ],
  "Fact-finding, monitoring and investigation missions (number of missions)": [
    "carried out",
    "fact-finding, monitoring or investigation mission",
    "fact-finding, monitoring and investigation missions",
    "",
  ],
  "Documentation services for meetings (thousands of words)": [
    "processed",
    "thousand words",
    "thousand words",
    " of documentation for meetings",
  ],
  "Documentation services for judicial proceedings (thousands of words)": [
    "processed",
    "thousand words",
    "thousand words",
    " of documentation for court proceedings",
  ],
};

/** The Secretariat-wide lead uses these three. */
const secretariatLead = [
  "Conference and secretariat services for meetings (number of three-hour meetings)",
  "Seminars, workshops and training events (number of days)",
  "Publications (number of publications)",
];

export type LeadPart = {
  verb: string;
  figure: string;
  rest: string;
  type: NumericType;
};

function leadPart(type: NumericType): LeadPart {
  const n = type.agg.actual;
  const phrase = leadPhrases[type.official];
  if (phrase)
    return {
      verb: phrase[0],
      figure: `${formatQuantity(n)} ${n === 1 ? phrase[1] : phrase[2]}`,
      rest: phrase[3],
      type,
    };
  return {
    verb: "reported",
    figure: `${formatQuantity(n)} ${type.unit}`,
    rest: ` of ${type.name.replace(/\s*\([^)]*\)$/, "").toLowerCase()}`,
    type,
  };
}

/** Up to three phrases for the lead, from 2025 actuals (all lines that
 * report one). For one office: its three output types with the most
 * lines. */
export function leadParts(
  sections: Section[],
  officeMode: boolean,
): LeadPart[] {
  const numeric = sections
    .flatMap((section) => section.types)
    .filter(
      (type): type is NumericType =>
        type.kind === "numeric" &&
        type.agg.actualLines > 0 &&
        type.agg.actual > 0,
    );
  const chosen = officeMode
    ? [...numeric]
        .sort(
          (a, b) =>
            b.rows.length - a.rows.length || b.agg.actual - a.agg.actual,
        )
        .slice(0, 3)
    : secretariatLead
        .map((official) => numeric.find((type) => type.official === official))
        .filter((type): type is NumericType => type !== undefined);
  return chosen.map(leadPart);
}

/** "94% of plan · 412 of 433 lines"; low coverage (< 50%) is marked. */
export function shareOfPlan(agg: Aggregate) {
  if (agg.rate === null)
    return { text: "No line reports both plan and actual", low: true };
  const percent = `${Math.round(agg.rate * 100)}% of plan`;
  return agg.rateLines === agg.lines
    ? { text: percent, low: false }
    : {
        text: `${percent} · ${agg.rateLines} of ${agg.lines} lines`,
        low: agg.coverage < 0.5,
      };
}
