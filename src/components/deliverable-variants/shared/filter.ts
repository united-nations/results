"use client";

import { useMemo, useState } from "react";
import { areaColor, areaShortName } from "@/components/look";
import type { ChoiceOption } from "@/components/variants/shared/sentence";
import {
  entityLabel,
  shortEntityName,
} from "@/components/variants/shared/units";
import type { SecretariatContext } from "@/lib/secretariat-context";
import { normalizeSearchText, searchTerms } from "@/lib/search-text";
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

export type FilterState = {
  kind: Kind;
  /** "A" (a category) or "A|<standardized subcategory>". */
  type: string | null;
  /** Entity id. */
  office: string | null;
  /** Priority (area) name. */
  area: string | null;
  query: string;
};

export const emptyFilter: FilterState = {
  kind: "all",
  type: null,
  office: null,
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
      : "Other counted outputs";
}

/** Ordered area names: the context order, "Other budget units" last. */
export function areaOrder(context: SecretariatContext) {
  return new Map(context.priorities.map((entry, index) => [entry.name, index]));
}

function searchText(item: Deliverable) {
  return normalizeSearchText(
    `${item.kind === "narrative" ? narrativeBody(item) : item.title} ${item.entity.name} ${item.entity.code ?? ""} ${item.standardizedSubcategory ?? ""} ${item.unit} ${item.programme} ${item.subprogramme?.name ?? ""} ${item.category}`,
  );
}

type Facet = "kind" | "type" | "office" | "area";

function matcher(state: FilterState, skip: Facet | null) {
  return (item: Deliverable) =>
    (skip === "kind" || state.kind === "all" || item.kind === state.kind) &&
    (skip === "type" ||
      state.type === null ||
      (state.type.includes("|")
        ? typeKey(item) === state.type
        : item.categoryCode === state.type)) &&
    (skip === "office" ||
      state.office === null ||
      item.entity.id === state.office) &&
    (skip === "area" || state.area === null || item.priority === state.area);
}

/** Filter state, matching lines and the options of each blank (counts are
 * faceted: each blank counts with the other blanks applied). */
export function useDeliverableFilter(
  records: Deliverable[] | undefined,
  context: SecretariatContext,
  initial: Partial<FilterState> = {},
) {
  const [state, setState] = useState<FilterState>({
    ...emptyFilter,
    ...initial,
  });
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
    () => textMatches.filter(matcher(state, null)),
    [textMatches, state],
  );

  const options = useMemo(() => {
    const count = (skip: Facet) => textMatches.filter(matcher(state, skip));
    const byKind = count("kind");
    const kind: ChoiceOption[] = [
      { value: "all", label: "all outputs", count: byKind.length },
      {
        value: "numeric",
        label: "counted outputs",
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
    const officeList = [
      ...new Map(all.map((item) => [item.entity.id, item])).values(),
    ].sort(
      (a, b) =>
        (order.get(a.priority) ?? 99) - (order.get(b.priority) ?? 99) ||
        officeLabel(a).localeCompare(officeLabel(b)),
    );
    const office: ChoiceOption[] = [
      { value: null, label: "any office", count: byOffice.length },
    ];
    let lastArea = "";
    for (const item of officeList) {
      const label = officeLabel(item);
      const long = officeLongName(item);
      office.push({
        value: item.entity.id,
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
    return { kind, type, office, area };
  }, [textMatches, state, records, context]);

  const labels = {
    kind: options.kind.find((option) => option.value === state.kind)!.label,
    type:
      options.type.find((option) => option.value === state.type)?.label ??
      "any type",
    office:
      options.office.find((option) => option.value === state.office)?.label ??
      "any office",
    area:
      options.area.find((option) => option.value === state.area)?.label ??
      "any topic",
  };

  const set = (patch: Partial<FilterState>) =>
    setState((current) => ({ ...current, ...patch }));
  const active =
    state.kind !== "all" ||
    state.type !== null ||
    state.office !== null ||
    state.area !== null ||
    state.query.trim() !== "";

  /** Lines that match the search and every blank except `skip`. */
  const facetRows = (skip: Facet) => textMatches.filter(matcher(state, skip));

  return {
    /** False until the lines are loaded: show no count yet. */
    ready: records !== undefined,
    state,
    set,
    facetRows,
    reset: () => setState(emptyFilter),
    active,
    matches,
    options,
    labels,
  };
}

export type DeliverableFilter = ReturnType<typeof useDeliverableFilter>;
