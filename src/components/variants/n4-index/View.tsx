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
  resultFacetValues,
  unclassified,
  type ExplorerFilters,
  type ExplorerResult,
  type FilterDimension,
} from "@/lib/result-explorer";
import { programmeUnitKey } from "@/lib/secretariat-context";
import { openBudgetLink, resultGroupBudget } from "@/lib/secretariat-budget";
import {
  resultGroupMandates,
  sectionMandatesHref,
} from "@/lib/secretariat-mandates";
import type { VariantProps } from "../types";
import { buildGroups, type GroupBy, type IndexGroup } from "./grouping";
import { InlineChoice, type ChoiceOption } from "./QuestionSentence";
import { ResultsIndexList, UnitFundingContext } from "./ResultsIndexList";
import type { UnitFunding } from "./CompactFunding";

type Kind = "performance" | "planned";
type Choices = {
  kind: Kind | null;
  topic: string | null;
  who: string | null;
  where: string | null;
};
const noChoices: Choices = { kind: null, topic: null, who: null, where: null };
const memberStates = "__member-states";

const groupByOptions = [
  { value: "topic", label: "Topic" },
  { value: "beneficiary", label: "Beneficiary" },
  { value: "budget", label: "Budget" },
  { value: "entity", label: "Entity" },
] as const;

function headerHeight() {
  const value = getComputedStyle(document.documentElement).getPropertyValue(
    "--site-header-height",
  );
  return Number.parseFloat(value) || 0;
}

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
  const deferredQuery = useDeferredValue(query);
  const deferredChoices = useDeferredValue(choices);

  const memberStateValues = useMemo(
    () =>
      filterOptions.beneficiary
        .map((option) => option.value)
        .filter((value) => value.startsWith("Member States")),
    [filterOptions],
  );

  const filters = useMemo((): ExplorerFilters => {
    const { topic, who, where } = deferredChoices;
    return {
      ...emptyExplorerFilters,
      priority: topic ? [topic] : [],
      beneficiary: who === memberStates ? memberStateValues : who ? [who] : [],
      location: where ? [where] : [],
    };
  }, [deferredChoices, memberStateValues]);

  const kindMatches = useCallback(
    (result: ExplorerResult) =>
      !deferredChoices.kind || result.kind === deferredChoices.kind,
    [deferredChoices.kind],
  );

  const filtered = useMemo(
    () =>
      filterExplorerResults(results, filters, deferredQuery).filter(
        kindMatches,
      ),
    [results, filters, deferredQuery, kindMatches],
  );

  // Counts of each choice with the other choices applied.
  const counts = useMemo(() => {
    const without = (dimension: FilterDimension) =>
      filterExplorerResults(results, filters, deferredQuery, dimension).filter(
        kindMatches,
      );
    const tally = (dimension: FilterDimension) => {
      const rows = without(dimension);
      const map = new Map<string, number>();
      for (const result of rows)
        for (const value of new Set(resultFacetValues(result, dimension)))
          map.set(value, (map.get(value) ?? 0) + 1);
      return { total: rows.length, map, rows };
    };
    const kindRows = filterExplorerResults(results, filters, deferredQuery);
    const beneficiary = tally("beneficiary");
    return {
      kind: {
        total: kindRows.length,
        performance: kindRows.filter((row) => row.kind === "performance")
          .length,
        planned: kindRows.filter((row) => row.kind === "planned").length,
      },
      priority: tally("priority"),
      beneficiary: {
        ...beneficiary,
        memberStates: beneficiary.rows.filter((row) =>
          row.beneficiaries.some((value) => memberStateValues.includes(value)),
        ).length,
      },
      location: tally("location"),
    };
  }, [results, filters, deferredQuery, kindMatches, memberStateValues]);

  const groups = useMemo(
    () => buildGroups(filtered, groupBy, context, filterOptions),
    [filtered, groupBy, context, filterOptions],
  );

  const funding = useMemo(() => {
    const map = new Map<string, UnitFunding>();
    for (const [key, unitResults] of Map.groupBy(results, programmeUnitKey)) {
      const money = resultGroupBudget(budget, unitResults);
      const link = openBudgetLink(budget, money.nodeIds);
      const section = unitResults[0].budgetSection?.number;
      map.set(key, {
        money: {
          amount: money.amount,
          partial: money.partial,
          values: money.values,
          chf: money.chf,
          href: link.href,
          destination: link.label,
        },
        mandates: {
          ...resultGroupMandates(mandates, unitResults),
          href: section ? sectionMandatesHref(mandates, section) : undefined,
        },
      });
    }
    return map;
  }, [results, budget, mandates]);

  // ---- Choice lists -------------------------------------------------------
  const set = (key: keyof Choices) => (value: string | null) =>
    setChoices((current) => ({ ...current, [key]: value }));

  const achievedYear = edition - 2;
  const kindOptions: ChoiceOption[] = [
    { value: null, label: "all results", count: counts.kind.total },
    {
      value: "performance",
      label: `achieved results (${achievedYear})`,
      count: counts.kind.performance,
    },
    {
      value: "planned",
      label: `planned results (${edition})`,
      count: counts.kind.planned,
    },
  ];
  const topicOptions: ChoiceOption[] = [
    { value: null, label: "any topic", count: counts.priority.total },
    ...context.priorities.map((priority) => ({
      value: priority.name,
      label: priority.shortName,
      secondary:
        priority.shortName !== priority.name ? priority.name : undefined,
      count: counts.priority.map.get(priority.name) ?? 0,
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
        label: option.label,
        count: counts.priority.map.get(option.value) ?? 0,
      })),
  ];
  const whoOptions: ChoiceOption[] = [
    { value: null, label: "anyone", count: counts.beneficiary.total },
  ];
  let memberStatesAdded = false;
  for (const option of filterOptions.beneficiary) {
    const count = counts.beneficiary.map.get(option.value) ?? 0;
    if (memberStateValues.includes(option.value)) {
      if (!memberStatesAdded) {
        whoOptions.push({
          value: memberStates,
          label: "Member States",
          count: counts.beneficiary.memberStates,
        });
        memberStatesAdded = true;
      }
      whoOptions.push({
        value: option.value,
        label: option.label.replace(/^Member States /, ""),
        indent: true,
        count,
      });
    } else
      whoOptions.push({
        value: option.value,
        label: option.value === unclassified ? "Not tagged" : option.label,
        count,
      });
  }
  const whereOptions: ChoiceOption[] = [
    { value: null, label: "anywhere", count: counts.location.total },
    ...filterOptions.location
      .filter((option) => option.value === globalLocation)
      .map((option) => ({
        value: option.value,
        label: option.label,
        count: counts.location.map.get(option.value) ?? 0,
      })),
    ...filterOptions.location
      .filter(
        (option) =>
          option.value !== globalLocation && option.value !== unclassified,
      )
      .map((option, index) => ({
        value: option.value,
        label: option.label,
        section: index === 0 ? "Countries and territories" : undefined,
        count: counts.location.map.get(option.value) ?? 0,
      })),
    ...filterOptions.location
      .filter((option) => option.value === unclassified)
      .map((option) => ({
        value: option.value,
        label: option.label,
        section: " ",
        count: counts.location.map.get(option.value) ?? 0,
      })),
  ];
  const display = (options: ChoiceOption[], value: string | null) => {
    const option = options.find((entry) => entry.value === value);
    if (!option) return options[0].label;
    if (value === memberStates) return "Member States";
    if (memberStateValues.includes(value ?? "")) return value!;
    if (value === globalLocation) return "global coverage";
    if (value === unclassified)
      return options === whereOptions
        ? "no tagged location"
        : "no tagged group";
    return option.label;
  };

  const anythingSet =
    Object.values(choices).some(Boolean) || query.trim().length > 0;

  // ---- Outline, scroll spy and jumps --------------------------------------
  const listRef = useRef<HTMLDivElement>(null);
  const jumpRef = useRef<HTMLDivElement>(null);
  const outlineRef = useRef<HTMLUListElement>(null);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const active =
    groups.find((group) => group.key === activeKey)?.key ??
    groups[0]?.key ??
    null;

  const stickyOffset = useCallback(
    () =>
      headerHeight() +
      (jumpRef.current?.offsetParent ? jumpRef.current.offsetHeight : 0),
    [],
  );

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
      const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)")
        .matches;
      if (!smooth || Math.abs(target() - window.scrollY) < 2) {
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

  const changeGroupBy = (value: string) => {
    setGroupBy(value as GroupBy);
    setActiveKey(null);
    const list = listRef.current;
    if (!list) return;
    const top = list.getBoundingClientRect().top - stickyOffset() - 16;
    if (top < 0) window.scrollTo({ top: window.scrollY + top });
  };

  const maxCount = Math.max(...groups.map((group) => group.count), 1);
  const total = filtered.length;

  const groupByControl = (
    <SegmentedControl
      label="Group by"
      options={groupByOptions}
      value={groupBy}
      onValueChange={changeGroupBy}
    />
  );

  return (
    <div
      className="pb-24 [--n4-jump-height:44px] lg:[--n4-jump-height:0px]"
      style={
        {
          "--n4-sticky-top":
            "calc(var(--site-header-height, 0px) + var(--n4-jump-height))",
        } as CSSProperties
      }
    >
      {/* The question */}
      <div className="flex flex-col gap-x-10 gap-y-4 lg:flex-row lg:items-end">
        <p className={cn(typography.lead, "min-w-0 flex-1 leading-loose")}>
          Show{" "}
          <InlineChoice
            name="Results"
            display={display(kindOptions, choices.kind)}
            options={kindOptions}
            selected={choices.kind}
            onSelect={(value) => set("kind")(value as Kind | null)}
          />{" "}
          about{" "}
          <InlineChoice
            name="Topic"
            display={display(topicOptions, choices.topic)}
            options={topicOptions}
            selected={choices.topic}
            onSelect={set("topic")}
            wide
          />{" "}
          for{" "}
          <InlineChoice
            name="Beneficiaries"
            display={display(whoOptions, choices.who)}
            options={whoOptions}
            selected={choices.who}
            onSelect={set("who")}
            wide
          />{" "}
          in{" "}
          <InlineChoice
            name="Location"
            display={display(whereOptions, choices.where)}
            options={whereOptions}
            selected={choices.where}
            onSelect={set("where")}
            searchable
          />
        </p>
        <div className="w-full lg:mb-1.5 lg:w-64">
          <SearchInput
            variant="border-bottom"
            aria-label="Search results"
            placeholder="or search words"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            showClear
            onClear={() => setQuery("")}
          />
        </div>
      </div>
      <p
        className={cn(typography.meta, "mt-2 flex items-center gap-3")}
        aria-live="polite"
      >
        <span className="tabular-nums">
          {total.toLocaleString("en")} {total === 1 ? "result" : "results"}
        </span>
        {anythingSet && (
          <button
            type="button"
            onClick={() => {
              setChoices(noChoices);
              setQuery("");
            }}
            className="rounded-sm text-un-blue-text underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Clear
          </button>
        )}
      </p>

      <div className="mt-8 lg:grid lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-10">
        {/* Desktop outline */}
        <aside className="hidden lg:block">
          <div
            className="sticky space-y-4"
            style={{ top: "calc(var(--site-header-height, 0px) + 1rem)" }}
          >
            {groupByControl}
            <nav aria-label="Outline">
              <ul
                ref={outlineRef}
                className="relative -mx-2 overflow-y-auto overscroll-contain"
                style={{
                  maxHeight:
                    "calc(100dvh - var(--site-header-height, 0px) - 8rem)",
                }}
              >
                {groups.map((group) => (
                  <OutlineItem
                    key={group.domId}
                    group={group}
                    max={maxCount}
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
            </nav>
          </div>
        </aside>

        <div className="min-w-0">
          {/* Mobile: grouping and a sticky "Jump to" select */}
          <div className="mb-3 lg:hidden">{groupByControl}</div>
          <div
            ref={jumpRef}
            className="sticky z-30 -mx-4 flex h-11 items-center border-b bg-background px-4 lg:hidden"
            style={{ top: "var(--site-header-height, 0px)" }}
          >
            <label className="relative flex min-w-0 flex-1 items-center">
              <span className="sr-only">Jump to</span>
              <select
                value={active ?? ""}
                onChange={(event) => jump(event.target.value)}
                className={cn(
                  typography.body,
                  "h-9 w-full min-w-0 appearance-none truncate rounded-sm bg-transparent pe-7 font-medium text-foreground focus-visible:outline-2 focus-visible:outline-ring",
                )}
              >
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
          </div>

          <div ref={listRef}>
            <UnitFundingContext value={funding}>
              <ResultsIndexList
                groups={groups}
                edition={edition}
                showEntity={groupBy !== "entity"}
              />
            </UnitFundingContext>
            {groups.length === 0 && (
              <p className={cn(typography.meta, "py-12")}>
                No results match.{" "}
                <button
                  type="button"
                  onClick={() => {
                    setChoices(noChoices);
                    setQuery("");
                  }}
                  className="text-un-blue-text underline underline-offset-4"
                >
                  Clear the question
                </button>
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function OutlineItem({
  group,
  max,
  active,
  onJump,
}: {
  group: IndexGroup;
  max: number;
  active: boolean;
  onJump: (key: string) => void;
}) {
  return (
    <li>
      <button
        type="button"
        aria-current={active ? "location" : undefined}
        title={
          group.secondary ? `${group.label} · ${group.secondary}` : group.label
        }
        onClick={() => onJump(group.key)}
        className={cn(
          "block w-full rounded-sm px-2 py-1.5 text-start hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
          active && "bg-muted",
        )}
      >
        <span className="flex items-baseline gap-2">
          <span
            className={cn(
              typography.body,
              "min-w-0 flex-1 truncate leading-snug",
              active ? "font-medium text-foreground" : "text-muted-foreground",
            )}
          >
            {group.outlineLabel}
          </span>
          <span className={cn(typography.caption, "shrink-0 tabular-nums")}>
            {group.count.toLocaleString("en")}
          </span>
        </span>
        <span
          aria-hidden
          className={cn(
            "mt-1 block h-0.5 rounded-full",
            active ? "bg-un-blue" : "bg-muted-foreground/30",
          )}
          style={{ width: `${Math.max((group.count / max) * 100, 2)}%` }}
        />
      </button>
    </li>
  );
}
