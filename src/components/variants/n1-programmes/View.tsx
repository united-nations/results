"use client";

import {
  memo,
  useCallback,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { ChevronDown } from "lucide-react";
import { Button } from "@un-eosg/ui/components/button";
import { SearchInput } from "@un-eosg/ui/components/search-input";
import { SegmentedControl } from "@un-eosg/ui/components/segmented-control";
import { typography } from "@un-eosg/ui/typography";
import { normalizeSearchText, searchTerms } from "@/lib/search-text";
import { formatBudgetHeading } from "@/lib/budget-text";
import type { VariantProps } from "../types";
import { buildProgrammeUnits, resultKindLabel } from "../shared/units";
import {
  groupUnits,
  unitCaption,
  unitSearchText,
  visibleUnits,
  type Lens,
  type VisibleUnit,
} from "./programme-index";
import { UnitPanel } from "./UnitPanel";
import styles from "./View.module.css";

/** Rows per group before "Show all", so the first screen shows several groups. */
const previewRows = 4;

const lensOptions = [
  { value: "topic", label: "Topic" },
  { value: "budget", label: "Budget" },
  { value: "entity", label: "Entity" },
] as const;

export default function View(props: VariantProps) {
  const { results, context, edition, budget, mandates } = props;
  const [lens, setLens] = useState<Lens>("topic");
  const [query, setQuery] = useState("");
  const [achievedOnly, setAchievedOnly] = useState(false);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const deferredQuery = useDeferredValue(query);
  const terms = useMemo(() => searchTerms(deferredQuery), [deferredQuery]);
  const searching = terms.length > 0;

  const units = useMemo(
    () => buildProgrammeUnits(results, context),
    [results, context],
  );
  const unitText = useMemo(
    () => new Map(units.map((unit) => [unit.key, unitSearchText(unit)])),
    [units],
  );
  const titleText = useMemo(
    () =>
      new Map(
        results.map((result) => [result.id, normalizeSearchText(result.title)]),
      ),
    [results],
  );
  const groups = useMemo(
    () => groupUnits(units, lens, context),
    [units, lens, context],
  );
  const visible = useMemo(
    () =>
      new Map(
        visibleUnits(units, terms, achievedOnly, unitText, titleText).map(
          (entry) => [entry.unit.key, entry],
        ),
      ),
    [units, terms, achievedOnly, unitText, titleText],
  );
  const shownGroups = useMemo(
    () =>
      groups.flatMap((group) => {
        const entries = group.units.flatMap((unit) => {
          const entry = visible.get(unit.key);
          return entry ? [entry] : [];
        });
        return entries.length ? [{ ...group, entries }] : [];
      }),
    [groups, visible],
  );
  const indexEntries = useMemo(() => {
    const seen = new Set<string>();
    return shownGroups.flatMap((group) => {
      if (seen.has(group.index.key)) return [];
      seen.add(group.index.key);
      return [{ ...group.index, groupKey: group.key }];
    });
  }, [shownGroups]);

  // Keep the clicked row where it was on screen when rows above it close.
  const list = useRef<HTMLDivElement>(null);
  const anchor = useRef<{ key: string; top: number } | null>(null);
  const rowElement = (key: string) =>
    list.current?.querySelector<HTMLElement>(
      `[data-unit-key="${CSS.escape(key)}"]`,
    );
  const toggle = useCallback((key: string) => {
    const element = rowElement(key);
    anchor.current = element
      ? { key, top: element.getBoundingClientRect().top }
      : null;
    setOpenKey((current) => (current === key ? null : key));
  }, []);
  useLayoutEffect(() => {
    const pending = anchor.current;
    anchor.current = null;
    if (!pending) return;
    const element = rowElement(pending.key);
    if (!element) return;
    const shift = element.getBoundingClientRect().top - pending.top;
    if (Math.abs(shift) > 1)
      window.scrollBy({ top: shift, behavior: "instant" });
  }, [openKey]);

  // The jump index follows the scroll position.
  const [activeIndex, setActiveIndex] = useState<string | null>(null);
  const indexScroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const root = list.current;
      if (!root) return;
      const offset =
        root
          .querySelector<HTMLElement>("[data-jump-index]")
          ?.getBoundingClientRect().bottom ?? 0;
      let current: string | null = null;
      for (const section of root.querySelectorAll<HTMLElement>(
        "[data-index-key]",
      )) {
        if (section.getBoundingClientRect().top - 2 > offset) break;
        current = section.dataset.indexKey ?? null;
      }
      setActiveIndex(current);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [shownGroups]);
  useEffect(() => {
    const scroller = indexScroller.current;
    if (!scroller || activeIndex === null) return;
    const link = scroller.querySelector<HTMLElement>(
      `[data-index-entry="${CSS.escape(activeIndex)}"]`,
    );
    if (!link) return;
    const left = link.offsetLeft - scroller.offsetLeft;
    if (
      left < scroller.scrollLeft ||
      left + link.offsetWidth > scroller.scrollLeft + scroller.clientWidth
    )
      scroller.scrollTo({ left: Math.max(0, left - 16), behavior: "smooth" });
  }, [activeIndex]);

  const jump = (groupKey: string) => {
    const section = list.current?.querySelector<HTMLElement>(
      `[data-group-key="${CSS.escape(groupKey)}"]`,
    );
    section?.scrollIntoView({ block: "start" });
    section?.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
  };

  const changeLens = (value: string) => {
    setLens(value as Lens);
    setOpenKey(null);
    setExpanded(new Set());
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="min-w-64 flex-1">
          <SearchInput
            variant="border-bottom"
            aria-label="Search programmes and results"
            placeholder="Search programmes and results"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            showClear
            onClear={() => setQuery("")}
          />
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <SegmentedControl
            label="Group programmes by"
            options={lensOptions}
            value={lens}
            onValueChange={changeLens}
          />
          <SegmentedControl
            label="Results to show"
            options={[
              { value: "all", label: "All results" },
              { value: "achieved", label: `Achieved in ${edition - 2}` },
            ]}
            value={achievedOnly ? "achieved" : "all"}
            onValueChange={(value) => setAchievedOnly(value === "achieved")}
          />
        </div>
      </div>
      <p
        className={`${typography.caption} mt-1 min-h-4 px-2`}
        aria-live="polite"
      >
        {searching &&
          (visible.size
            ? `${visible.size} ${visible.size === 1 ? "programme" : "programmes"} match “${deferredQuery.trim()}”`
            : "")}
      </p>

      <div ref={list} className={styles.list}>
        {indexEntries.length > 1 && (
          <nav
            aria-label="Jump to group"
            data-jump-index
            className={styles.index}
          >
            <div ref={indexScroller} className={styles.indexScroller}>
              {indexEntries.map((entry) => (
                <button
                  key={entry.key}
                  type="button"
                  data-index-entry={entry.key}
                  title={entry.title}
                  onClick={() => jump(entry.groupKey)}
                  aria-current={activeIndex === entry.key ? "true" : undefined}
                  className={`${typography.caption} max-w-56 shrink-0 truncate rounded-sm py-1 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring ${
                    activeIndex === entry.key
                      ? "font-medium text-foreground"
                      : "text-muted-foreground"
                  }`}
                >
                  {entry.label}
                </button>
              ))}
            </div>
          </nav>
        )}

        {shownGroups.length === 0 && (
          <div className="py-8">
            <p className={typography.body}>
              No programmes match “{deferredQuery.trim()}”
              {achievedOnly ? ` among results achieved in ${edition - 2}` : ""}.
            </p>
            <Button
              variant="link"
              className="mt-2 px-0"
              onClick={() => {
                setQuery("");
                setAchievedOnly(false);
              }}
            >
              Show all programmes
            </Button>
          </div>
        )}

        {shownGroups.map((group) => {
          const all = searching || expanded.has(group.key);
          const open = group.entries.findIndex(
            (entry) => entry.unit.key === openKey,
          );
          const limit = all
            ? group.entries.length
            : Math.max(previewRows, open + 1);
          const headingId = `n1-group-${group.key}`;
          return (
            <section
              key={`${lens}:${group.key}`}
              aria-labelledby={headingId}
              data-group-key={group.key}
              data-index-key={group.index.key}
              className={`${styles.group} mt-4 first-of-type:mt-0`}
            >
              <div className={`${styles.groupHeading} px-2 pt-4 pb-2`}>
                <h2
                  id={headingId}
                  tabIndex={-1}
                  className="truncate focus:outline-none"
                  title={
                    group.caption
                      ? `${group.heading} · ${group.caption}`
                      : group.heading
                  }
                >
                  <span className={typography.subTitle}>
                    {formatBudgetHeading(group.heading)}
                  </span>
                  {group.caption && (
                    <span
                      className={`${typography.caption} block truncate font-normal md:ms-3 md:inline`}
                    >
                      {group.caption}
                    </span>
                  )}
                </h2>
              </div>
              <ul>
                {group.entries.slice(0, limit).map((entry) => (
                  <UnitRow
                    key={entry.unit.key}
                    entry={entry}
                    lens={lens}
                    edition={edition}
                    open={entry.unit.key === openKey}
                    searching={searching}
                    onToggle={toggle}
                    budget={budget}
                    mandates={mandates}
                  />
                ))}
              </ul>
              {!searching && group.entries.length > previewRows && (
                <Button
                  variant="link"
                  className="mt-1 px-2 text-un-blue-text"
                  onClick={(event) => {
                    if (all) {
                      const section = event.currentTarget.closest("section");
                      // Collapsing a long group: return to its heading.
                      if (section && section.getBoundingClientRect().top < 0)
                        section.scrollIntoView({ block: "start" });
                    }
                    setExpanded((current) => {
                      const next = new Set(current);
                      if (all) next.delete(group.key);
                      else next.add(group.key);
                      return next;
                    });
                  }}
                >
                  {all
                    ? "Show fewer"
                    : `Show all ${group.entries.length} programmes`}
                </Button>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}

const UnitRow = memo(function UnitRow({
  entry,
  lens,
  edition,
  open,
  searching,
  onToggle,
  budget,
  mandates,
}: {
  entry: VisibleUnit;
  lens: Lens;
  edition: number;
  open: boolean;
  searching: boolean;
  onToggle: (key: string) => void;
  budget: VariantProps["budget"];
  mandates: VariantProps["mandates"];
}) {
  const { unit, results, headline, matching } = entry;
  const panelId = `n1-unit-${unit.key}`;
  const caption = unitCaption(unit, lens);
  const name = formatBudgetHeading(unit.name);
  const title = formatBudgetHeading(headline.title);
  const others = results.length - 1;
  const kind = resultKindLabel(headline, edition);
  const more =
    searching && matching > 1
      ? { count: matching - 1, word: "matching" }
      : others > 0
        ? { count: others, word: "more" }
        : null;
  return (
    <li className={styles.row} data-unit-key={unit.key}>
      <button
        type="button"
        className={styles.rowButton}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => onToggle(unit.key)}
      >
        <span className={styles.name}>
          <span
            className={`${typography.body} block truncate font-medium text-foreground`}
            title={name}
          >
            {name}
          </span>
          <span
            className={`${typography.caption} block truncate`}
            title={caption}
          >
            <span className="md:hidden">
              {kind}
              {caption ? " · " : ""}
            </span>
            {caption}
          </span>
        </span>
        <span
          className={`${styles.headline} flex min-w-0 items-baseline gap-2`}
        >
          <span
            className={`${typography.caption} hidden w-25 shrink-0 md:inline`}
          >
            {kind}
          </span>
          <span
            className={`${typography.body} min-w-0 truncate text-foreground`}
            title={title}
          >
            {title}
          </span>
        </span>
        <span className={`${styles.more} flex items-center justify-end gap-2`}>
          {more && (
            <span
              className={`${typography.caption} whitespace-nowrap`}
              aria-label={`${more.count} ${more.word}`}
            >
              +{more.count}
              <span className="hidden md:inline"> {more.word}</span>
            </span>
          )}
          <ChevronDown
            aria-hidden="true"
            className={`${styles.chevron} size-4 shrink-0 text-muted-foreground`}
          />
        </span>
      </button>
      {open && (
        <div
          id={panelId}
          role="region"
          aria-label={name}
          className={styles.panel}
        >
          <UnitPanel
            entry={entry}
            edition={edition}
            budget={budget}
            mandates={mandates}
            searching={searching}
          />
        </div>
      )}
    </li>
  );
});
