/* Sources overlay citations of the Organizations page (aggregates of the
 * parts registry, @/lib/sources/parts). Builders run only with ?sources=1. */
import type { Aggregate } from "@/lib/sources/parts";
import {
  entities,
  functionSnapshot,
  snapshot,
  total,
  type Entity,
  type Group,
} from "./model";

export const ENTITIES_FILE = "data/system-entities.json";
export const FUNCTIONS_FILE = "data/system-entity-functions-2025.json";

/** Where an organization's amount in a group comes from. */
export function groupAmountFrom(group: Group, entity: Entity) {
  if (group.lens === "goal")
    return `${ENTITIES_FILE} → entities[code="${entity.code}"].sdgSpending["${group.goal?.number ?? "?"}"]`;
  if (group.lens === "function")
    return `${FUNCTIONS_FILE} → entities["${entity.code}"].spending["${group.id.replace(/^function-/, "")}"] (UNODC added to UN Secretariat)`;
  return `${ENTITIES_FILE} → entities[code="${entity.code}"].spending`;
}

/** Where a group's total comes from. Goals and CEB functions: a total the
 * source states (Open UN SDG export, CEB function export); types of
 * organization: computed in model.ts. */
export function groupTotalFrom(group: Group) {
  if (group.lens === "goal")
    return `${ENTITIES_FILE} → goals[number=${group.goal?.number ?? "?"}].spending`;
  if (group.lens === "function")
    return `${FUNCTIONS_FILE} → functions[key="${group.id.replace(/^function-/, "")}"].spending`;
  return `${ENTITIES_FILE} → categories[].spending (model.ts systemGroups)`;
}

/** A group's spending: the amounts of its organizations, checked against
 * the total the source states for goals and functions. */
export function groupAggregate(group: Group): Aggregate {
  const stated = group.lens !== "system";
  return {
    label: `${group.name}, ${snapshot.year} expenditure`,
    total: group.spending,
    unit: "USD",
    from: groupTotalFrom(group),
    // All non-zero amounts, also the negative ones the list leaves out.
    parts: entities
      .filter((entity) => group.amountOf(entity) !== 0)
      .sort((a, b) => group.amountOf(b) - group.amountOf(a))
      .map((entity) => ({
        label: group.members.includes(entity)
          ? entity.code
          : `${entity.code} (not listed: negative)`,
        value: group.amountOf(entity),
        from: groupAmountFrom(group, entity),
      })),
    ...(stated
      ? {
          stated: { value: group.spending, from: groupTotalFrom(group) },
          tolerance: 1,
        }
      : {
          note: "The type's total in model.ts can include spending of organizations without a card.",
        }),
  };
}

/** The headline: all UN system expenditure, the sum of the organizations
 * (totalSpending is the sum of the same CEB rows,
 * scripts/prepare-system-entities.mjs), checked against the total of the
 * CEB function export (scripts/prepare-system-functions.mjs). */
export function systemTotalAggregate(): Aggregate {
  return {
    label: `UN system expenditure ${snapshot.year}`,
    total,
    unit: "USD",
    from: `${ENTITIES_FILE} → totalSpending`,
    note: `CEB expenditure via Open UN (${snapshot.source}).`,
    stated: {
      value: functionSnapshot.totalSpending,
      from: `${FUNCTIONS_FILE} → totalSpending (CEB function export, year total)`,
    },
    tolerance: 1,
    parts: entities.map((entity) => ({
      label: entity.code,
      value: entity.spending,
      from: `${ENTITIES_FILE} → entities[code="${entity.code}"].spending`,
    })),
  };
}
