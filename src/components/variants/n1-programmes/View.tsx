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
import { SecretariatBudgetAmount } from "@/components/SecretariatBudgetAmount";
import { formatBudgetHeading } from "@/lib/budget-text";
import type { ExplorerResult } from "@/lib/result-explorer";
import {
  openBudgetLink,
  resultGroupBudget,
  type SecretariatBudget,
} from "@/lib/secretariat-budget";
import { normalizeSearchText } from "@/lib/search-text";
import type { VariantProps } from "../types";
import { buildProgrammeUnits, resultKindLabel } from "../shared/units";
import { Highlight } from "./Highlight";
import {
  groupUnits,
  matchResults,
  noBeneficiary,
  parseQuery,
  structureIndex,
  unitCaption,
  unitName,
  unitSearchText,
  visibleEntry,
  type KindFilter,
  type Lens,
  type VisibleUnit,
} from "./programme-index";
import { kindYear, MoneyYear, UnitPanel } from "./UnitPanel";
import styles from "./View.module.css";

/** Rows per group before "Show all", so the first screens show several groups. */
const previewRows = 6;

const lensOptions = [
  { value: "topic", label: "Topic" },
  { value: "beneficiary", label: "Beneficiary" },
  { value: "place", label: "Place" },
  { value: "budget", label: "Budget" },
  { value: "entity", label: "Entity" },
] as const;

export default function View(props: VariantProps) {
  const { results, context, edition, budget, mandates, filterOptions } = props;
  const [lens, setLens] = useState<Lens>("topic");
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<KindFilter>("all");
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const deferredQuery = useDeferredValue(query);

  const units = useMemo(
    () => buildProgrammeUnits(results, context),
    [results, context],
  );
  const structure = useMemo(
    () => structureIndex(results, context),
    [results, context],
  );
  const parsed = useMemo(
    () => parseQuery(deferredQuery, structure),
    [deferredQuery, structure],
  );
  const terms = useMemo(
    () => (parsed.kind === "text" ? parsed.terms : []),
    [parsed],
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
  const matches = useMemo(
    () => matchResults(results, terms, titleText),
    [results, terms, titleText],
  );
  const beneficiaryOrder = useMemo(
    () =>
      filterOptions.beneficiary.map((option) =>
        option.label === "Unclassified"
          ? noBeneficiary
          : formatBudgetHeading(option.label),
      ),
    [filterOptions],
  );
  const groups = useMemo(
    () => groupUnits(units, lens, context, beneficiaryOrder),
    [units, lens, context, beneficiaryOrder],
  );
  const shownGroups = useMemo(
    () =>
      groups.flatMap((group) => {
        const entries = group.members.flatMap((member) => {
          const entry = visibleEntry(
            group.key,
            member,
            parsed,
            kind,
            matches,
            unitText.get(member.unit.key)!,
          );
          return entry ? [entry] : [];
        });
        // While searching, the clearest matches come first.
        if (parsed.kind === "text")
          entries.sort((a, b) => b.score - a.score);
        return entries.length ? [{ ...group, entries }] : [];
      }),
    [groups, parsed, kind, matches, unitText],
  );
  const programmeCount = useMemo(
    () =>
      new Set(
        shownGroups.flatMap((group) =>
          group.entries.map((entry) => entry.unit.key),
        ),
      ).size,
    [shownGroups],
  );
  const indexEntries = useMemo(() => {
    const seen = new Set<string>();
    return shownGroups.flatMap((group) => {
      if (seen.has(group.index.key)) return [];
      seen.add(group.index.key);
      return [{ ...group.index, groupKey: group.key }];
    });
  }, [shownGroups]);
  const searching = parsed.kind !== "none";

  // The sticky headings sit under the sticky bar, whatever its height.
  const list = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = bar.current;
    const root = list.current;
    if (!element || !root) return;
    const update = () =>
      root.style.setProperty(
        "--n1-bar-height",
        `${element.getBoundingClientRect().height}px`,
      );
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // Keep the clicked row where it was on screen when rows above it close.
  const anchor = useRef<{ key: string; top: number } | null>(null);
  const rowElement = (key: string) =>
    list.current?.querySelector<HTMLElement>(
      `[data-row-key="${CSS.escape(key)}"]`,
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
  const jumpedAt = useRef(0);
  const indexScroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const root = list.current;
      // A jump sets the active entry itself; the last groups cannot reach
      // the top, so the scroll position would name an earlier one.
      if (!root || performance.now() - jumpedAt.current < 500) return;
      const offset = bar.current?.getBoundingClientRect().bottom ?? 0;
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
      left + link.offsetWidth > scroller.scrollLeft + scroller.clientWidth - 40
    )
      scroller.scrollTo({ left: Math.max(0, left - 16), behavior: "smooth" });
  }, [activeIndex]);

  const jump = (
    entry: { key: string; groupKey: string },
    timeStamp: number,
  ) => {
    const section = list.current?.querySelector<HTMLElement>(
      `[data-group-key="${CSS.escape(entry.groupKey)}"]`,
    );
    jumpedAt.current = timeStamp;
    setActiveIndex(entry.key);
    section?.scrollIntoView({ block: "start" });
    section?.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
  };

  const changeLens = (value: string) => {
    setLens(value as Lens);
    setOpenKey(null);
    setExpanded(new Set());
  };

  const status =
    parsed.kind === "structured"
      ? `Showing ${parsed.label}`
      : parsed.kind === "text" && programmeCount
        ? `${programmeCount} ${programmeCount === 1 ? "programme matches" : "programmes match"} “${deferredQuery.trim()}”`
        : "";

  return (
    <div ref={list} className={styles.list}>
      <div ref={bar} className={styles.bar}>
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:gap-6">
          <div className="min-w-0 md:flex-1">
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
          <div className={styles.controls}>
            <SegmentedControl
              label="Group programmes by"
              options={lensOptions}
              value={lens}
              onValueChange={changeLens}
            />
            <SegmentedControl
              label="Results to show"
              options={[
                { value: "all", label: "All" },
                { value: "performance", label: `Achieved (${edition - 2})` },
                { value: "planned", label: `Planned (${edition})` },
              ]}
              value={kind}
              onValueChange={(value) => setKind(value as KindFilter)}
            />
          </div>
        </div>
        <nav aria-label="Jump to group">
          <div ref={indexScroller} className={styles.indexScroller}>
            {indexEntries.map((entry) => (
              <button
                key={entry.key}
                type="button"
                data-index-entry={entry.key}
                title={entry.title}
                onClick={(event) => jump(entry, event.timeStamp)}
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
      </div>

      {(status || lens === "beneficiary") && (
        <p className={`${typography.caption} mt-2 px-2`} aria-live="polite">
          {[
            status,
            lens === "beneficiary" &&
              "A programme appears under each group its results serve.",
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      )}

      {shownGroups.length === 0 && (
        <div className="px-2 py-8">
          <p className={typography.body}>
            No programmes match “{deferredQuery.trim()}”
            {kind === "performance"
              ? ` among results achieved in ${edition - 2}`
              : kind === "planned"
                ? ` among results planned for ${edition}`
                : ""}
            .
          </p>
          <Button
            variant="link"
            className="mt-2 px-0 focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring"
            onClick={() => {
              setQuery("");
              setKind("all");
            }}
          >
            Show all programmes
          </Button>
        </div>
      )}

      {shownGroups.map((group) => {
        const all = searching || expanded.has(group.key);
        const open = group.entries.findIndex(
          (entry) => entry.rowKey === openKey,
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
            className={`${styles.group} mt-4`}
          >
            <div
              className={`${styles.groupHeading} flex items-center gap-4 px-2 pt-4 pb-2`}
            >
              <h2
                id={headingId}
                tabIndex={-1}
                className="min-w-0 flex-1 truncate focus:outline-none"
                title={
                  group.official ??
                  (group.caption
                    ? `${group.heading} · ${group.caption}`
                    : group.heading)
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
              {group.sectionResults && (
                <SectionMoney
                  budget={budget}
                  results={group.sectionResults}
                  edition={edition}
                />
              )}
            </div>
            <ul>
              {group.entries.slice(0, limit).map((entry) => (
                <UnitRow
                  key={entry.rowKey}
                  entry={entry}
                  edition={edition}
                  open={entry.rowKey === openKey}
                  hideName={Boolean(group.single)}
                  terms={terms}
                  onToggle={toggle}
                  budget={budget}
                  mandates={mandates}
                />
              ))}
            </ul>
            {!searching && group.entries.length > previewRows && (
              <Button
                variant="link"
                className="mt-1 px-2 text-un-blue-text focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring"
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
  );
}

function SectionMoney({
  budget,
  results,
  edition,
}: {
  budget: SecretariatBudget;
  results: ExplorerResult[];
  edition: number;
}) {
  const money = useMemo(
    () => resultGroupBudget(budget, results),
    [budget, results],
  );
  const link = openBudgetLink(budget, money.nodeIds);
  return (
    <span className="flex shrink-0 items-center gap-2">
      <SecretariatBudgetAmount
        fluid
        amount={money.amount}
        partial={money.partial}
        values={money.values}
        chf={money.chf}
        href={link.href}
        destination={link.label}
      />
      <MoneyYear edition={edition} />
    </span>
  );
}

const UnitRow = memo(function UnitRow({
  entry,
  edition,
  open,
  hideName,
  terms,
  onToggle,
  budget,
  mandates,
}: {
  entry: VisibleUnit;
  edition: number;
  open: boolean;
  hideName: boolean;
  terms: string[];
  onToggle: (key: string) => void;
  budget: VariantProps["budget"];
  mandates: VariantProps["mandates"];
}) {
  const { unit, results, headline, matching, reason, rowKey } = entry;
  const panelId = `n1-row-${rowKey}`;
  const caption = unitCaption(unit);
  const name = formatBudgetHeading(unitName(unit));
  const official = unit.subprogrammeId
    ? `${formatBudgetHeading(unit.name)} · ${unit.entity.name}`
    : unit.entity.name;
  const title = formatBudgetHeading(headline.title);
  const count =
    matching > 1
      ? `${matching - 1} more matching`
      : results.length > 1
        ? `${results.length - 1} more ${results.length === 2 ? "result" : "results"}`
        : "";
  return (
    <li className={styles.row} data-row-key={rowKey}>
      <button
        type="button"
        className={`${styles.rowButton} ${hideName ? styles.noName : ""}`}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label={hideName ? `${name}: ${title}` : undefined}
        onClick={() => onToggle(rowKey)}
      >
        {!hideName && (
          <span className={styles.name} title={official}>
            <span
              className={`${typography.body} line-clamp-2 font-medium text-foreground`}
            >
              <Highlight text={name} terms={terms} />
            </span>
            <span className={`${typography.caption} block truncate`}>
              <Highlight text={caption} terms={terms} />
              {reason && ` · matches: ${reason}`}
            </span>
          </span>
        )}
        <span className={`${styles.headline} flex min-w-0 items-baseline gap-3`}>
          {open ? (
            // The open list below holds the headline; do not show it twice.
            <span className={`${typography.meta} min-w-0 flex-1`}>
              {results.length} {results.length === 1 ? "result" : "results"}
              {matching > 0 && ` · ${matching} matching`}
            </span>
          ) : (
            <>
              <span
                className={`${typography.body} ${styles.clampTitle} min-w-0 flex-1 text-foreground`}
                title={title}
              >
                <Highlight text={title} terms={terms} />
                {hideName && reason && (
                  <span className={typography.caption}>
                    {" "}
                    · matches: {reason}
                  </span>
                )}
              </span>
              <span
                className={`${typography.caption} shrink-0 tabular-nums`}
                title={resultKindLabel(headline, edition)}
              >
                {kindYear(headline.kind, edition)}
              </span>
            </>
          )}
        </span>
        <span
          className={`${styles.more} flex items-center justify-end gap-2`}
        >
          <span className={`${typography.caption} whitespace-nowrap`}>
            {open ? "" : count}
          </span>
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
            terms={terms}
          />
        </div>
      )}
    </li>
  );
});
