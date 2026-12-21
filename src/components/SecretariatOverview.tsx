import type { ReactNode } from "react";
import { SecretariatPage } from "@/components/SecretariatPage";
import { ResultsPrototypeBar } from "@/components/variants/ResultsPrototypeBar";
import PriorityAreasView from "@/components/variants/n6-stories/View";
import { buildSecretariatContext } from "@/lib/secretariat-context";
import { m49CountryRegions } from "@/lib/m49-regions";
import { indexedBudgetResults } from "@/lib/budget-result-index";
import { priorityAreaColors } from "@/lib/priority-area-colors";
import { formatBudgetHeading } from "@/lib/budget-text";
import { resultThumbnail } from "@/lib/result-thumbnail";
import { resolveContribution } from "@/lib/result-contributions";
import { resultVerdict } from "@/lib/result-verdict";
import { resultAchievement, resultHighlight } from "@/lib/result-highlight";
import locations from "../../data/result-locations.json";
import { normalizeSearchText } from "@/lib/search-text";
import { displayLocationCodes } from "@/lib/result-location-coverage";
import {
  globalLocation,
  unclassified,
  type ExplorerOptions,
} from "@/lib/result-explorer";
import { beneficiaryColors } from "@/lib/beneficiary-colors";
import { taggedEntities } from "@/lib/tagged-budget-results";
import { SHOW_PREVIEW } from "@/lib/site-variant";
import {
  peacekeepingBudgetOptions,
  peacekeepingResults,
} from "@/lib/peacekeeping-results";
import { editorialRankOf } from "@/lib/editorial-ranking";
import secretariatBudget from "../../data/secretariat-expenditure-2025.json";
import secretariatMandates from "../../data/secretariat-mandates-2027.json";
import {
  budgetEntities,
  entityArea,
  findBudgetEntity,
  budgetSections,
  budgetEdition,
} from "@/lib/programme-budget";

export function SecretariatOverview({
  downloads,
}: {
  downloads?: ReactNode;
} = {}) {
  const tagsByResult = new Map(
    taggedEntities.flatMap((entity) =>
      entity.results.map((result) => [result.id, result] as const),
    ),
  );
  const priorities = Object.keys(priorityAreaColors);
  const entityPriorities = new Map(
    budgetEntities.map((entity) => [entity.id, entityArea(entity)]),
  );
  const sectionsById = new Map(
    budgetSections.map((section) => [section.section, section]),
  );
  const results = [...indexedBudgetResults.values()]
    .flat()
    .map(({ reference, organization, result, location, kind }) => {
      const tag = tagsByResult.get(reference.id);
      const beneficiaries = tag?.beneficiaries.map(formatBudgetHeading) ?? [];
      const section = sectionsById.get(location.section);
      const codes =
        tag?.locations === "global"
          ? ("global" as const)
          : tag?.locations
            ? displayLocationCodes(tag.locations)
            : null;
      const budgetKeys = [
        ...(section ? [`part:${section.part.number}`] : []),
        `section:${location.section}`,
        `entity:${reference.entity}`,
        ...(reference.context.subprogramme
          ? [
              `programme:${reference.entity}:${reference.context.subprogramme.id}`,
            ]
          : []),
        ...(location.component
          ? [
              `component:${reference.entity}:${location.subprogrammeId ?? "entity"}:${location.component}`,
            ]
          : []),
      ];
      return {
        id: reference.id,
        reference,
        kind,
        beneficiaries,
        locations: codes,
        budgetKeys,
        searchText: normalizeSearchText(
          [
            reference.title,
            organization,
            reference.context.subprogramme?.name,
            reference.context.subprogramme
              ? `Subprogramme ${reference.context.subprogramme.number}`
              : "",
            entityPriorities.get(reference.entity),
            location.component,
            section?.title,
            section?.part.title,
            ...beneficiaries,
            ...(codes === "global"
              ? ["Global"]
              : (codes ?? []).map(
                  (code) =>
                    (locations as Record<string, { name: string }>)[code]
                      ?.name ?? code,
                )),
            result.narrative,
            ...result.measures.flatMap((measure) => [
              measure.label,
              measure.value,
            ]),
            ...result.figures.flatMap((figure) => [
              figure.title,
              figure.subtitle,
              ...figure.series.map((series) => series.name),
            ]),
          ]
            .filter(Boolean)
            .join(" "),
        ),

        title: formatBudgetHeading(reference.title),
        organization,
        component: location.component
          ? formatBudgetHeading(location.component)
          : undefined,
        budgetSection: {
          id: `section:${location.section}`,
          number: location.section,
          programme: section?.programme ?? null,
          name: formatBudgetHeading(
            section?.title ?? `Section ${location.section}`,
          ),
        },
        budgetPart: section
          ? {
              number: section.part.number,
              title: formatBudgetHeading(section.part.title),
              order: budgetSections.findIndex(
                (entry) => entry.part.number === section.part.number,
              ),
            }
          : undefined,
        programme: section
          ? {
              id: section.programme
                ? `programme:${section.programme.number}`
                : `section:${section.section}`,
              name: formatBudgetHeading(
                section.programme?.title ?? section.title,
              ),
            }
          : undefined,
        thumbnail: resultThumbnail(result, budgetEdition),
        highlight: resultHighlight(result, kind, budgetEdition),
        achievement: resultAchievement(result, budgetEdition),
        ...resultVerdict(result, budgetEdition),
        ...(result.contributesTo
          ? { contributesTo: result.contributesTo.map(resolveContribution) }
          : {}),
        ...(result.implementingEntity
          ? { implementingEntity: result.implementingEntity.name }
          : {}),
        ...editorialRankOf(reference.id),
        priority: entityArea(findBudgetEntity(reference.entity)!),
      };
    })
    .sort(
      (a, b) =>
        (priorities.indexOf(a.priority) < 0
          ? priorities.length
          : priorities.indexOf(a.priority)) -
        (priorities.indexOf(b.priority) < 0
          ? priorities.length
          : priorities.indexOf(b.priority)),
    );

  const budgetOptions = new Map<string, string>();
  const budgetParents = new Map<string, string>();
  const budgetTreeLabels = new Map<string, string>();
  for (const section of budgetSections) {
    const rows = [...indexedBudgetResults.values()]
      .flat()
      .filter((row) => row.location.section === section.section);
    if (!rows.length) continue;
    budgetOptions.set(
      `part:${section.part.number}`,
      `Part ${section.part.number} · ${section.part.title}`,
    );
    budgetOptions.set(
      `section:${section.section}`,
      `Section ${section.section} · ${section.title}`,
    );
    budgetParents.set(
      `section:${section.section}`,
      `part:${section.part.number}`,
    );
    for (const row of rows) {
      const entity = row.reference.context.entity;
      budgetOptions.set(
        `entity:${entity.id}`,
        `${entity.code && entity.code !== entity.name ? `${entity.code} · ` : ""}${entity.name}`,
      );
      // An office stands under its own section; its Section 23 results
      // (technical cooperation, moved to the office) do not move it.
      if (section.section !== "23" || !budgetParents.has(`entity:${entity.id}`))
        budgetParents.set(`entity:${entity.id}`, `section:${section.section}`);
      const programme = row.reference.context.subprogramme;
      if (programme) {
        budgetParents.set(
          `programme:${entity.id}:${programme.id}`,
          `entity:${entity.id}`,
        );
        budgetTreeLabels.set(
          `programme:${entity.id}:${programme.id}`,
          `Subprogramme ${programme.number} · ${programme.name}`,
        );
        budgetOptions.set(
          `programme:${entity.id}:${programme.id}`,
          `${entity.code ?? entity.name} / Subprogramme ${programme.number} · ${programme.name}`,
        );
      }
      if (row.location.component) {
        const componentKey = `component:${entity.id}:${row.location.subprogrammeId ?? "entity"}:${row.location.component}`;
        budgetParents.set(
          componentKey,
          programme
            ? `programme:${entity.id}:${programme.id}`
            : `entity:${entity.id}`,
        );
        budgetTreeLabels.set(componentKey, row.location.component);
        budgetOptions.set(
          `component:${entity.id}:${row.location.subprogrammeId ?? "entity"}:${row.location.component}`,
          `${entity.code ?? entity.name} / ${row.location.component}`,
        );
      }
    }
  }
  const locationCodes = [
    ...new Set(
      results.flatMap((result) =>
        Array.isArray(result.locations) ? result.locations : [],
      ),
    ),
  ];
  const options: ExplorerOptions = {
    priority: [...new Set(results.map((result) => result.priority))].map(
      (value) => ({ value, label: value }),
    ),
    beneficiary: Object.keys(beneficiaryColors)
      .filter((value) => value !== "Unclassified")
      .map((value) => ({ value, label: value }))
      .concat({ value: unclassified, label: "Unclassified" }),
    location: [
      { value: globalLocation, label: "Global coverage" },
      ...locationCodes
        .map((value) => ({
          value,
          label:
            (locations as Record<string, { name: string }>)[value]?.name ??
            value,
        }))
        .sort((a, b) => a.label.localeCompare(b.label)),
      { value: unclassified, label: "No location tags" },
    ],
    budget: [...budgetOptions].map(([value, label]) => ({
      value,
      label,
      parent: budgetParents.get(value),
      treeLabel: budgetTreeLabels.get(value),
    })),
  };

  return (
    <SecretariatPage topBar={<ResultsPrototypeBar />} downloads={downloads}>
      <PriorityAreasView
        results={results}
        filterOptions={options}
        edition={budgetEdition}
        budget={secretariatBudget}
        mandates={secretariatMandates}
        context={buildSecretariatContext(m49CountryRegions())}
        // Preview only: the version "With peacekeeping" (?pk=with) adds
        // these; never sent to the public profile.
        peacekeeping={
          SHOW_PREVIEW
            ? {
                results: peacekeepingResults,
                budget: peacekeepingBudgetOptions,
                locations: [
                  ...new Set(
                    peacekeepingResults.flatMap((result) =>
                      Array.isArray(result.locations) ? result.locations : [],
                    ),
                  ),
                ].map((value) => ({
                  value,
                  label:
                    (locations as Record<string, { name: string }>)[value]
                      ?.name ?? value,
                })),
              }
            : undefined
        }
      />
    </SecretariatPage>
  );
}
