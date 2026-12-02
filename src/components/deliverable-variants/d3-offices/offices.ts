import type {
  BudgetAllocation,
  SecretariatBudget,
} from "@/lib/secretariat-budget";
import { normalizeSearchText } from "@/lib/search-text";
import { shortEntityName } from "@/components/variants/shared/units";
import {
  aggregate2025,
  formatQuantity,
  isOffice,
  reportingUnitName,
  outputName,
  quantityKey,
  subcategoryName,
  sumPeriod,
  unitLabel,
  type Deliverable,
} from "../shared/data";

/** Shares of the plan are shown only from this coverage up (DC1). */
export const minCoverage = 0.5;

const percent = new Intl.NumberFormat("en", {
  style: "percent",
  maximumFractionDigits: 0,
}).format;

/** "80% of plan", with its coverage when not all lines report both. */
export function planShare(
  total: ReturnType<typeof aggregate2025>,
  separator = " · ",
) {
  if (total.rate === null) return null;
  const share = `${percent(total.rate)} of plan`;
  return total.rateLines < total.lines
    ? `${share}${separator}${total.rateLines} of ${total.lines} lines`
    : share;
}

/** Lines of one standardized subcategory AND unit; only these are summed. */
export type OutputGroup = {
  key: string;
  subcategory: string;
  unit: string;
  name: string;
  rows: Deliverable[];
};

export type Office = {
  id: string;
  name: string;
  code: string | null;
  shortName: string;
  /** False for budget units that are not offices (shared isOffice). */
  isOffice: boolean;
  priority: string;
  records: Deliverable[];
  groups: OutputGroup[];
  /** Output types with a 2025 actual, most lines first (sentence order). */
  headline: OutputGroup[];
  /** Narrative output types, most lines first (subcategory names). */
  narrativeTypes: string[];
  money: BudgetAllocation | null;
  nameText: string;
  recordText: Map<string, string>;
};

/** Group of budget lines without an office; areaShortName says "Other work". */
export const otherPriority = "Other";

/** Noun phrases for the sentence, [singular, plural]. */
const outputNouns: Record<string, [string, string]> = {
  "Substantive services for meetings (number of three-hour meetings)": [
    "meeting with substantive support",
    "meetings with substantive support",
  ],
  "Conference and secretariat services for meetings (number of three-hour meetings)":
    ["meeting with conference services", "meetings with conference services"],
  "Parliamentary documentation (number of documents)": [
    "document for Member State bodies",
    "documents for Member State bodies",
  ],
  "Seminars, workshops and training events (number of days)": [
    "training day",
    "training days",
  ],
  "Technical materials (number of materials)": [
    "technical material",
    "technical materials",
  ],
  "Publications (number of publications)": ["publication", "publications"],
  "Field and technical cooperation projects (number of projects)": [
    "cooperation project",
    "cooperation projects",
  ],
  "Fact-finding, monitoring and investigation missions (number of missions)": [
    "fact-finding, monitoring or investigation mission",
    "fact-finding, monitoring and investigation missions",
  ],
  "Documentation services for meetings (thousands of words)": [
    "thousand words of meeting documentation",
    "thousand words of meeting documentation",
  ],
  "Documentation services for judicial proceedings (thousands of words)": [
    "thousand words for court proceedings",
    "thousand words for court proceedings",
  ],
};

const lowerFirst = (text: string) =>
  /^\p{Lu}\p{Ll}/u.test(text) ? text[0].toLowerCase() + text.slice(1) : text;

export function outputNoun(group: OutputGroup, total: number) {
  const noun = outputNouns[group.subcategory];
  if (noun) return noun[total === 1 ? 0 : 1];
  const name = subcategoryName(group.subcategory);
  const unit = unitLabel(group.unit);
  const text = name.toLowerCase().includes(unit.toLowerCase())
    ? lowerFirst(name)
    : `${unit} (${lowerFirst(name)})`;
  return text;
}

/** "221 meetings with substantive support" and its share of plan with
 * coverage; `low` when fewer than half the lines report both (DC1). */
export function outputPhrase(group: OutputGroup) {
  const total = aggregate2025(group.rows);
  return {
    figure: `${formatQuantity(total.actual)} ${outputNoun(group, total.actual)}`,
    share: planShare(total, ", "),
    low: total.coverage < minCoverage,
  };
}

/** Normalized names of an output type, to tell if a search is about it. */
export function outputSearchText(group: OutputGroup) {
  return normalizeSearchText(
    `${group.name} ${group.subcategory} ${unitLabel(group.unit)} ${outputNoun(group, 2)}`,
  );
}

/** Short names of narrative output types for the "Also:" line. */
const narrativeShort: Record<string, string> = {
  "Consultation, advice and advocacy": "advice and advocacy",
  "Outreach programmes, special events and information materials": "outreach",
  "Digital platforms and multimedia content": "digital content",
  "Databases and substantive digital materials": "databases",
  "External and media relations": "media relations",
  "External outreach and media relations": "media relations",
  "Direct service delivery": "direct services",
  "Information and communications technology": "information technology",
  "Correspondence and documentation services": "correspondence",
  "Publishing services": "publishing",
  "Healthcare management and occupational safety and health":
    "health and safety",
};

export function narrativeTypeShort(subcategory: string) {
  return narrativeShort[subcategory] ?? lowerFirst(subcategory);
}

/** "Also:" names of one office, without the three narrative types that most
 * offices report, so the line says something specific. */
export function alsoTypes(office: Office, common: Set<string>) {
  return [
    ...new Set(
      office.narrativeTypes
        .filter((type) => !common.has(type))
        .map(narrativeTypeShort),
    ),
  ];
}

export function commonNarrativeTypes(offices: Office[]) {
  return new Set(
    countBy(
      offices.flatMap((office) => office.narrativeTypes),
      (type) => type,
    )
      .slice(0, 3)
      .map(([type]) => type),
  );
}

/** Text of a narrative line, as the current view shows it: the description
 * (which matches the line's subcategory) before the title. */
export function narrativeText(item: Deliverable) {
  const text = item.description.trim() || item.title.trim();
  const separator = text.indexOf(":");
  return separator > 0 ? text.slice(separator + 1).trim() : text;
}

export function groupName(group: OutputGroup) {
  return outputName({ standardizedSubcategory: group.subcategory }).replace(
    /\s*\([^)]*\)\s*$/,
    "",
  );
}

/** The four bars on one base: all lines that report each period (DC3). */
export function barTotals(rows: Deliverable[]) {
  const total = aggregate2025(rows);
  return [
    sumPeriod(rows, 2025, "planned").total,
    total.actual,
    total.planned2026,
    total.planned2027,
  ];
}

export function countBy<T>(items: T[], key: (item: T) => string | null) {
  const counts = new Map<string, number>();
  for (const item of items) {
    const value = key(item);
    if (value) counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

export function buildOffices(
  records: Deliverable[],
  budget: SecretariatBudget,
): Office[] {
  const byEntity = Map.groupBy(records, (row) => row.entity.id);
  const offices = [...byEntity].map(([id, rows]): Office => {
    const entity = rows[0].entity;
    const groups = [
      ...Map.groupBy(
        rows.filter((row) => quantityKey(row)),
        (row) => quantityKey(row)!,
      ),
    ]
      .map(([key, groupRows]) => ({
        key,
        subcategory: groupRows[0].standardizedSubcategory!,
        unit: groupRows[0].unit,
        name: outputName(groupRows[0]),
        rows: groupRows,
      }))
      .sort(
        (a, b) => b.rows.length - a.rows.length || a.name.localeCompare(b.name),
      );
    const headline = groups.filter(
      (group) => aggregate2025(group.rows).actualLines > 0,
    );
    const narrativeTypes = countBy(
      rows.filter((row) => row.kind === "narrative"),
      (row) => row.standardizedSubcategory,
    ).map(([subcategory]) => subcategory);
    const section = countBy(rows, (row) => row.budgetSection.id)[0]?.[0];
    const office = isOffice(entity);
    const shortName = office
      ? shortEntityName(entity.name)
      : reportingUnitName(rows[0]);
    const priority = countBy(rows, (row) => row.priority)[0][0];
    return {
      id,
      name: entity.name,
      code: entity.code,
      shortName,
      isOffice: office,
      priority: office ? priority : otherPriority,
      records: rows,
      groups,
      headline,
      narrativeTypes,
      money: (section && budget.entities[`${id}|${section}`]) || null,
      nameText: normalizeSearchText(
        `${entity.name} ${entity.code ?? ""} ${shortName}`,
      ),
      recordText: new Map(
        rows.map((row) => [
          row.id,
          normalizeSearchText(
            `${row.kind === "narrative" ? narrativeText(row) : row.title} ${row.standardizedSubcategory ?? ""} ${row.unit} ${row.subprogramme?.name ?? row.programme} ${row.category}`,
          ),
        ]),
      ),
    };
  });
  return offices.sort((a, b) => b.records.length - a.records.length);
}
