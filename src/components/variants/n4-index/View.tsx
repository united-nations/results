"use client";

import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { ChevronDown } from "lucide-react";
import { SearchInput } from "@un-eosg/ui/components/search-input";
import { SegmentedControl } from "@un-eosg/ui/components/segmented-control";
import { typography } from "@un-eosg/ui/typography";
import { cn } from "@/lib/utils";
import {
  emptyExplorerFilters,
  filterExplorerResults,
  globalLocation,
  unclassified,
  type ExplorerResult,
} from "@/lib/result-explorer";
import { programmeUnitKey } from "@/lib/secretariat-context";
import { openBudgetLink, resultGroupBudget } from "@/lib/secretariat-budget";
import {
  resultGroupMandates,
  sectionMandatesHref,
} from "@/lib/secretariat-mandates";
import type { VariantProps } from "../types";
import { entityLabel, shortEntityName } from "../shared/units";
import {
  buildGroups,
  beneficiaryLabel,
  noBeneficiaryLabel,
  otherTopicLabel,
  regionOrder,
  type GroupBy,
  type IndexGroup,
} from "./grouping";
import { InlineChoice, type ChoiceOption } from "./QuestionSentence";
import {
  GroupMoneyContext,
  PlaceNamesContext,
  ResultsIndexList,
  UnitFundingContext,
} from "./ResultsIndexList";
import type { UnitFunding } from "./CompactFunding";

type Kind = "performance" | "planned";
type Choices = {
  kind: Kind | null;
  topic: string | null;
  who: string | null;
  where: string | null;
  offices: string[];
};
type Dimension = keyof Choices;
const noChoices: Choices = {
  kind: null,
  topic: null,
  who: null,
  where: null,
  offices: [],
};
const memberStates = "__member-states";
/** Height of the sticky bar under the site header (summary or "Jump to"). */
const barHeight = 44;

const groupByOptions = [
  { value: "topic", label: "Topic" },
  { value: "beneficiary", label: "Beneficiary" },
  { value: "place", label: "Place" },
  { value: "budget", label: "Budget" },
  { value: "entity", label: "Entity" },
] as const;

function headerHeight() {
  const value = getComputedStyle(document.documentElement).getPropertyValue(
    "--site-header-height",
  );
  return Number.parseFloat(value) || 0;
}

type Lookup = {
  entities: Map<string, { id: string; code: string }>;
  sections: Map<string, string>;
  parts: Map<string, string>;
};

/** Reads entity acronyms ("dppa"), "section 3" and "part II" in the query as
 * structure; the rest stays full text. Structured parts combine with OR. */
function parseQuery(query: string, lookup: Lookup) {
  const keys: string[] = [];
  const labels: string[] = [];
  let text = query.replace(
    /\bsection\s+(\d+[a-z]?)\b/gi,
    (match, number: string) => {
      const name = lookup.sections.get(number.toLowerCase());
      if (!name) return match;
      keys.push(`section:${number.toLowerCase()}`);
      labels.push(`Section ${number.toUpperCase()} · ${name}`);
      return " ";
    },
  );
  text = text.replace(
    /\bpart\s+([ivxlcdm]+|\d+)\b/gi,
    (match, number: string) => {
      const title = lookup.parts.get(number.toLowerCase());
      if (!title) return match;
      keys.push(`part:${number.toLowerCase()}`);
      labels.push(`Part ${number.toUpperCase()} · ${title}`);
      return " ";
    },
  );
  const rest: string[] = [];
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const entity = lookup.entities.get(word.toLowerCase());
    if (entity) {
      keys.push(`entity:${entity.id}`.toLowerCase());
      labels.push(entity.code);
    } else rest.push(word);
  }
  return { keys: new Set(keys), labels, text: rest.join(" ") };
}

function placeKeys(
  result: ExplorerResult,
  regions: VariantProps["context"]["countryRegions"],
) {
  const keys = new Set<string>();
  if (result.locations === "global") keys.add(globalLocation);
  else if (!result.locations?.length) keys.add(unclassified);
  else
    for (const code of result.locations) {
      keys.add(code);
      const region = regions[code];
      if (region) {
        keys.add(`region:${region.region}`);
        keys.add(`subregion:${region.subregion}`);
      }
    }
  return keys;
}

const tally = (values: Iterable<string>[]) => {
  const map = new Map<string, number>();
  for (const list of values)
    for (const value of new Set(list))
      map.set(value, (map.get(value) ?? 0) + 1);
  return map;
};

export default function View({
  results,
  filterOptions,
  edition,
  budget,
  mandates,
  context,
}: VariantProps) {
  const [choices, setChoices] = useState<Choices>(noChoices);
  const [query, setQuery] = useState("");
  const [groupBy, setGroupBy] = useState<GroupBy>("topic");
  /** Lenses switched to automatically (by choosing entities, or by searching
   * a budget section or part), with the lens to return to. */
  const autoLens = useRef<Partial<Record<GroupBy, GroupBy>>>({});
  const deferredQuery = useDeferredValue(query);
  const deferredChoices = useDeferredValue(choices);
  const achievedYear = edition - 2;

  const memberStateValues = useMemo(
    () =>
      filterOptions.beneficiary
        .map((option) => option.value)
        .filter((value) => value.startsWith("Member States")),
    [filterOptions],
  );

  const places = useMemo(
    () =>
      new Map(
        results.map((result) => [
          result.id,
          placeKeys(result, context.countryRegions),
        ]),
      ),
    [results, context.countryRegions],
  );

  const entities = useMemo(() => {
    const map = new Map<string, { id: string; code: string; name: string }>();
    for (const result of results) {
      const entity = result.reference.context.entity;
      if (!map.has(entity.id))
        map.set(entity.id, {
          id: entity.id,
          code: entityLabel(entity),
          name: entity.name,
        });
    }
    return [...map.values()].sort((a, b) => a.code.localeCompare(b.code));
  }, [results]);

  const lookup = useMemo((): Lookup => {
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
    return {
      entities: new Map(
        entities
          .filter((entity) => entity.code !== entity.name)
          .map((entity) => [entity.code.toLowerCase(), entity]),
      ),
      sections,
      parts,
    };
  }, [results, entities]);

  const structured = useMemo(
    () => parseQuery(deferredQuery, lookup),
    [deferredQuery, lookup],
  );

  const searched = useMemo(() => {
    const rows = filterExplorerResults(
      results,
      emptyExplorerFilters,
      structured.text,
    );
    return structured.keys.size
      ? rows.filter((row) =>
          row.budgetKeys.some((key) => structured.keys.has(key.toLowerCase())),
        )
      : rows;
  }, [results, structured]);

  const matches = useCallback(
    (result: ExplorerResult, current: Choices, omit?: Dimension) => {
      const { kind, topic, who, where, offices } = current;
      if (omit !== "kind" && kind && result.kind !== kind) return false;
      if (omit !== "topic" && topic && result.priority !== topic) return false;
      if (omit !== "who" && who) {
        const tags = result.beneficiaries;
        const ok =
          who === memberStates
            ? tags.some((tag) => memberStateValues.includes(tag))
            : who === unclassified
              ? !tags.length
              : tags.includes(who);
        if (!ok) return false;
      }
      if (omit !== "where" && where && !places.get(result.id)?.has(where))
        return false;
      if (
        omit !== "offices" &&
        offices.length &&
        !offices.includes(result.reference.entity)
      )
        return false;
      return true;
    },
    [memberStateValues, places],
  );

  const filtered = useMemo(
    () => searched.filter((result) => matches(result, deferredChoices)),
    [searched, matches, deferredChoices],
  );

  // Counts of each choice with the other choices applied.
  const counts = useMemo(() => {
    const without = (dimension: Dimension) =>
      searched.filter((result) => matches(result, deferredChoices, dimension));
    const kindRows = without("kind");
    const topicRows = without("topic");
    const whoRows = without("who");
    const whereRows = without("where");
    const officeRows = without("offices");
    return {
      kind: {
        total: kindRows.length,
        map: tally(kindRows.map((row) => [row.kind ?? ""])),
      },
      topic: {
        total: topicRows.length,
        map: tally(topicRows.map((row) => [row.priority])),
      },
      who: {
        total: whoRows.length,
        map: tally(
          whoRows.map((row) =>
            row.beneficiaries.length
              ? [
                  ...row.beneficiaries,
                  ...(row.beneficiaries.some((tag) =>
                    memberStateValues.includes(tag),
                  )
                    ? [memberStates]
                    : []),
                ]
              : [unclassified],
          ),
        ),
      },
      where: {
        total: whereRows.length,
        map: tally(whereRows.map((row) => places.get(row.id) ?? [])),
      },
      offices: {
        total: officeRows.length,
        map: tally(officeRows.map((row) => [row.reference.entity])),
      },
    };
  }, [searched, matches, deferredChoices, memberStateValues, places]);

  const placeChosen = Boolean(deferredChoices.where);
  const groups = useMemo(
    () =>
      buildGroups(filtered, groupBy, context, filterOptions, {
        placeFirst: placeChosen,
        query: structured.text,
      }),
    [filtered, groupBy, context, filterOptions, placeChosen, structured.text],
  );

  const money = useCallback(
    (rows: ExplorerResult[]): UnitFunding["money"] => {
      const allocation = resultGroupBudget(budget, rows);
      const link = openBudgetLink(budget, allocation.nodeIds);
      return {
        amount: allocation.amount,
        partial: allocation.partial,
        values: allocation.values,
        chf: allocation.chf,
        href: link.href,
        destination: link.label,
      };
    },
    [budget],
  );

  const funding = useMemo(() => {
    const map = new Map<string, UnitFunding>();
    for (const [key, unitResults] of Map.groupBy(results, programmeUnitKey)) {
      const section = unitResults[0].budgetSection?.number;
      map.set(key, {
        money: money(unitResults),
        mandates: {
          ...resultGroupMandates(mandates, unitResults),
          href: section ? sectionMandatesHref(mandates, section) : undefined,
        },
      });
    }
    return map;
  }, [results, mandates, money]);

  // Money of whole budget sections and entities, for their group headings.
  const sectionMoney = useMemo(
    () =>
      new Map(
        [
          ...Map.groupBy(
            results,
            (result) => result.budgetSection?.number ?? "",
          ),
        ].map(([number, rows]) => [`section-${number}`, money(rows)]),
      ),
    [results, money],
  );
  const entityMoney = useMemo(
    () =>
      new Map(
        [...Map.groupBy(results, (result) => result.reference.entity)].map(
          ([id, rows]) => [id, money(rows)],
        ),
      ),
    [results, money],
  );
  const groupMoney =
    groupBy === "budget"
      ? sectionMoney
      : groupBy === "entity"
        ? entityMoney
        : noMoney;

  const locationNames = useMemo(
    () =>
      new Map(
        filterOptions.location.map((option) => [option.value, option.label]),
      ),
    [filterOptions],
  );
  const placeNames =
    deferredChoices.where &&
    deferredChoices.where !== globalLocation &&
    deferredChoices.where !== unclassified
      ? locationNames
      : null;

  // ---- Choices --------------------------------------------------------------
  const set = (key: Exclude<Dimension, "offices">) => (value: string | null) =>
    setChoices((current) => ({ ...current, [key]: value }));

  /** Switches to `lens` when its condition turns on, and back to the
   * previous lens when it turns off, unless the reader chose a lens since. */
  const followLens = (lens: GroupBy, was: boolean, now: boolean) => {
    const auto = autoLens.current;
    if (now && !was && groupBy !== lens && !(lens in auto)) {
      auto[lens] = groupBy;
      setGroupBy(lens);
      setActiveKey(null);
    } else if (!now && was && lens in auto) {
      const previous = auto[lens]!;
      delete auto[lens];
      if (groupBy === lens) {
        setGroupBy(previous);
        setActiveKey(null);
      }
    }
  };
  const budgetQuery = (text: string) =>
    [...parseQuery(text, lookup).keys].some(
      (key) => key.startsWith("section:") || key.startsWith("part:"),
    );
  const changeQuery = (text: string) => {
    followLens("budget", budgetQuery(query), budgetQuery(text));
    setQuery(text);
  };
  const setOffices = (next: string[]) => {
    setChoices((current) => ({ ...current, offices: next }));
    followLens("entity", choices.offices.length > 0, next.length > 0);
  };
  const toggleOffice = (value: string | null) =>
    setOffices(
      value === null
        ? []
        : choices.offices.includes(value)
          ? choices.offices.filter((entry) => entry !== value)
          : [...choices.offices, value],
    );
  const clearAll = () => {
    // Return to the lens the reader had before any automatic switch.
    const auto = autoLens.current;
    let lens = groupBy;
    while (auto[lens] && auto[lens] !== lens) {
      const previous: GroupBy = auto[lens]!;
      delete auto[lens];
      lens = previous;
    }
    autoLens.current = {};
    if (lens !== groupBy) {
      setGroupBy(lens);
      setActiveKey(null);
    }
    setChoices(noChoices);
    setQuery("");
  };

  const kindOptions: ChoiceOption[] = [
    { value: null, label: "all results", count: counts.kind.total },
    {
      value: "performance",
      label: `achieved results (${achievedYear})`,
      count: counts.kind.map.get("performance") ?? 0,
    },
    {
      value: "planned",
      label: `planned results (${edition})`,
      count: counts.kind.map.get("planned") ?? 0,
    },
  ];
  const topicOptions: ChoiceOption[] = [
    { value: null, label: "any topic", count: counts.topic.total },
    ...context.priorities.map((priority) => ({
      value: priority.name,
      label: priority.shortName,
      secondary:
        priority.shortName !== priority.name ? priority.name : undefined,
      count: counts.topic.map.get(priority.name) ?? 0,
    })),
    ...filterOptions.priority
      .filter(
        (option) =>
          !context.priorities.some(
            (priority) => priority.name === option.value,
          ),
      )
      .map((option) => ({
        value: option.value,
        label: otherTopicLabel,
        count: counts.topic.map.get(option.value) ?? 0,
      })),
  ];
  const whoOptions: ChoiceOption[] = [
    { value: null, label: "anyone", count: counts.who.total },
  ];
  for (const option of filterOptions.beneficiary) {
    const count = counts.who.map.get(option.value) ?? 0;
    if (memberStateValues.includes(option.value)) {
      if (option.value === memberStateValues[0])
        whoOptions.push({
          value: memberStates,
          label: "Member States",
          count: counts.who.map.get(memberStates) ?? 0,
        });
      whoOptions.push({
        value: option.value,
        label: option.label.replace(/^Member States /, ""),
        indent: true,
        count,
      });
    } else
      whoOptions.push({
        value: option.value,
        label: beneficiaryLabel(option.value),
        count,
      });
  }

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

  const placeCount = (value: string) => counts.where.map.get(value) ?? 0;
  const whereOptions: ChoiceOption[] = [
    { value: null, label: "anywhere", count: counts.where.total },
    {
      value: globalLocation,
      label: "Global coverage",
      count: placeCount(globalLocation),
    },
    ...regionTree.flatMap(({ region, subregions }, index) => [
      {
        value: `region:${region}`,
        label: region,
        section: index === 0 ? "Regions" : undefined,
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
      .map((option, index) => ({
        value: option.value,
        label: option.label,
        section: index === 0 ? "Countries and territories" : undefined,
        count: placeCount(option.value),
      })),
    {
      value: unclassified,
      label: "No location tags",
      section: "Other",
      count: placeCount(unclassified),
    },
  ];
  const officeOptions: ChoiceOption[] = [
    { value: null, label: "any office", count: counts.offices.total },
    ...entities.map((entity) => {
      const short = shortEntityName(entity.name);
      return {
        value: entity.id,
        label: entity.code,
        secondary: entity.code !== short ? short : undefined,
        count: counts.offices.map.get(entity.id) ?? 0,
      };
    }),
  ];

  const label = (options: ChoiceOption[], value: string | null) =>
    options.find((entry) => entry.value === value)?.label ?? options[0].label;
  const whoLabel = (value: string | null) =>
    value === unclassified
      ? noBeneficiaryLabel.toLowerCase()
      : value === "Enabling"
        ? beneficiaryLabel(value)
        : memberStateValues.includes(value ?? "")
          ? value!
          : label(whoOptions, value);
  const placeLabel = (value: string) => label(whereOptions, value);
  const whereDisplay = (value: string | null) =>
    !value
      ? "anywhere"
      : value === globalLocation
        ? "with global coverage"
        : value === unclassified
          ? "without location tags"
          : `in ${placeLabel(value)}`;
  const officeCodes = choices.offices.map(
    (id) => entities.find((entity) => entity.id === id)?.code ?? id,
  );
  const officeDisplay = !officeCodes.length
    ? "any office"
    : officeCodes.length <= 3
      ? officeCodes.join(", ")
      : `${officeCodes.length} offices`;

  const anythingSet =
    Boolean(choices.kind || choices.topic || choices.who || choices.where) ||
    choices.offices.length > 0 ||
    query.trim().length > 0;

  const summary = [
    choices.kind === "performance"
      ? `Achieved results (${achievedYear})`
      : choices.kind === "planned"
        ? `Planned results (${edition})`
        : "All results",
    choices.topic && label(topicOptions, choices.topic),
    choices.who && whoLabel(choices.who),
    choices.where &&
      (choices.where === globalLocation
        ? "Global coverage"
        : choices.where === unclassified
          ? "No location tags"
          : placeLabel(choices.where)),
    officeCodes.length > 0 && officeCodes.join(", "),
    ...structured.labels.map((entry) => entry.split(" · ")[0]),
    structured.text && `“${structured.text}”`,
  ].filter(Boolean);

  // ---- Sticky bar, outline, scroll spy and jumps ----------------------------
  const questionRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const outlineRef = useRef<HTMLUListElement>(null);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [scrolledPast, setScrolledPast] = useState(false);
  const active =
    groups.find((group) => group.key === activeKey)?.key ??
    groups[0]?.key ??
    null;

  const stickyOffset = useCallback(
    () => headerHeight() + (barRef.current?.offsetHeight ?? 0),
    [],
  );

  // Show the summary bar once the question has scrolled out of view.
  useEffect(() => {
    const element = questionRef.current;
    if (!element) return;
    let observer: IntersectionObserver | undefined;
    const setup = () => {
      observer?.disconnect();
      observer = new IntersectionObserver(
        ([entry]) =>
          setScrolledPast(
            !entry.isIntersecting && entry.boundingClientRect.top < 0,
          ),
        { rootMargin: `-${Math.round(headerHeight())}px 0px 0px 0px` },
      );
      observer.observe(element);
    };
    setup();
    window.addEventListener("resize", setup);
    return () => {
      window.removeEventListener("resize", setup);
      observer?.disconnect();
    };
  }, []);

  useEffect(() => {
    const root = listRef.current;
    if (!root) return;
    let observer: IntersectionObserver | undefined;
    const visible = new Set<string>();
    const setup = () => {
      observer?.disconnect();
      visible.clear();
      const top = Math.round(stickyOffset()) + 1;
      const bottom = Math.max(window.innerHeight - top - 2, 0);
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            const key = (entry.target as HTMLElement).dataset.n4Group!;
            if (entry.isIntersecting) visible.add(key);
            else visible.delete(key);
          }
          const first = groups.find((group) => visible.has(group.key));
          if (first) setActiveKey(first.key);
        },
        { rootMargin: `-${top}px 0px -${bottom}px 0px` },
      );
      for (const element of root.querySelectorAll("[data-n4-group]"))
        observer.observe(element);
    };
    setup();
    window.addEventListener("resize", setup);
    return () => {
      window.removeEventListener("resize", setup);
      observer?.disconnect();
    };
  }, [groups, stickyOffset]);

  // Keep the highlighted outline entry visible inside the outline.
  useEffect(() => {
    const list = outlineRef.current;
    const item = list?.querySelector<HTMLElement>("[aria-current]");
    if (!list || !item) return;
    const top = item.offsetTop;
    if (
      top < list.scrollTop ||
      top + item.offsetHeight > list.scrollTop + list.clientHeight
    )
      list.scrollTo({ top: Math.max(top - list.clientHeight / 3, 0) });
  }, [active]);

  const smoothScroll = () =>
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const jump = useCallback(
    (key: string) => {
      const group = groups.find((entry) => entry.key === key);
      const element = group && document.getElementById(group.domId);
      if (!element) return;
      const target = () =>
        element.getBoundingClientRect().top + window.scrollY - stickyOffset();
      const finish = () => {
        const top = target();
        if (Math.abs(top - window.scrollY) > 2) window.scrollTo({ top });
        element
          .querySelector<HTMLElement>("h3")
          ?.focus({ preventScroll: true });
      };
      setActiveKey(key);
      if (!smoothScroll() || Math.abs(target() - window.scrollY) < 2) {
        window.scrollTo({ top: target() });
        requestAnimationFrame(finish);
        return;
      }
      window.scrollTo({ top: target(), behavior: "smooth" });
      const done = () => {
        window.clearTimeout(timeout);
        finish();
      };
      // Correct the position once, after the smooth scroll ends, in case
      // groups on the way rendered with a slightly different height.
      const timeout = window.setTimeout(() => {
        window.removeEventListener("scrollend", done);
      }, 2000);
      window.addEventListener("scrollend", done, { once: true });
    },
    [groups, stickyOffset],
  );

  const editQuestion = () => {
    const element = questionRef.current;
    if (!element) return;
    window.scrollTo({
      top: Math.max(
        element.getBoundingClientRect().top +
          window.scrollY -
          headerHeight() -
          24,
        0,
      ),
      behavior: smoothScroll() ? "smooth" : "auto",
    });
    element
      .querySelector<HTMLElement>("button")
      ?.focus({ preventScroll: true });
  };

  const changeGroupBy = (value: string) => {
    autoLens.current = {};
    setGroupBy(value as GroupBy);
    setActiveKey(null);
    const list = listRef.current;
    if (!list) return;
    const top = list.getBoundingClientRect().top - stickyOffset() - 16;
    if (top < 0) window.scrollTo({ top: window.scrollY + top });
  };

  const total = filtered.length;
  const resultsText = `${total.toLocaleString("en")} ${total === 1 ? "result" : "results"}`;

  const groupByControl = (
    <SegmentedControl
      label="Group by"
      options={groupByOptions}
      value={groupBy}
      onValueChange={changeGroupBy}
    />
  );
  const linkButton =
    "rounded-sm text-un-blue-text underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

  return (
    <div
      className="pb-24"
      style={
        {
          "--n4-sticky-top": `calc(var(--site-header-height, 0px) + ${barHeight}px)`,
        } as CSSProperties
      }
    >
      {/* The question */}
      <div ref={questionRef}>
        <p className={cn(typography.lead, "leading-loose")}>
          Show{" "}
          <InlineChoice
            name="Result kind"
            display={label(kindOptions, choices.kind)}
            options={kindOptions}
            selected={choices.kind}
            onSelect={(value) => set("kind")(value as Kind | null)}
          />{" "}
          about{" "}
          <InlineChoice
            name="Topic"
            display={label(topicOptions, choices.topic)}
            options={topicOptions}
            selected={choices.topic}
            onSelect={set("topic")}
            wide
          />{" "}
          for{" "}
          <InlineChoice
            name="Beneficiary"
            display={whoLabel(choices.who)}
            options={whoOptions}
            selected={choices.who}
            onSelect={set("who")}
            wide
          />{" "}
          <InlineChoice
            name="Place"
            display={whereDisplay(choices.where)}
            options={whereOptions}
            selected={choices.where}
            onSelect={set("where")}
            searchable
          />{" "}
          by{" "}
          <InlineChoice
            name="Entity"
            display={officeDisplay}
            options={officeOptions}
            selected={choices.offices}
            onSelect={toggleOffice}
            searchable
            multiple
            wide
          />
        </p>
        {/* Search on its own line, so the wrapping sentence moves nothing. */}
        <div className="mt-3 flex flex-col gap-x-6 gap-y-2 sm:flex-row sm:items-end sm:justify-between">
          <div className="w-full max-w-md">
            <SearchInput
              variant="border-bottom"
              aria-label="Search results"
              placeholder="or search words, an acronym or a budget section"
              value={query}
              onChange={(event) => changeQuery(event.target.value)}
              showClear
              onClear={() => changeQuery("")}
            />
          </div>
          <p
            className={cn(
              typography.meta,
              "flex flex-wrap items-center gap-x-3 gap-y-1 sm:mb-2 sm:justify-end",
            )}
            aria-live="polite"
          >
            <span className="tabular-nums">{resultsText}</span>
            {structured.labels.length > 0 && (
              <span>Showing {structured.labels.join(", ")}</span>
            )}
            {anythingSet && (
              <button type="button" onClick={clearAll} className={linkButton}>
                Clear
              </button>
            )}
          </p>
        </div>
      </div>

      <div className="mt-4 lg:hidden">{groupByControl}</div>

      {/* Sticky bar: summary with "Edit" (desktop), "Jump to" (mobile) */}
      <div
        ref={barRef}
        className={cn(
          "sticky z-30 -mx-4 mt-2 flex items-center gap-4 border-b bg-background px-4 lg:mx-0 lg:-mb-8 lg:px-0",
          // On wide screens the empty bar lies over the list's top margin.
          !scrolledPast &&
            "lg:pointer-events-none lg:border-transparent lg:bg-transparent",
        )}
        style={{ top: "var(--site-header-height, 0px)", height: barHeight }}
      >
        <div
          className={cn(
            typography.meta,
            "hidden min-w-0 flex-1 items-center gap-3 lg:flex",
            !scrolledPast && "invisible",
          )}
          aria-hidden={!scrolledPast}
        >
          <span className="min-w-0 truncate text-foreground">
            {summary.join(" · ")}
          </span>
          <span className="shrink-0 tabular-nums">— {resultsText}</span>
          <button
            type="button"
            onClick={editQuestion}
            tabIndex={scrolledPast ? undefined : -1}
            className={cn(linkButton, "shrink-0")}
          >
            Edit
          </button>
        </div>
        <label className="relative flex min-w-0 flex-1 items-center lg:hidden">
          <span className="sr-only">Jump to a group</span>
          <select
            value=""
            onChange={(event) => jump(event.target.value)}
            className={cn(
              typography.body,
              "h-9 w-full min-w-0 appearance-none truncate rounded-sm bg-transparent pe-7 text-foreground focus-visible:outline-2 focus-visible:outline-ring",
            )}
          >
            <option value="" disabled hidden>
              Jump to…
            </option>
            {groups.map((group) => (
              <option key={group.domId} value={group.key}>
                {group.outlineLabel} ({group.count})
              </option>
            ))}
          </select>
          <ChevronDown
            aria-hidden
            className="pointer-events-none absolute end-1 size-4 text-muted-foreground"
          />
        </label>
        {scrolledPast && (
          <button
            type="button"
            onClick={editQuestion}
            className={cn(linkButton, typography.meta, "shrink-0 lg:hidden")}
          >
            Edit question
          </button>
        )}
      </div>

      <div className="mt-4 lg:grid lg:grid-cols-[20rem_minmax(0,1fr)] lg:gap-8">
        {/* Desktop outline */}
        <aside className="hidden lg:block">
          <div
            className="sticky space-y-4"
            style={{
              top: `calc(var(--site-header-height, 0px) + ${barHeight}px + 1rem)`,
            }}
          >
            {groupByControl}
            <nav aria-label="Outline">
              <ul
                ref={outlineRef}
                className="relative -mx-1 overflow-y-auto overscroll-contain"
                style={{
                  maxHeight: `calc(100dvh - var(--site-header-height, 0px) - ${barHeight}px - 8rem)`,
                }}
              >
                {groups.map((group) => (
                  <OutlineItem
                    key={group.domId}
                    group={group}
                    active={group.key === active}
                    onJump={jump}
                  />
                ))}
              </ul>
              {groupBy === "beneficiary" && groups.length > 0 && (
                <p className={cn(typography.caption, "mt-3")}>
                  Results for several groups appear under each of them.
                </p>
              )}
              {groupBy === "place" && groups.length > 0 && (
                <p className={cn(typography.caption, "mt-3")}>
                  Results in several regions appear under each of them.
                </p>
              )}
            </nav>
          </div>
        </aside>

        <div ref={listRef} className="min-w-0">
          <UnitFundingContext value={funding}>
            <GroupMoneyContext value={groupMoney}>
              <PlaceNamesContext value={placeNames}>
                <ResultsIndexList groups={groups} edition={edition} />
              </PlaceNamesContext>
            </GroupMoneyContext>
          </UnitFundingContext>
          {groups.length === 0 && (
            <p className={cn(typography.meta, "py-12")}>
              No results match.{" "}
              <button
                type="button"
                onClick={clearAll}
                className={cn(linkButton, "underline")}
              >
                Clear the question
              </button>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

const noMoney = new Map<string, UnitFunding["money"]>();

function OutlineItem({
  group,
  active,
  onJump,
}: {
  group: IndexGroup;
  active: boolean;
  onJump: (key: string) => void;
}) {
  return (
    <li>
      <button
        type="button"
        aria-current={active ? "location" : undefined}
        title={
          group.title ??
          (group.secondary
            ? `${group.label} · ${group.secondary}`
            : group.label)
        }
        onClick={() => onJump(group.key)}
        className="flex w-full items-baseline gap-2 rounded-sm px-1 py-1.5 text-start focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      >
        <span
          className={cn(
            typography.body,
            "min-w-0 flex-1 truncate leading-snug hover:underline hover:underline-offset-4",
            active ? "font-medium text-un-blue-text" : "text-foreground",
          )}
        >
          {group.outlineLabel}
          {group.outlineSecondary && (
            <span className="font-normal text-muted-foreground">
              {" "}
              {group.outlineSecondary}
            </span>
          )}
        </span>
        <span className={cn(typography.caption, "shrink-0 tabular-nums")}>
          {group.count.toLocaleString("en")}
        </span>
      </button>
    </li>
  );
}
