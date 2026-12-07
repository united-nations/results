import { budgetEntities, type BudgetContent } from "./programme-budget";
import { formatBudgetHeading, paragraphNumberPattern } from "./budget-text";
import { priorityAreaColors } from "./priority-area-colors";
import { priorityAreaReport } from "./priority-area-context";

/** Plain-language names for readers who do not know the budget vocabulary. */
export const priorityAreaShortNames: Record<string, string> = {
  "Promotion of sustained economic growth and sustainable development":
    "Sustainable development",
  "Maintenance of international peace and security": "Peace and security",
  "Development of Africa": "Development of Africa",
  "Promotion and protection of human rights": "Human rights",
  "Effective coordination of humanitarian assistance efforts":
    "Humanitarian assistance",
  "Promotion of international justice and law": "Justice and international law",
  Disarmament: "Disarmament",
  "Drug control, crime prevention and combating terrorism":
    "Drugs, crime and terrorism",
  "Effective functioning of the organization": "Running the Organization",
};

export type PriorityContext = {
  name: string;
  shortName: string;
  color: string;
  /** "Our goals" paragraphs of the Secretary-General's annual report. */
  goals: string[];
  /** "Context" paragraphs of the same chapter. */
  context: string[];
};

/** A subprogramme, or an entity without subprogrammes. Money, mandates,
 * objective and strategy are available at this level and above. */
export type ProgrammeUnitContext = {
  key: string;
  entityId: string;
  subprogrammeId?: string;
  number?: number;
  name: string;
  objective: string | null;
  strategy: string | null;
};

export type EntityContext = {
  id: string;
  code: string | null;
  name: string;
  mainPriority: string | null;
};

export type CountryRegion = { region: string; subregion: string };

export type SecretariatContext = {
  priorities: PriorityContext[];
  /** UN M49 region and subregion by ISO2 code of the result location tags.
   * Codes without an M49 entry are absent. */
  countryRegions: Record<string, CountryRegion>;
  entities: Record<string, EntityContext>;
  units: Record<string, ProgrammeUnitContext>;
};

const paragraphNumber = new RegExp(
  String.raw`^(?:${paragraphNumberPattern})\s+`,
  "u",
);

function clean(text: string | undefined) {
  if (!text) return null;
  return text.replace(paragraphNumber, "").replace(/\s+/g, " ").trim() || null;
}

/** "The objective, to which this subprogramme contributes, is to ensure …"
 * becomes "To ensure …". */
export function plainObjective(text: string | undefined) {
  const cleaned = clean(text);
  if (!cleaned) return null;
  const match = cleaned.match(
    /^The objective(?:,[^,]*,)?(?: of [^,]*?)? is (to .+)$/i,
  );
  return match ? formatBudgetHeading(match[1]) : cleaned;
}

function firstText(contents: BudgetContent[], key: "objectives" | "strategy") {
  for (const content of contents) {
    const value = content[key].find((entry) => entry.trim());
    if (value) return value;
  }
  return undefined;
}

function strategyLead(text: string | undefined) {
  const cleaned = clean(text);
  if (!cleaned) return null;
  // Drop the formulaic opening and any following (a), (b) list.
  const withoutList = cleaned.split(/\s\(a\)\s/)[0].replace(/:\s*$/, ".");
  return withoutList.length > 600
    ? `${withoutList.slice(0, 597).replace(/\s+\S*$/, "")}…`
    : withoutList;
}

export function buildSecretariatContext(
  countryRegions: Record<string, CountryRegion> = {},
): SecretariatContext {
  const priorities = Object.keys(priorityAreaColors).map((name) => {
    const area = priorityAreaReport.areas.find(
      (entry) => entry.priority === name,
    );
    const section = (heading: string) =>
      area?.sections.find((entry) => entry.heading === heading)?.paragraphs ??
      [];
    return {
      name,
      shortName: priorityAreaShortNames[name] ?? name,
      color: priorityAreaColors[name],
      goals: section("Our goals"),
      context: section("Context"),
    };
  });
  const entities: Record<string, EntityContext> = {};
  const units: Record<string, ProgrammeUnitContext> = {};
  for (const entity of budgetEntities) {
    entities[entity.id] = {
      id: entity.id,
      code: entity.code,
      name: entity.name,
      mainPriority: entity.mainPriority,
    };
    units[`${entity.id}:entity`] = {
      key: `${entity.id}:entity`,
      entityId: entity.id,
      name: entity.name,
      objective: plainObjective(firstText(entity.overview, "objectives")),
      strategy: strategyLead(firstText(entity.overview, "strategy")),
    };
    for (const programme of entity.subprogrammes) {
      const key = `${entity.id}:${programme.id}`;
      units[key] = {
        key,
        entityId: entity.id,
        subprogrammeId: programme.id,
        number: programme.number,
        name: formatBudgetHeading(programme.name),
        objective: plainObjective(firstText(programme.sections, "objectives")),
        strategy: strategyLead(firstText(programme.sections, "strategy")),
      };
    }
  }
  return { priorities, entities, units, countryRegions };
}

/** Key of the programme unit that carries a result's money and mandates. */
export function programmeUnitKey(result: {
  reference: { entity: string; context: { subprogramme?: { id: string } } };
}) {
  return `${result.reference.entity}:${result.reference.context.subprogramme?.id ?? "entity"}`;
}
