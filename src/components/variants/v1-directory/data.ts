// Restored from commit ac809b6 (src/app/page.tsx and
// src/lib/entity-descriptions.ts). Runs on the server at build time.
import { type BudgetEntity, budgetEntities } from "@/lib/programme-budget";
import source from "./entity-descriptions-2027.json";

/** The Office of the Victims' Rights Advocate (own office since export 3)
 * is left out of this old view (owner decision, December 2026: old views
 * are kept, not improved; no site-written description for it). */
const oldViewEntities = budgetEntities.filter((entity) => entity.id !== "vra");

type EntityDescription = {
  text: string;
  symbol: string;
  locator: string;
  update?: { label: string; href: string };
};

const descriptions: Record<string, EntityDescription> = source;

function getEntityDescription(id: string) {
  const description = descriptions[id];
  if (!description) throw new Error(`Missing budget description for ${id}`);
  return description.text;
}

export type DirectoryEntity = {
  id: string;
  name: string;
  code: string | null;
  description: string;
};

export type EntityGroup = {
  name: string;
  entities: DirectoryEntity[];
};

export type PriorityGroup = EntityGroup & {
  headline?: string;
  officialName?: string;
  clusters?: EntityGroup[];
};

export type DirectoryData = { groups: PriorityGroup[] };

const peaceAndSecurity = "Maintenance of international peace and security";
// The order and display labels follow the contents of the 2025 annual report (A/80/1).
const annualReportPriorities = [
  [
    "Promotion of sustained economic growth and sustainable development",
    "Forging pathways for sustainable development",
  ],
  [peaceAndSecurity, "Fostering peace and security"],
  [
    "Development of Africa",
    "Propelling African growth",
    "Development in Africa",
  ],
  ["Promotion and protection of human rights", "Upholding human rights"],
  [
    "Effective coordination of humanitarian assistance efforts",
    "Securing humanitarian assistance",
    "Effective coordination of humanitarian assistance",
  ],
  [
    "Promotion of international justice and law",
    "Advancing justice and international law",
    "Promotion of justice and international law",
  ],
  [
    "Disarmament",
    "Championing disarmament",
    "Advancement of disarmament and non-proliferation",
  ],
  [
    "Drug control, crime prevention and combating terrorism",
    "Combating drugs, crime and terrorism",
  ],
  [
    "Effective functioning of the organization",
    "Enhancing our operations",
    "Effective functioning of the Organization",
  ],
] as const;

const politicalMissionClusters = new Map([
  ["A/81/6 (Sect. 3)/Add.2", "Envoys, advisers and representatives"],
  ["A/81/6 (Sect. 3)/Add.3", "Sanctions monitoring and other mechanisms"],
  ["A/81/6 (Sect. 3)/Add.4", "Regional offices and political missions"],
]);
const protectionSubgroup =
  "Special representatives and coordinators for protection";
const protectionOfficeIds = new Set([
  "osc-sea",
  "osrsg-caac",
  "osrsg-svc",
  "osrsg-vac",
]);

function directoryEntity(entity: BudgetEntity): DirectoryEntity {
  return {
    id: entity.id,
    name: entity.name,
    code: entity.code,
    description: getEntityDescription(entity.id),
  };
}

function directoryGroup(name: string, entities: BudgetEntity[]): PriorityGroup {
  if (name !== peaceAndSecurity) {
    return { name, entities: entities.map(directoryEntity) };
  }

  const byCluster = Map.groupBy(entities, (entity) => {
    if (protectionOfficeIds.has(entity.id)) return protectionSubgroup;

    const symbol =
      entity.overview[0]?.symbol ??
      entity.subprogrammes[0]?.sections[0]?.symbol;
    return symbol ? politicalMissionClusters.get(symbol) : undefined;
  });
  return {
    name,
    entities: (byCluster.get(undefined) ?? []).map(directoryEntity),
    clusters: [...politicalMissionClusters.values(), protectionSubgroup].map(
      (name) => ({
        name,
        entities: (byCluster.get(name) ?? []).map(directoryEntity),
      }),
    ),
  };
}

export function loadData(): DirectoryData {
  const entities = oldViewEntities.filter((entity) => entity.kind === "entity");
  return {
    groups: [
      ...annualReportPriorities.map(
        ([priority, headline, officialName = priority]) => ({
          ...directoryGroup(
            priority,
            entities.filter((entity) => entity.mainPriority === priority),
          ),
          headline,
          officialName,
        }),
      ),
      directoryGroup(
        "Other",
        oldViewEntities.filter(
          (entity) =>
            entity.kind === "budget-unit" || entity.mainPriority === null,
        ),
      ),
    ],
  };
}
