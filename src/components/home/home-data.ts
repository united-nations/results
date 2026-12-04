// Server only: the small summaries the home page shows. Every number is
// computed here from the data files the other pages use, so the browser
// receives only the figures and a few featured results.
import { formatBudgetHeading } from "@/lib/budget-text";
import { indexedBudgetResults } from "@/lib/budget-result-index";
import { m49CountryRegions } from "@/lib/m49-regions";
import { priorityAreaColors } from "@/lib/priority-area-colors";
import { priorityAreaPhoto } from "@/lib/priority-area-context";
import {
  budgetEdition,
  budgetEntities,
  budgetSections,
} from "@/lib/programme-budget";
import {
  declined,
  hasUnitFigure,
  resultAchievement,
  resultHighlight,
} from "@/lib/result-highlight";
import { resultThumbnail } from "@/lib/result-thumbnail";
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
import {
  placeKeys,
  slugify,
} from "@/components/variants/shared/sentence/sentence-filter";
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
  const priorities = new Map(
    budgetEntities.map((entity) => [entity.id, entity.mainPriority ?? "Other"]),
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
        achievement: resultAchievement(result, kind, budgetEdition),
        priority: priorities.get(reference.entity) ?? "Other",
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

/** Featured results on the home page: three areas, each result chosen
 * because its figure says something plain about people (the figure, its
 * years and its label all come from the budget data). Each must pass the
 * site rule `featurable`; a missing or failing one stops the build. */
const featuredTitles = [
  "Enhanced women’s leadership and participation in electoral and political processes",
  "Integrated sustainable mobility and transit-supportive housing",
  "Increased access to rehabilitation support for Palestine refugees with disabilities",
];

/** Site rule E6 for featured results: an achieved figure with a unit
 * (shared rule), whose latest actual value is in the reported year, and that
 * did not decline (shared `declined`, which knows "lower is better"). */
function featurable(result: ExplorerResult, year: number) {
  const highlight = result.highlight;
  if (!hasUnitFigure(result) || highlight?.kind !== "figure") return false;
  const last = [...highlight.actual].sort((a, b) => a.year - b.year).at(-1);
  return last?.year === year && !declined(highlight);
}

export function homeData() {
  const edition = budgetEdition;
  const reportedYear = edition - 2;
  const results = explorerResults();
  const regions = m49CountryRegions();
  const context = buildSecretariatContext(regions);
  const achieved = results.filter((result) => result.kind === "performance");

  const areas = Object.keys(priorityAreaColors).map((priority) => {
    const photo = priorityAreaPhoto(priority);
    if (!photo) throw new Error(`No annual report photo for ${priority}`);
    const name = areaShortName(priority, context);
    const own = results.filter((result) => result.priority === priority);
    return {
      priority,
      name,
      slug: slugify(name),
      color: areaColor(priority, context),
      results: own.length,
      photo: {
        src: photo.src,
        alt: photo.caption,
        credit: photo.credit,
        caption: photo.caption,
        placeAndDate: photo.placeAndDate,
      },
    };
  });

  const featured = featuredTitles.map((title) => {
    const result = achieved.find((entry) => entry.title.startsWith(title));
    if (!result || !featurable(result, reportedYear))
      throw new Error(
        `Featured home result not found or not an achievement in ${reportedYear}: ${title}`,
      );
    return result;
  });
  // Secretariat money: all budget sections (S-all), 2025 expenditure, one
  // US dollar figure (shared/money converts ITC's Swiss francs).
  const money = allSecretariatMoney(secretariatBudget);
  if (!money) throw new Error("No Secretariat expenditure for the home page");

  /** Number of results that match. */
  const count = (match: (result: ExplorerResult) => boolean) =>
    results.filter(match).length;
  const who = "Women and girls";
  /** Results for one group of people, as the results view filters it. */
  const forGroup = (group: string) => {
    const results = count((result) => result.beneficiaries.includes(group));
    if (!results) throw new Error(`No results for ${group}`);
    return { group, results };
  };

  // Goal 0 is the "Non-SDG" row, shown apart as nonSdgSpending.
  const goals = systemEntities.goals
    .filter((goal) => goal.number >= 1 && goal.number <= 17)
    .map((goal) => ({
      number: goal.number,
      name: goal.name,
      spending: goal.spending,
      // Organizations with 2025 spending on this Goal (CEB).
      organizations: systemEntities.entities.filter(
        (entity) =>
          (entity.sdgSpending as Record<string, number>)[String(goal.number)] >
          0,
      ).length,
    }))
    .sort((a, b) => a.number - b.number);

  return {
    edition,
    reportedYear,
    secretariat: {
      results: results.length,
      // Results with what was achieved in the reported year (figure,
      // measure or narrative; see resultAchievement).
      achieved: results.filter((result) => result.achievement).length,
      // Offices, departments and missions that report results or
      // deliverables. Deliverable groups without an office of their own
      // (ids "source-…": cross-cutting tables, special political missions
      // as a group) are not offices and are left out.
      offices: new Set([
        ...results.map((result) => result.reference.entity),
        ...deliverables.records
          .map((record) => record.entity.id)
          .filter((id) => !id.startsWith("source-")),
      ]).size,
      deliverables: deliverables.records.length,
      money: { year: secretariatBudget.year, ...money },
    },
    areas,
    otherResults: results.filter((result) => result.priority === "Other")
      .length,
    featured: {
      results: featured,
      context: contextFor(featured, context),
    },
    shortcuts: {
      who,
      whoResults: count((result) => result.beneficiaries.includes(who)),
      africaResults: count((result) =>
        placeKeys(result, regions).has("region:Africa"),
      ),
      youth: forGroup("Youth"),
      vulnerable: forGroup(
        "Refugees, minorities and other groups in vulnerable situations",
      ),
      developing: forGroup("LDCs, LLDCs, SIDS and other developing countries"),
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

export type HomeData = ReturnType<typeof homeData>;
