"use client";

import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Users, type LucideIcon } from "lucide-react";
import {
  globalLocation,
  unclassified,
  type ExplorerOptions,
  type ExplorerResult,
} from "@/lib/result-explorer";
import type { SecretariatContext } from "@/lib/secretariat-context";
import { entityLabel, shortEntityName } from "../units";
import {
  areaColor,
  areaShortName,
  otherAreaColor,
} from "@/components/look/area";
import {
  beneficiaryIcon,
  beneficiaryLabel as lookBeneficiaryLabel,
} from "@/components/look/beneficiary";
import { updateUrlParams, useUrlSearch } from "./url-state";
import {
  budgetDisplay,
  buildBudgetTree,
  buildSentenceIndex,
  isOfficeKey,
  emptySentence,
  evaluateSentence,
  isSentenceSet,
  officeDisplay,
  paramsToSentence,
  sanitizeSentence,
  isBudgetLine,
  matchesChoices,
  type SentenceValues,
  sentenceKeys,
  sentencePatch,
  sentenceToParams,
  slugify,
  parseQuery,
  regionOrder,
  searchResults,
  toggleValue,
  type BudgetTree,
  type EntityNames,
  type QueryLookup,
  type SentenceCounts,
  type SentenceState,
} from "./sentence-filter";

export type ChoiceOption = {
  /** null is the "any" choice. */
  value: string | null;
  label: string;
  /** Muted second line, e.g. the official name. */
  secondary?: string;
  /** Muted heading above this option. */
  section?: string;
  indent?: boolean;
  count: number;
  /** Colour dot (priority areas). */
  color?: string;
  icon?: LucideIcon;
};

export type OfficeEntry = {
  /** `entity:<id>`, the same key the budget tree uses. */
  value: string;
  code: string;
  short: string;
  name: string;
  count: number;
  /** A budget line listed like an office ("Sectoral advisory services"). */
  budgetLine: boolean;
  /** A heading before this entry ("Peacekeeping"). */
  group?: string;
};

/** Where a completed change came from: the hero sentence, the compact
 * bar or band (and its sheet), or code (`set` and friends by default). */
export type CommitSource = "hero" | "compact" | "api";

export type ChangeOptions = {
  /** False for a step of a change still in progress (typing, ticking in an
   * open list); call `commit` when it ends. Default true. */
  commit?: boolean;
  source?: CommitSource;
};

export type SentenceCommit = { state: SentenceState; source: CommitSource };

export type SentenceFilter = {
  state: SentenceState;
  /** Changes some choices; the rest stay. */
  set: (patch: Partial<SentenceState>, options?: ChangeOptions) => void;
  /** Adds or removes one office (`entity:<id>`); null clears all. */
  toggleOffice: (key: string | null, options?: ChangeOptions) => void;
  /** Adds or removes one budget key (part, section, entity, subprogramme); null
   * clears all. */
  toggleBudget: (key: string | null, options?: ChangeOptions) => void;
  reset: (options?: ChangeOptions) => void;
  /** Ends a change in progress: one history entry, then `onCommit`. */
  commit: (source?: CommitSource) => void;
  /** Results that fit the current choices (deferred while typing). */
  matches: ExplorerResult[];
  /** Results with global coverage that fit every other choice: with a
   * country as the place they do not match, and the list offers them. */
  globalMatches: ExplorerResult[];
  /** Per choice: results of each option with the other choices applied. */
  counts: SentenceCounts;
  /** Plain sentence of the current filter, e.g. "Results about Human
   * rights in Africa by DPPA under Section 3 · Political affairs". For
   * headings and aria-live. */
  description: string;
  /** Whether the sentence offers the achieved/planned choice. */
  statusChoice: boolean;
  /** Whether the sentence offers the area of work choice ("about"). */
  topicChoice: boolean;
  /** The description to use inside a sentence: "all results about Peace
   * and Security by DPPA" (do not lower-case `description`: names). */
  phrase: string;
  /** True when anything differs from "all results … any entity". */
  isSet: boolean;
  /** The text of each blank. */
  display: {
    kind: string;
    topic: string;
    who: string;
    where: string;
    office: string;
    budget: string;
  };
  options: {
    kind: ChoiceOption[];
    topic: ChoiceOption[];
    who: ChoiceOption[];
    where: ChoiceOption[];
  };
  offices: OfficeEntry[];
  budgetTree: BudgetTree;
  /** Offices and budget structure read from the free text, e.g. ["DPPA"]. */
  queryLabels: string[];
  /** False until the URL has been read (prerender and hydration): show a
   * neutral placeholder instead of counts, so a deep link does not first
   * show the unfiltered total. */
  ready: boolean;
  /** Colour of the chosen priority area (vivid data colour), if any. */
  topicColor?: string;
  achievedYear: number;
  edition: number;
};

/** @deprecated The topic list now says "Other work" (areaShortName). */
export const otherTopicLabel = "Other (no main area of work)";

const noSubscribe = () => () => {};

/** Drops the achieved/planned and topic choices unless the view offers
 * them. */
function offered(
  state: SentenceState,
  statusChoice: boolean,
  topicChoice: boolean,
) {
  const kind = statusChoice ? state.kind : null;
  const topic = topicChoice ? state.topic : null;
  return kind === state.kind && topic === state.topic
    ? state
    : { ...state, kind, topic };
}

/** One label set with the other views (shared/look). */
function beneficiaryLabel(value: string) {
  if (value === unclassified) return "No beneficiary tag";
  return lookBeneficiaryLabel(value);
}

export function useSentenceFilter({
  results,
  filterOptions,
  context,
  edition,
  initial,
  url = true,
  onCommit,
  statusChoice = false,
  topicChoice = true,
  otherTopics = true,
}: {
  results: ExplorerResult[];
  filterOptions: ExplorerOptions;
  context: SecretariatContext;
  /** Budget edition (e.g. 2027); achieved results are of edition − 2. */
  edition: number;
  initial?: Partial<SentenceState>;
  /** Keep the sentence in the query string (show, about, for, in, by,
   * under, q)
   * and read it on load and on Back/Forward. Default true. */
  url?: boolean;
  /** Called after each completed change (not on every keystroke, not on
   * Back/Forward), e.g. to scroll to the top of the results. */
  onCommit?: (change: SentenceCommit) => void;
  /** Offer the achieved/planned choice ("Show [all results]") and keep it
   * in the URL (`show`). Default false: the split is no longer the main
   * structure; `show` in old URLs is ignored and cleaned out. */
  statusChoice?: boolean;
  /** Offer the topic choice ("about [any topic]") and read and write it as
   * `about` in the URL. Default true. False for a view whose chapters are
   * the topics: `about` is then not a filter, and the hook leaves it in the
   * URL for the view to read (e.g. to scroll to that chapter). */
  topicChoice?: boolean;
  /** Offer the topics that are no area of work ("No main area of work").
   * Default true. False where only the areas are chapters (the Results
   * page: such results are in no chapter, so the choice would show
   * nothing). */
  otherTopics?: boolean;
}): SentenceFilter {
  const entityNames = useMemo((): EntityNames => {
    const map: EntityNames = new Map();
    for (const result of results) {
      const entity = result.reference.context.entity;
      if (!map.has(entity.id))
        map.set(entity.id, {
          code: entityLabel(entity),
          short: shortEntityName(entity.name),
          name: entity.name,
        });
    }
    return map;
  }, [results]);

  const budgetTree = useMemo(
    () => buildBudgetTree(filterOptions.budget, entityNames),
    [filterOptions, entityNames],
  );

  // Known values of each choice; anything else read from a URL is dropped.
  const values = useMemo((): SentenceValues => {
    const where = new Set<string>([globalLocation, unclassified]);
    for (const option of filterOptions.location) {
      where.add(option.value);
      const region = context.countryRegions[option.value];
      if (region) {
        where.add(`region:${region.region}`);
        where.add(`subregion:${region.subregion}`);
      }
    }
    const who = new Set<string>([unclassified]);
    for (const option of filterOptions.beneficiary) who.add(option.value);
    const keys = [...budgetTree.nodes.keys()];
    return {
      who,
      where,
      offices: new Set(keys.filter(isOfficeKey)),
      // Every node: an entity can be chosen in the budget slot too.
      budget: new Set(keys),
    };
  }, [filterOptions, context.countryRegions, budgetTree]);

  // Local state; with `url`, the query string is the source of truth and
  // this only holds `initial` until the URL names a choice.
  const [local, setLocal] = useState<SentenceState>(() => ({
    ...emptySentence,
    ...initial,
  }));
  const topicSlugs = useMemo(() => {
    const toSlug = new Map<string, string>();
    for (const option of filterOptions.priority)
      toSlug.set(option.value, slugify(option.value));
    const fromSlug = new Map<string, string>();
    for (const priority of context.priorities) {
      // Older links used the previous short names; they still work.
      fromSlug.set(slugify(priority.shortName), priority.name);
      toSlug.set(priority.name, slugify(areaShortName(priority.name, context)));
    }
    for (const [name, slug] of toSlug) fromSlug.set(slug, name);
    return {
      to: (topic: string) => toSlug.get(topic) ?? slugify(topic),
      from: (slug: string) => fromSlug.get(slug),
    };
  }, [filterOptions, context]);
  const paramKeys = useMemo(
    () => sentenceKeys({ topic: topicChoice }),
    [topicChoice],
  );
  const search = useUrlSearch();
  // False while prerendering and hydrating: the URL is not read yet, so
  // counts are not known (the static HTML has no query string).
  const hydrated = useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  );
  // Counts follow the deferred state; right after hydration it still holds
  // the prerendered (unfiltered) state for one render.
  const deferredSearch = useDeferredValue(search);
  const ready =
    !url ||
    (hydrated &&
      !(
        deferredSearch === "" &&
        paramKeys.some((key) => new URLSearchParams(search).has(key))
      ));
  const state = useMemo(() => {
    if (!url) return offered(local, statusChoice, topicChoice);
    const params = new URLSearchParams(search);
    const named = paramKeys.some((key) => params.has(key));
    return named || !initial
      ? offered(
          sanitizeSentence(
            paramsToSentence(params, topicSlugs.from, { topic: topicChoice }),
            values,
          ),
          statusChoice,
          topicChoice,
        )
      : offered(local, statusChoice, topicChoice);
  }, [
    url,
    search,
    local,
    initial,
    topicSlugs,
    values,
    statusChoice,
    topicChoice,
    paramKeys,
  ]);
  // Clean unknown values out of the URL (replace, no history entry).
  useEffect(() => {
    if (!url) return;
    const params = new URLSearchParams(search);
    if (!paramKeys.some((key) => params.has(key))) return;
    const clean = sentenceToParams(state, topicSlugs.to);
    if (
      paramKeys.some(
        (key) =>
          params.getAll(key).join("\u0000") !==
          clean.getAll(key).join("\u0000"),
      )
    )
      updateUrlParams(sentencePatch(clean, paramKeys));
  }, [url, search, state, topicSlugs, paramKeys]);
  // History: a completed change adds one entry, so Back undoes it. The
  // first live step of a change (typing, ticking offices in an open
  // popover) pushes an entry, later steps replace it, and the commit
  // (popover closed, Enter, blur, chip click) ends it.
  const stateRef = useRef(state);
  const pending = useRef(false);
  const committedKey = useRef<string | null>(null);
  const onCommitRef = useRef(onCommit);
  const keyOf = useCallback(
    (value: SentenceState) => sentenceToParams(value, topicSlugs.to).toString(),
    [topicSlugs],
  );
  useEffect(() => {
    stateRef.current = state;
    if (!pending.current) committedKey.current = keyOf(state);
  }, [state, keyOf]);
  useEffect(() => {
    onCommitRef.current = onCommit;
  }, [onCommit]);
  const commit = useCallback(
    (source: CommitSource = "api") => {
      pending.current = false;
      const current = stateRef.current;
      const key = keyOf(current);
      if (key === committedKey.current) return;
      committedKey.current = key;
      onCommitRef.current?.({ state: current, source });
    },
    [keyOf],
  );
  const update = useCallback(
    (
      change: (current: SentenceState) => SentenceState,
      { commit: done = true, source = "api" }: ChangeOptions = {},
    ) => {
      const next = offered(change(stateRef.current), statusChoice, topicChoice);
      stateRef.current = next;
      setLocal(next);
      if (url)
        updateUrlParams(
          sentencePatch(sentenceToParams(next, topicSlugs.to), paramKeys),
          { push: !pending.current },
        );
      pending.current = true;
      if (done) commit(source);
    },
    [url, topicSlugs, commit, statusChoice, topicChoice, paramKeys],
  );
  const deferred = useDeferredValue(state);
  const achievedYear = edition - 2;

  const index = useMemo(
    () => buildSentenceIndex(results, context.countryRegions),
    [results, context.countryRegions],
  );

  const lookup = useMemo((): QueryLookup => {
    const sections = new Map<string, string>();
    const parts = new Map<string, string>();
    for (const result of results) {
      if (result.budgetSection)
        sections.set(
          result.budgetSection.number.toLowerCase(),
          result.budgetSection.name,
        );
      if (result.budgetPart)
        parts.set(
          result.budgetPart.number.toLowerCase(),
          result.budgetPart.title,
        );
    }
    const entities = new Map<string, { id: string; code: string }>();
    for (const [id, names] of entityNames)
      if (names.code !== names.name)
        entities.set(names.code.toLowerCase(), { id, code: names.code });
    return { entities, sections, parts };
  }, [results, entityNames]);

  const parsed = useMemo(
    () => parseQuery(deferred.query, lookup),
    [deferred.query, lookup],
  );
  const searched = useMemo(
    () => searchResults(results, parsed),
    [results, parsed],
  );
  const { matches, counts } = useMemo(
    () => evaluateSentence(searched, deferred, index),
    [searched, deferred, index],
  );
  const globalMatches = useMemo(
    () =>
      searched.filter((result) =>
        matchesChoices(result, { ...deferred, where: globalLocation }, index),
      ),
    [searched, deferred, index],
  );

  // ---- Options ---------------------------------------------------------------
  const kindOptions: ChoiceOption[] = useMemo(
    () => [
      { value: null, label: "All results", count: counts.kind.total },
      {
        value: "performance",
        label: `Achieved in ${achievedYear}`,
        secondary: `The budget prints a ${achievedYear} actual value or report`,
        count: counts.kind.map.get("performance") ?? 0,
      },
      {
        value: "planned",
        label: `New for ${edition}`,
        secondary: `No ${achievedYear} actual printed: planned for ${edition}`,
        count: counts.kind.map.get("planned") ?? 0,
      },
    ],
    [counts, achievedYear, edition],
  );

  const topicOptions: ChoiceOption[] = useMemo(
    () => [
      {
        value: null,
        label: "Any area",
        // All area colours in one dot.
        color: `conic-gradient(${context.priorities
          .map((priority) => areaColor(priority.name, context))
          .join(", ")})`,
        count: counts.topic.total,
      },
      ...context.priorities.map((priority) => ({
        value: priority.name,
        label: areaShortName(priority.name, context),
        secondary:
          areaShortName(priority.name, context) !== priority.name
            ? priority.name
            : undefined,
        color: areaColor(priority.name, context),
        count: counts.topic.map.get(priority.name) ?? 0,
      })),
      ...filterOptions.priority
        .filter(
          (option) =>
            otherTopics &&
            !context.priorities.some(
              (priority) => priority.name === option.value,
            ),
        )
        .map((option) => ({
          value: option.value,
          label: areaShortName(option.value, context),
          secondary: "No main area of work",
          color: otherAreaColor,
          count: counts.topic.map.get(option.value) ?? 0,
        })),
    ],
    [counts, context, filterOptions, otherTopics],
  );

  const whoOptions: ChoiceOption[] = useMemo(() => {
    const list: ChoiceOption[] = [
      {
        value: null,
        label: "Anyone",
        icon: Users,
        count: counts.who.total,
      },
    ];
    // One line per group, no second line (owner, 15 Dec 2026: the full
    // tag name told the reader nothing new).
    for (const option of filterOptions.beneficiary)
      list.push({
        value: option.value,
        label: beneficiaryLabel(option.value),
        icon:
          option.value === unclassified
            ? undefined
            : beneficiaryIcon(option.value),
        count: counts.who.map.get(option.value) ?? 0,
      });
    return list;
  }, [counts, filterOptions]);

  const regionTree = useMemo(() => {
    const tree = new Map<string, Set<string>>();
    for (const option of filterOptions.location) {
      const region = context.countryRegions[option.value];
      if (!region) continue;
      if (!tree.has(region.region)) tree.set(region.region, new Set());
      tree.get(region.region)!.add(region.subregion);
    }
    return regionOrder
      .filter((region) => tree.has(region))
      .map((region) => ({
        region,
        subregions: [...tree.get(region)!].sort((a, b) => a.localeCompare(b)),
      }));
  }, [filterOptions, context.countryRegions]);

  const whereOptions: ChoiceOption[] = useMemo(() => {
    const placeCount = (value: string) => counts.where.map.get(value) ?? 0;
    return [
      { value: null, label: "Anywhere", count: counts.where.total },
      {
        value: globalLocation,
        label: "Global coverage",
        count: placeCount(globalLocation),
      },
      ...regionTree.flatMap(({ region, subregions }, position) => [
        {
          value: `region:${region}`,
          label: region,
          section: position === 0 ? "Regions" : undefined,
          count: placeCount(`region:${region}`),
        },
        ...subregions.map((subregion) => ({
          value: `subregion:${subregion}`,
          label: subregion,
          indent: true,
          count: placeCount(`subregion:${subregion}`),
        })),
      ]),
      ...filterOptions.location
        .filter(
          (option) =>
            option.value !== globalLocation && option.value !== unclassified,
        )
        .map((option, position) => ({
          value: option.value,
          label: option.label,
          section: position === 0 ? "Countries and territories" : undefined,
          count: placeCount(option.value),
        })),
      {
        value: unclassified,
        label: "No location tags",
        section: "Other",
        count: placeCount(unclassified),
      },
    ];
  }, [counts, regionTree, filterOptions]);

  // Peacekeeping missions (version "With peacekeeping", entity ids
  // "pk-<mission>") come after the Secretariat offices, under their own
  // heading.
  const offices: OfficeEntry[] = useMemo(() => {
    const isMission = (id: string) => id.startsWith("pk-");
    const entries = [...entityNames]
      .map(([id, names]) => ({
        value: `entity:${id}`,
        ...names,
        count: counts.offices.map.get(`entity:${id}`) ?? 0,
        budgetLine: isBudgetLine(names),
        mission: isMission(id),
      }))
      .sort(
        (a, b) =>
          Number(a.mission) - Number(b.mission) || a.code.localeCompare(b.code),
      );
    return entries.map(({ mission, ...entry }, index) =>
      mission && !entries[index - 1]?.mission
        ? { ...entry, group: "Peacekeeping" }
        : entry,
    );
  }, [entityNames, counts]);

  // ---- Blanks and description -------------------------------------------------
  const labelOf = (options: ChoiceOption[], value: string | null) =>
    options.find((entry) => entry.value === value)?.label ?? options[0].label;

  const kindDisplay =
    state.kind === "performance"
      ? `results achieved in ${achievedYear}`
      : state.kind === "planned"
        ? `results new for ${edition}`
        : "all results";
  const topicDisplay = state.topic
    ? labelOf(topicOptions, state.topic)
    : "any area";
  const whoDisplay = !state.who
    ? "anyone"
    : state.who === unclassified
      ? "results without a beneficiary tag"
      : beneficiaryLabel(state.who);
  const whereDisplay = !state.where
    ? "anywhere"
    : state.where === globalLocation
      ? "with global coverage"
      : state.where === unclassified
        ? "without location tags"
        : `in ${labelOf(whereOptions, state.where)}`;
  const office = officeDisplay(budgetTree, state.offices);
  const budget = budgetDisplay(budgetTree, state.budget);

  const description = [
    state.kind === "performance"
      ? `Results achieved in ${achievedYear}`
      : state.kind === "planned"
        ? `Results new for ${edition}`
        : "All results",
    state.topic && `about ${topicDisplay}`,
    state.who && `for ${whoDisplay}`,
    state.where && whereDisplay,
    state.offices.length > 0 && `by ${office}`,
    state.budget.length > 0 && `under ${budget}`,
    state.query.trim() && `matching “${state.query.trim()}”`,
  ]
    .filter(Boolean)
    .join(" ");
  // Only the first letter changes, so names keep their case ("by DPPA").
  const phrase = description[0].toLowerCase() + description.slice(1);

  const set = useCallback(
    (patch: Partial<SentenceState>, options?: ChangeOptions) =>
      update((current) => ({ ...current, ...patch }), options),
    [update],
  );
  const toggleOffice = useCallback(
    (key: string | null, options?: ChangeOptions) =>
      update(
        (current) => ({
          ...current,
          offices: toggleValue(current.offices, key),
        }),
        options,
      ),
    [update],
  );
  const toggleBudget = useCallback(
    (key: string | null, options?: ChangeOptions) =>
      update(
        (current) => ({
          ...current,
          budget: toggleValue(current.budget, key),
        }),
        options,
      ),
    [update],
  );
  const reset = useCallback(
    (options?: ChangeOptions) => update(() => emptySentence, options),
    [update],
  );

  return {
    state,
    set,
    toggleOffice,
    toggleBudget,
    reset,
    commit,
    matches,
    globalMatches,
    counts,
    description,
    phrase,
    statusChoice,
    topicChoice,
    isSet: isSentenceSet(state),
    display: {
      kind: kindDisplay,
      topic: topicDisplay,
      who: whoDisplay,
      where: whereDisplay,
      office,
      budget,
    },
    options: {
      kind: kindOptions,
      topic: topicOptions,
      who: whoOptions,
      where: whereOptions,
    },
    offices,
    budgetTree,
    queryLabels: parsed.labels,
    topicColor: state.topic ? areaColor(state.topic, context) : undefined,
    ready,
    achievedYear,
    edition,
  };
}
