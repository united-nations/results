// Restored from commit cdb8b01 (src/app/page.tsx, src/lib/budget-hierarchy.ts
// and src/lib/entity-descriptions.ts). Runs on the server at build time.
import {
  type BudgetContent,
  type BudgetEntity,
  budgetEntities,
  budgetSections,
} from "@/lib/programme-budget";
import type { BudgetHierarchyNode, BudgetScope } from "./budget-scope";
import source from "./entity-descriptions-2027.json";

/** The Office of the Victims' Rights Advocate (own office since export 3)
 * is left out of this old view (owner decision, December 2026: old views
 * are kept, not improved; no site-written description for it). */
const oldViewEntities = budgetEntities.filter((entity) => entity.id !== "vra");

type EntityDescription = { text: string; symbol: string; locator: string };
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

export type EntityGroup = { name: string; entities: DirectoryEntity[] };

export type PriorityGroup = EntityGroup & {
  headline?: string;
  officialName?: string;
  clusters?: EntityGroup[];
};

export type V2Data = {
  directory: PriorityGroup[];
  budgetHierarchy: BudgetHierarchyNode[];
};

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

function buildDirectory(): PriorityGroup[] {
  const entities = oldViewEntities.filter((entity) => entity.kind === "entity");
  return [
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
  ];
}

function componentNodes(contents: BudgetContent[], scope: BudgetScope) {
  const names = new Set(contents.flatMap(({ component }) => component ?? []));
  return [...names].map((component): BudgetHierarchyNode => ({
    id: JSON.stringify([
      ...scope.sections,
      scope.entity,
      scope.subprogrammeId,
      component,
    ]),
    label: /^Component\b/i.test(component)
      ? component
      : `Component · ${component}`,
    entityIds: scope.entity ? [scope.entity] : [],
    scope: { ...scope, component },
    children: [],
  }));
}

function entitiesInSection(section: string): BudgetHierarchyNode[] {
  return oldViewEntities.flatMap((entity) => {
    const overview = entity.overview.filter(
      (content) => content.section === section,
    );
    const scope = { sections: [section], entity: entity.id };
    const subprogrammes = entity.subprogrammes.flatMap(
      (programme): BudgetHierarchyNode[] => {
        const contents = programme.sections.filter(
          (content) => content.section === section,
        );
        if (!contents.length) return [];
        const subprogrammeScope = { ...scope, subprogrammeId: programme.id };
        return [
          {
            id: JSON.stringify([section, entity.id, programme.id]),
            label: `Subprogramme ${programme.number} · ${programme.name}`,
            entityIds: [entity.id],
            scope: subprogrammeScope,
            children: componentNodes(contents, subprogrammeScope),
          },
        ];
      },
    );
    if (!overview.length && !subprogrammes.length) return [];
    return [
      {
        id: JSON.stringify([section, entity.id]),
        label:
          entity.code && entity.code !== entity.name
            ? `${entity.code} · ${entity.name}`
            : entity.name,
        entityIds: [entity.id],
        scope,
        children: [...componentNodes(overview, scope), ...subprogrammes],
      },
    ];
  });
}

function buildBudgetHierarchy(): BudgetHierarchyNode[] {
  return [
    ...Map.groupBy(
      budgetSections.toSorted((a, b) =>
        a.section.localeCompare(b.section, "en", { numeric: true }),
      ),
      (section) => section.part.number,
    ).values(),
  ].map((sections) => {
    const { part } = sections[0];
    const children = sections.map(({ section, title, programme }) => {
      const entities = entitiesInSection(section);
      const sameTitle = programme?.title.toLowerCase() === title.toLowerCase();
      const label = programme
        ? `Programme ${programme.number} · Section ${section} — ${sameTitle ? title : `${programme.title} / ${title}`}`
        : `Section ${section} — ${title}`;
      return {
        id: section,
        label,
        entityIds: entities.flatMap((entity) => entity.entityIds),
        scope: { sections: [section] },
        children: entities,
      };
    });
    return {
      id: `part:${part.number}`,
      label: `Part ${part.number} — ${part.title}`,
      entityIds: [...new Set(children.flatMap((section) => section.entityIds))],
      scope: { sections: sections.map((section) => section.section) },
      children,
    };
  });
}

/** Server-computed data for this view. */
export function loadData(): V2Data {
  return {
    directory: buildDirectory(),
    budgetHierarchy: buildBudgetHierarchy(),
  };
}
