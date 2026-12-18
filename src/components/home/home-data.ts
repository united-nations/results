// Server only: the small summaries the home page shows. Every number is
// computed here from the data files the other pages use, so the browser
// receives only the figures and a few featured results.
import { resultTitles } from "../variants/shared/card/describe";
import { formatBudgetHeading } from "@/lib/budget-text";
import { contributesToGoal } from "@/lib/goal-floor";
import { isDeliverableOffice } from "@/lib/deliverable-office";
import { indexedBudgetResults } from "@/lib/budget-result-index";
import { m49CountryRegions } from "@/lib/m49-regions";
import { priorityAreaColors } from "@/lib/priority-area-colors";
import { priorityAreaPhoto } from "@/lib/priority-area-context";
import {
  budgetEdition,
  entityArea,
  findBudgetEntity,
  budgetSections,
} from "@/lib/programme-budget";
import {
  resultAchievement,
  resultHighlight,
  figureValueText,
} from "@/lib/result-highlight";
import { homeLeads } from "@/lib/editorial-order";
import { editorialEntries } from "@/lib/editorial-ranking";
import { secretariatResultCounts } from "@/lib/result-counts";
import { resultThumbnail } from "@/lib/result-thumbnail";
import { resolveContribution } from "@/lib/result-contributions";
import { resultVerdict } from "@/lib/result-verdict";
import type { ExplorerResult } from "@/lib/result-explorer";
import { displayLocationCodes } from "@/lib/result-location-coverage";
import {
  buildSecretariatContext,
  programmeUnitKey,
  type SecretariatContext,
} from "@/lib/secretariat-context";
import { taggedEntities } from "@/lib/tagged-budget-results";
import { areaColor, areaShortName } from "@/components/look/area";
import { allSecretariatMoney } from "@/components/variants/shared/money";
import { slugify } from "@/components/variants/shared/sentence/sentence-filter";
import secretariatBudget from "../../../data/secretariat-expenditure-2025.json";
import systemEntities from "../../../data/system-entities.json";
import uninfoExpenditure from "../../../public/data/uninfo/annual-expenditure-2025.json";
import plans from "../../../public/data/uninfo/plans/manifest.json";
import deliverables from "../../../public/data/secretariat-deliverables-2027.json";

/** The programme budget results as the results views build them (see
 * SecretariatOverview), without the search text the home page does not
 * need. */
function explorerResults(): ExplorerResult[] {
  const tags = new Map(
    taggedEntities.flatMap((entity) =>
      entity.results.map((result) => [result.id, result] as const),
    ),
  );
  const sections = new Map(
    budgetSections.map((section) => [section.section, section]),
  );
  return [...indexedBudgetResults.values()]
    .flat()
    .map(({ reference, organization, result, location, kind }) => {
      const tag = tags.get(reference.id);
      const section = sections.get(location.section);
      return {
        id: reference.id,
        reference,
        kind,
        beneficiaries: tag?.beneficiaries.map(formatBudgetHeading) ?? [],
        locations:
          tag?.locations === "global"
            ? ("global" as const)
            : tag?.locations
              ? displayLocationCodes(tag.locations)
              : null,
        budgetKeys: [],
        searchText: "",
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
        priority: entityArea(findBudgetEntity(reference.entity)!),
      };
    });
}

/** Only what the featured cards and their side panels read. */
function contextFor(
  results: ExplorerResult[],
  context: SecretariatContext,
): SecretariatContext {
  const entities = new Set(results.map((result) => result.reference.entity));
  const units = new Set(results.map(programmeUnitKey));
  const codes = new Set(
    results.flatMap((result) =>
      Array.isArray(result.locations) ? result.locations : [],
    ),
  );
  const pick = <T>(record: Record<string, T>, keep: (key: string) => boolean) =>
    Object.fromEntries(Object.entries(record).filter(([key]) => keep(key)));
  return {
    // Cards read only names and colours; the report paragraphs stay out.
    priorities: context.priorities.map((priority) => ({
      ...priority,
      goals: [],
      context: [],
    })),
    entities: pick(context.entities, (key) => entities.has(key)),
    units: pick(context.units, (key) => units.has(key)),
    countryRegions: pick(context.countryRegions, (key) => codes.has(key)),
  };
}

/** Home page leads (owner decision, December 2026): three cards, rank 1
 * of the first three priority areas in report order
 * (src/lib/editorial-order.ts homeLeads). */
export const homeLeadCount = 3;

export function homeData() {
  const edition = budgetEdition;
  const reportedYear = edition - 2;
  const results = explorerResults();
  const regions = m49CountryRegions();
  const context = buildSecretariatContext(regions);
  // Results and those achieved in the reported year: the shared rule of
  // the results page and the card status (src/lib/result-counts.ts).
  const counts = secretariatResultCounts(results);

  // Every result counts in exactly one area of the list (entityArea): a
  // name that is not in the list stops the build.
  for (const area of counts.byArea.keys())
    if (!(area in priorityAreaColors))
      throw new Error(`Results have the area "${area}", not a priority area`);
  const areas = Object.keys(priorityAreaColors).map((priority) => {
    const photo = priorityAreaPhoto(priority);
    if (!photo) throw new Error(`No annual report photo for ${priority}`);
    const areaResults = counts.byArea.get(priority);
    if (!areaResults) throw new Error(`No results for the area ${priority}`);
    const name = areaShortName(priority, context);
    return {
      priority,
      name,
      slug: slugify(name),
      color: areaColor(priority, context),
      results: areaResults,
      // The marks of the hero graphic: one per result, in the order of
      // homePreviews (their texts load from data/home-previews.json).
      count: results.filter((result) => result.priority === priority).length,
      photo: {
        src: photo.src,
        alt: photo.caption,
        credit: photo.credit,
        caption: photo.caption,
        placeAndDate: photo.placeAndDate,
        focus: photo.focus,
      },
    };
  });

  const byId = new Map(results.map((result) => [result.id, result]));
  const featured = homeLeads(
    Object.keys(priorityAreaColors).map((priority) => {
      const ranked = editorialEntries
        .filter((entry) => entry.priority === priority)
        .map((entry) => {
          const result = byId.get(entry.id);
          if (!result)
            throw new Error(`Ranked result ${entry.id} is not a home result`);
          return result;
        });
      if (!ranked.length) throw new Error(`No ranked results for ${priority}`);
      return { area: priority, ranked };
    }),
    homeLeadCount,
  );
  // The section says "Achieved in" the reported year.
  for (const result of featured)
    if (result.achievement?.year !== reportedYear)
      throw new Error(
        `Home lead result has no achievement in ${reportedYear}: ${result.title}`,
      );
  // UN Secretariat money: all budget sections (S-all), 2025 expenditure, one
  // US dollar figure (shared/money converts ITC's Swiss francs).
  const money = allSecretariatMoney(secretariatBudget);
  if (!money) throw new Error("No Secretariat expenditure for the home page");

  // Goal 0 is the "Non-SDG" row, shown apart as nonSdgSpending.
  const goals = systemEntities.goals
    .filter((goal) => goal.number >= 1 && goal.number <= 17)
    .map((goal) => ({
      number: goal.number,
      name: goal.name,
      spending: goal.spending,
      // Organizations listed under this Goal (CEB 2025, goal-floor.ts).
      organizations: systemEntities.entities.filter((entity) =>
        contributesToGoal(entity.sdgSpending, goal.number),
      ).length,
    }))
    .sort((a, b) => a.number - b.number);

  return {
    edition,
    reportedYear,
    secretariat: {
      results: counts.results,
      // Results achieved in 2025 (D1, resultAchievement: a "Programme
      // performance in 2025" format, or a printed 2025 actual): the filter
      // "Achieved in 2025" gives the same.
      achieved: counts.achieved,
      // Offices, departments and missions that report results or
      // deliverables. Budget units that are not offices (the two Section 23
      // units of technical cooperation, unnamed source units) are left out,
      // as on the Deliverables page.
      offices: new Set([
        ...counts.entities,
        ...deliverables.records
          .map((record) => record.entity)
          .filter(isDeliverableOffice)
          .map((entity) => entity.id),
      ]).size,
      deliverables: deliverables.records.length,
      money: { year: secretariatBudget.year, ...money },
    },
    areas,
    featured: {
      results: featured,
      context: contextFor(featured, context),
    },
    system: {
      year: systemEntities.year,
      organizations: systemEntities.entities.length,
      spending: systemEntities.totalSpending,
      notByGoal: systemEntities.nonSdgSpending,
      goals,
      countryTeams: {
        // The latest plan of each country, as the country-teams page
        // counts them; a multi-country plan counts once. (The manifest
        // also lists earlier plans.)
        latestPlans: new Set(
          Object.values(plans.countries).map(
            (country) => country.latest_plan_id,
          ),
        ).size,
        countries: Object.keys(plans.countries).length,
        reportedYear: uninfoExpenditure.year,
        reported: uninfoExpenditure.uninfoExpenditure,
        reportingCountries: uninfoExpenditure.reportingCountries,
      },
    },
  };
}

/** The text of one mark of the home graphic (ResultFlow): only the fact it
 * shows, not the time series. */
function resultPreview(result: ExplorerResult, reportedYear: number) {
  const fact = result.highlight;
  const planned =
    fact?.kind === "figure"
      ? fact.valueType === "planned"
      : fact?.type === "planned";
  return {
    id: result.id,
    headline: formatBudgetHeading(resultTitles(result).title),
    period:
      fact && (planned || fact.year !== reportedYear)
        ? planned
          ? `Target ${fact.year}`
          : String(fact.year)
        : undefined,
    value:
      fact?.kind === "figure" ? figureValueText(fact, fact.value) : undefined,
    detail:
      fact?.kind === "figure"
        ? [fact.label, fact.qualifier].filter(Boolean).join(" · ")
        : fact?.text,
  };
}

/** The texts of the home graphic's marks by area slug, in the order of the
 * marks. Not in the home page HTML: a static route handler writes them
 * (src/app/data/home-previews.json) and the graphic loads them when the
 * browser is idle. */
export function homePreviews() {
  const reportedYear = budgetEdition - 2;
  const results = explorerResults();
  const context = buildSecretariatContext(m49CountryRegions());
  return Object.fromEntries(
    Object.keys(priorityAreaColors).map((priority) => [
      slugify(areaShortName(priority, context)),
      results
        .filter((result) => result.priority === priority)
        .map((result) => resultPreview(result, reportedYear)),
    ]),
  );
}

export type HomePreviews = ReturnType<typeof homePreviews>;
export type HomePreview = HomePreviews[string][number];

export type HomeData = ReturnType<typeof homeData>;
