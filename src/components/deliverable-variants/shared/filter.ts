"use client";

import { useMemo, useSyncExternalStore } from "react";
import { areaColor, areaShortName } from "@/components/look";
import {
  updateUrlParams,
  useUrlSearch,
  type ChoiceOption,
} from "@/components/variants/shared/sentence";
import {
  buildBudgetTree,
  budgetDisplay,
  officeDisplay,
  slugify,
  toggleValue,
  type EntityNames,
} from "@/components/variants/shared/sentence/sentence-filter";
import type { ExplorerOption } from "@/lib/result-explorer";
import {
  entityLabel,
  shortEntityName,
} from "@/components/variants/shared/units";
import type { SecretariatContext } from "@/lib/secretariat-context";
import { normalizeSearchText, searchTerms } from "@/lib/search-text";
import { budgetKeys, readOffices, subprogrammeNumber } from "./budget-keys";
import {
  isOffice,
  narrativeBody,
  outputName,
  reportingUnitName,
  type Deliverable,
} from "./data";

/** Plain titles of the five budget categories of deliverables. */
export const categoryTitles: Record<string, string> = {
  A: "Meetings and decisions",
  B: "Knowledge",
  C: "Advice and services",
  D: "Communication",
  E: "Running the Organization",
};

/** One line on what each category holds, for readers. */
export const categoryBlurbs: Record<string, string> = {
  A: "Meetings serviced and documents prepared for Member State bodies.",
  B: "Training, publications, technical materials, projects and missions.",
  C: "Advice, good offices, databases and direct services.",
  D: "Outreach, media relations, digital content and libraries.",
  E: "Administration, oversight, legal services and technology.",
};

export type Kind = "all" | "numeric" | "narrative";

/** A budget section with its part (data/ppb-2027.json `budgetSections`),
 * for the Part level of the budget structure in the office chooser. */
export type BudgetSectionInfo = {
  section: string;
  title: string;
  part: { number: string; title: string };
};

export type FilterState = {
  kind: Kind;
  /** "A" (a category) or "A|<standardized subcategory>". */
  type: string | null;
  /** Entities ("entity:<id>"), as in the results filter. Several: a line
   * matches when it is of any of them. URL `by`. */
  offices: string[];
  /** Budget keys, as in the results filter: "part:II", "section:3",
   * "entity:<id>", "programme:<entity>:<subprogramme id>". Several: a line
   * matches when it falls under any of them. URL `under`. */
  budget: string[];
  /** Priority (area) name. */
  area: string | null;
  query: string;
};

export const emptyFilter: FilterState = {
  kind: "all",
  type: null,
  offices: [],
  budget: [],
  area: null,
  query: "",
};

/** Name of the reporting unit: acronym (or short name) for offices. */
export function officeLabel(
  item: Pick<Deliverable, "entity" | "budgetSection" | "symbol">,
) {
  return isOffice(item.entity)
    ? entityLabel(item.entity)
    : reportingUnitName(item);
}

export function officeLongName(
  item: Pick<Deliverable, "entity" | "budgetSection" | "symbol">,
) {
  return isOffice(item.entity)
    ? shortEntityName(item.entity.name)
    : reportingUnitName(item);
}

/** Output type key of a line: category and standardized subcategory. */
export function typeKey(item: Deliverable) {
  return `${item.categoryCode}|${item.standardizedSubcategory ?? ""}`;
}

function typeLabel(item: Deliverable) {
  return item.standardizedSubcategory
    ? outputName(item)
    : item.kind === "narrative"
      ? "Other services"
      : "Other counted deliverables";
}

/** Ordered area names: the context order, "Other work" last. */
export function areaOrder(context: SecretariatContext) {
  return new Map(context.priorities.map((entry, index) => [entry.name, index]));
}

function searchText(item: Deliverable) {
  return normalizeSearchText(
    `${item.kind === "narrative" ? narrativeBody(item) : item.title} ${item.entity.name} ${item.entity.code ?? ""} ${item.standardizedSubcategory ?? ""} ${item.unit} ${item.programme} ${item.subprogramme?.name ?? ""} ${item.category}`,
  );
}

type Facet = "kind" | "type" | "office" | "budget" | "area";

/** Part → Section → Entity → Subprogramme of the lines, in budget order
 * (the order of `sections`, else the order of the lines). */
function budgetOptions(
  records: Deliverable[],
  sections: readonly BudgetSectionInfo[],
) {
  const options = new Map<string, ExplorerOption>();
  const add = (option: ExplorerOption) => {
    if (!options.has(option.value)) options.set(option.value, option);
  };
  const order = new Map(sections.map((entry, index) => [entry.section, index]));
  const sorted = records.toSorted(
    (a, b) =>
      (order.get(a.budgetSection.number) ?? Infinity) -
      (order.get(b.budgetSection.number) ?? Infinity),
  );
  const info = new Map(sections.map((entry) => [entry.section, entry]));
  for (const item of sorted) {
    const section = item.budgetSection;
    const entry = info.get(section.number);
    if (entry)
      add({
        value: `part:${entry.part.number}`,
        label: `Part ${entry.part.number} · ${entry.part.title}`,
      });
    add({
      value: `section:${section.number}`,
      label: `Section ${section.number} · ${section.name}`,
      ...(entry ? { parent: `part:${entry.part.number}` } : {}),
    });
    add({
      value: `entity:${item.entity.id}`,
      label: officeLabel(item),
      parent: `section:${section.number}`,
    });
    if (item.subprogramme) {
      const number = subprogrammeNumber(item.subprogramme.id);
      add({
        value: `programme:${item.entity.id}:${item.subprogramme.id}`,
        label: item.subprogramme.name,
        treeLabel: number
          ? `Subprogramme ${number} · ${item.subprogramme.name}`
          : `Subprogramme · ${item.subprogramme.name}`,
        parent: `entity:${item.entity.id}`,
      });
    }
  }
  return [...options.values()];
}

function matcher(
  state: FilterState,
  skip: Facet | null,
  keysOf: (item: Deliverable) => string[],
) {
  return (item: Deliverable) =>
    (skip === "kind" || state.kind === "all" || item.kind === state.kind) &&
    (skip === "type" ||
      state.type === null ||
      (state.type.includes("|")
        ? typeKey(item) === state.type
        : item.categoryCode === state.type)) &&
    (skip === "office" ||
      state.offices.length === 0 ||
      state.offices.includes(`entity:${item.entity.id}`)) &&
    (skip === "budget" ||
      state.budget.length === 0 ||
      keysOf(item).some((key) => state.budget.includes(key))) &&
    (skip === "area" || state.area === null || item.priority === state.area);
}

// ---- URL ---------------------------------------------------------------------
// The filter lives in the query string, with the keys of the results finder
// where they mean the same: `about` (topic slug), `by` (repeated, an
// entity: `entity:<id>`), `under` (repeated, a budget key: `section:3`,
// `entity:<id>`, …), `q`. An old link with one bare office id (`by=dppa`)
// still works: it reads as `entity:dppa`; a budget key in `by` (an older
// link) reads as `under`.
// Deliverables add `show` (counted | words) and `type` (category letter, or
// letter and subcategory slug: `a.meetings-with-conference-services`).

/** Query parameters of the deliverables filter. */
export const filterParamKeys = [
  "show",
  "type",
  "by",
  "under",
  "about",
  "q",
] as const;

const kindToParam: Record<Kind, string | null> = {
  all: null,
  numeric: "counted",
  narrative: "words",
};

function typeSlug(type: string) {
  const [code, sub] = type.split("|");
  return sub === undefined
    ? code.toLowerCase()
    : `${code.toLowerCase()}.${slugify(sub) || "other"}`;
}

function topicSlug(area: string, context: SecretariatContext) {
  return slugify(areaShortName(area, context));
}

function stateToPatch(state: FilterState, context: SecretariatContext) {
  return {
    show: kindToParam[state.kind],
    type: state.type ? typeSlug(state.type) : null,
    by: state.offices.length ? state.offices : null,
    under: state.budget.length ? state.budget : null,
    about: state.area ? topicSlug(state.area, context) : null,
    q: state.query.trim() ? state.query : null,
  };
}

/** Reads the filter from the query string. Unknown values are dropped once
 * the lines are loaded (before, they cannot be checked). */
function paramsToState(
  params: URLSearchParams,
  records: Deliverable[] | undefined,
  context: SecretariatContext,
  budgetKeySet: ReadonlySet<string>,
): FilterState {
  const show = params.get("show");
  const kind: Kind =
    show === "counted" ? "numeric" : show === "words" ? "narrative" : "all";
  const by = readOffices(params);
  const under = [
    ...new Set([
      ...by.filter((key) => !key.startsWith("entity:")),
      ...params
        .getAll("under")
        .map((value) => value.trim())
        .filter(Boolean)
        // Entity ids are lower case, as in `by` (readOffices).
        .map((value) =>
          /^entity:/i.test(value) ? value.toLowerCase() : value,
        ),
    ]),
  ];
  const entities = by.filter((key) => key.startsWith("entity:"));
  const type = params.get("type")?.toLowerCase() || null;
  const about = params.get("about") || null;
  const areas = new Map<string, string>();
  for (const entry of context.priorities) {
    areas.set(topicSlug(entry.name, context), entry.name);
    areas.set(slugify(entry.shortName), entry.name);
  }
  const types = new Map<string, string>();
  for (const item of records ?? []) {
    types.set(typeSlug(item.categoryCode), item.categoryCode);
    types.set(typeSlug(typeKey(item)), typeKey(item));
    areas.set(topicSlug(item.priority, context), item.priority);
  }
  return {
    kind,
    type:
      type === null
        ? null
        : records === undefined
          ? null
          : (types.get(type) ?? null),
    offices:
      records === undefined
        ? entities
        : entities.filter((key) => budgetKeySet.has(key)),
    budget:
      records === undefined
        ? under
        : under.filter((key) => budgetKeySet.has(key)),
    area: about === null ? null : (areas.get(about) ?? null),
    query: params.get("q") ?? "",
  };
}

const noSubscribe = () => () => {};

/** Filter state (in the URL), matching lines and the options of each blank
 * (counts are faceted: each blank counts with the other blanks applied). */
export function useDeliverableFilter(
  records: Deliverable[] | undefined,
  context: SecretariatContext,
  /** Budget sections with their parts: the Part level of the budget
   * structure. Without them the structure starts at the sections. */
  sections: readonly BudgetSectionInfo[] = [],
) {
  const search = useUrlSearch();
  const parts = useMemo(
    () => new Map(sections.map((entry) => [entry.section, entry.part.number])),
    [sections],
  );
  const budgetTree = useMemo(() => {
    const names: EntityNames = new Map();
    for (const item of records ?? [])
      names.set(item.entity.id, {
        code: officeLabel(item),
        short: officeLongName(item),
        name: isOffice(item.entity) ? item.entity.name : officeLongName(item),
      });
    return buildBudgetTree(budgetOptions(records ?? [], sections), names);
  }, [records, sections]);
  const keysOf = useMemo(() => {
    const keys = new Map(
      (records ?? []).map((item) => [item.id, budgetKeys(item, parts)]),
    );
    return (item: Deliverable) => keys.get(item.id) ?? budgetKeys(item, parts);
  }, [records, parts]);
  // False while prerendering and hydrating: the URL is not read yet.
  const hydrated = useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  );
  const state = useMemo(
    () =>
      paramsToState(
        new URLSearchParams(search),
        records,
        context,
        new Set(budgetTree.nodes.keys()),
      ),
    [search, records, context, budgetTree],
  );
  const index = useMemo(
    () =>
      records
        ? new Map(records.map((item) => [item.id, searchText(item)]))
        : null,
    [records],
  );
  const terms = useMemo(() => searchTerms(state.query), [state.query]);

  const textMatches = useMemo(() => {
    if (!records || !index) return [];
    if (!terms.length) return records;
    return records.filter((item) => {
      const text = index.get(item.id)!;
      return terms.every((term) => text.includes(term));
    });
  }, [records, index, terms]);

  const matches = useMemo(
    () => textMatches.filter(matcher(state, null, keysOf)),
    [textMatches, state, keysOf],
  );

  const options = useMemo(() => {
    const count = (skip: Facet) =>
      textMatches.filter(matcher(state, skip, keysOf));
    const byKind = count("kind");
    const kind: ChoiceOption[] = [
      { value: "all", label: "all deliverables", count: byKind.length },
      {
        value: "numeric",
        label: "counted deliverables",
        secondary:
          "Meetings, documents, days, publications: planned and delivered",
        count: byKind.filter((item) => item.kind === "numeric").length,
      },
      {
        value: "narrative",
        label: "services and advice",
        secondary: "Described in words, without numbers",
        count: byKind.filter((item) => item.kind === "narrative").length,
      },
    ];

    const byType = count("type");
    const all = records ?? [];
    const typeCounts = Map.groupBy(byType, typeKey);
    const categoryCounts = Map.groupBy(byType, (item) => item.categoryCode);
    const typeList = [
      ...new Map(all.map((item) => [typeKey(item), item])).values(),
    ];
    const type: ChoiceOption[] = [
      { value: null, label: "any type", count: byType.length },
    ];
    for (const code of Object.keys(categoryTitles)) {
      type.push({
        value: code,
        label: categoryTitles[code],
        secondary: `All of ${code}. ${all.find((item) => item.categoryCode === code)?.category ?? ""}`,
        section: `${code}. ${categoryTitles[code]}`,
        count: categoryCounts.get(code)?.length ?? 0,
      });
      const items = typeList
        .filter((item) => item.categoryCode === code)
        .map((item) => ({
          value: typeKey(item),
          label: typeLabel(item),
          indent: true,
          count: typeCounts.get(typeKey(item))?.length ?? 0,
        }))
        .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
      type.push(...items);
    }

    const order = areaOrder(context);
    const byOffice = count("office");
    const officeCounts = Map.groupBy(byOffice, (item) => item.entity.id);
    // Lines under each budget key (part, section, entity, subprogramme),
    // with every other blank applied.
    const byBudget = count("budget");
    const budgetCounts = new Map<string, number>();
    for (const item of byBudget)
      for (const key of keysOf(item))
        budgetCounts.set(key, (budgetCounts.get(key) ?? 0) + 1);
    const officeList = [
      ...new Map(all.map((item) => [item.entity.id, item])).values(),
    ].sort(
      (a, b) =>
        (order.get(a.priority) ?? 99) - (order.get(b.priority) ?? 99) ||
        officeLabel(a).localeCompare(officeLabel(b)),
    );
    const office: ChoiceOption[] = [
      { value: null, label: "any entity", count: byOffice.length },
    ];
    let lastArea = "";
    for (const item of officeList) {
      const label = officeLabel(item);
      const long = officeLongName(item);
      office.push({
        value: `entity:${item.entity.id}`,
        label,
        secondary: long !== label ? long : undefined,
        section:
          item.priority !== lastArea
            ? areaShortName(item.priority, context)
            : undefined,
        color: areaColor(item.priority, context),
        count: officeCounts.get(item.entity.id)?.length ?? 0,
      });
      lastArea = item.priority;
    }

    const byArea = count("area");
    const areaCounts = Map.groupBy(byArea, (item) => item.priority);
    const areas = [...new Set(all.map((item) => item.priority))].sort(
      (a, b) => (order.get(a) ?? 99) - (order.get(b) ?? 99),
    );
    const area: ChoiceOption[] = [
      { value: null, label: "any topic", count: byArea.length },
      ...areas.map((name) => ({
        value: name,
        label: areaShortName(name, context),
        color: areaColor(name, context),
        count: areaCounts.get(name)?.length ?? 0,
      })),
    ];
    return {
      kind,
      type,
      office,
      area,
      budgetCounts: { total: byBudget.length, map: budgetCounts },
    };
  }, [textMatches, state, records, context, keysOf]);

  const labels = {
    kind: options.kind.find((option) => option.value === state.kind)!.label,
    type:
      options.type.find((option) => option.value === state.type)?.label ??
      "any type",
    office:
      state.offices.length === 1
        ? (options.office.find((option) => option.value === state.offices[0])
            ?.label ?? officeDisplay(budgetTree, state.offices))
        : officeDisplay(budgetTree, state.offices),
    budget: budgetDisplay(budgetTree, state.budget),
    area:
      options.area.find((option) => option.value === state.area)?.label ??
      "any topic",
  };

  /** A choice adds a history entry (Back undoes it); typing replaces it. */
  const set = (patch: Partial<FilterState>) =>
    updateUrlParams(stateToPatch({ ...state, ...patch }, context), {
      push: !("query" in patch),
    });
  const active =
    state.kind !== "all" ||
    state.type !== null ||
    state.offices.length > 0 ||
    state.budget.length > 0 ||
    state.area !== null ||
    state.query.trim() !== "";

  /** Lines that match the search and every blank except `skip`. */
  const facetRows = (skip: Facet) =>
    textMatches.filter(matcher(state, skip, keysOf));

  /** Adds or removes one entity; null clears the choice. */
  const toggleOffice = (key: string | null) =>
    set({ offices: toggleValue(state.offices, key) });
  /** Adds or removes one budget key; null clears the choice. */
  const toggleBudget = (key: string | null) =>
    set({ budget: toggleValue(state.budget, key) });

  return {
    /** False until the lines are loaded and the URL is read: no count yet. */
    ready: records !== undefined && hydrated,
    state,
    set,
    facetRows,
    toggleOffice,
    toggleBudget,
    budgetTree,
    reset: () =>
      updateUrlParams(stateToPatch(emptyFilter, context), { push: true }),
    active,
    matches,
    options,
    labels,
  };
}

export type DeliverableFilter = ReturnType<typeof useDeliverableFilter>;
