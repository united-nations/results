"use client";

import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowRight, ChevronUp, ListFilter, Undo2 } from "lucide-react";
import { Tooltip } from "@un-eosg/ui/components/tooltip";
import type { ExplorerResult } from "@/lib/result-explorer";
import type { SecretariatContext } from "@/lib/secretariat-context";
import { ResultCard } from "../shared/card";
import {
  ActionPill,
  PillToggle,
  areaShortName,
  areaStyle,
  countLabel,
  formatValue,
} from "../shared/look";
import type { SentenceFilterState } from "../shared/sentence";
import { ProgrammeFunding } from "./Money";
import {
  achievedFirst,
  type LinkedMoney,
  type Mandates,
  type OfficeMoneyIndex,
  type ProgrammeGroup,
} from "./model";
import styles from "./finder.module.css";

type Filter = SentenceFilterState;
export type Grouping = "programme" | "none";

/** Cards per page step; a programme shows this many before "Show all". */
const pageSize = 24;
const perProgramme = 6;
const columns = 3;

// ---- One programme ------------------------------------------------------------------

/** Objective, money and mandates of the one programme a selection covers.
 * Money lives here, at programme level, never on a result. */
export function ProgrammeSummary({
  group,
  money,
  office,
  mandates,
  context,
}: {
  group: ProgrammeGroup;
  money: LinkedMoney | null;
  office?: OfficeMoneyIndex;
  mandates?: Mandates;
  context: SecretariatContext;
}) {
  return (
    <section
      className={styles.summary}
      style={areaStyle(group.priority, context)}
      aria-label="Programme"
    >
      <div>
        <p className={styles.summaryEyebrow}>
          {areaShortName(group.priority, context)}
        </p>
        <h2 className={styles.summaryTitle}>
          {group.name}
          {group.acronym && (
            <span className={styles.acronym}> {group.acronym}</span>
          )}
        </h2>
        {group.objective && (
          <p className={styles.summaryObjective} title={group.objective}>
            {group.objective}
          </p>
        )}
      </div>
      <ProgrammeFunding money={money} office={office} mandates={mandates} />
    </section>
  );
}

// ---- Results ----------------------------------------------------------------------------

export function ResultCards({
  results,
  groups,
  grouping,
  filter,
  context,
  edition,
}: {
  results: ExplorerResult[];
  groups: ProgrammeGroup[];
  grouping: Grouping;
  filter: Filter;
  context: SecretariatContext;
  edition: number;
}) {
  return grouping === "programme" ? (
    <Grouped
      key={filter.description}
      groups={groups}
      filter={filter}
      context={context}
      edition={edition}
    />
  ) : (
    <Ungrouped
      key={filter.description}
      results={results}
      context={context}
      edition={edition}
    />
  );
}

export function GroupingToggle({
  value,
  onChange,
}: {
  value: Grouping;
  onChange: (value: Grouping) => void;
}) {
  return (
    <PillToggle
      label="Grouping"
      value={value}
      onChange={onChange}
      options={[
        { value: "programme", label: "By programme" },
        { value: "none", label: "No grouping" },
      ]}
    />
  );
}

/** Cards in balanced columns, filled left to right so that the reading
 * order (achieved first) runs across. The column count follows the width
 * of the list (cards at least ~280px wide), up to `maxColumns`. */
function CardGrid({
  results,
  context,
  edition,
  maxColumns = columns,
  showProgramme = true,
}: {
  results: ExplorerResult[];
  context: SecretariatContext;
  edition: number;
  maxColumns?: number;
  /** False where a heading already names the programme. */
  showProgramme?: boolean;
}) {
  const list = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(maxColumns);
  useLayoutEffect(() => {
    const element = list.current;
    if (!element) return;
    const measure = () => {
      const width = element.getBoundingClientRect().width;
      setFit(Math.max(1, Math.floor((width + 20) / (280 + 20))));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const count = Math.max(1, Math.min(fit, maxColumns, results.length));
  const lanes = Array.from({ length: count }, (_, lane) =>
    results.filter((_, index) => index % count === lane),
  );
  return (
    <div ref={list} role="list" className={styles.grid}>
      {lanes.map((lane, index) => (
        <div key={index} role="none" className={styles.lane}>
          {lane.map((result) => (
            <div key={result.id} role="listitem">
              <ResultCard
                result={result}
                context={context}
                edition={edition}
                showProgramme={showProgramme}
              />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function Ungrouped({
  results,
  context,
  edition,
}: {
  results: ExplorerResult[];
  context: SecretariatContext;
  edition: number;
}) {
  const [limit, setLimit] = useState(pageSize);
  const sorted = achievedFirst(results);
  return (
    <>
      <CardGrid
        results={sorted.slice(0, limit)}
        context={context}
        edition={edition}
      />
      {sorted.length > limit && (
        <ShowMore
          shown={limit}
          total={sorted.length}
          noun="results"
          onClick={() => setLimit((value) => value + pageSize)}
        />
      )}
    </>
  );
}

type Placed = {
  group: ProgrammeGroup;
  span: number;
  cards: number;
  /** Width in sixths of the row and card columns on wide screens. */
  width: number;
  columns: number;
};

/** Rows of three card columns without holes: a programme with one card
 * takes one column, with two cards two, with more the full row. A row
 * that is not full takes the next programmes that fit, from further down
 * the list. A row that still has room shares it out: one programme with
 * two cards gets the whole row, two programmes with one card get half
 * each. Only a lone one-card programme can leave room (last row). */
function packRows(groups: ProgrammeGroup[], open: Set<string>) {
  const items = groups.map((group) => {
    const cards = open.has(group.key)
      ? group.results.length
      : Math.min(group.results.length, perProgramme);
    const span = Math.min(cards, columns);
    return { group, cards, span, width: span * 2, columns: span };
  });
  const rows: Placed[][] = [];
  const used = new Set<number>();
  for (let start = 0; start < items.length; start++) {
    if (used.has(start)) continue;
    used.add(start);
    const row: Placed[] = [items[start]];
    let free = columns - items[start].span;
    for (let next = start + 1; free > 0 && next < items.length; next++) {
      if (used.has(next) || items[next].span > free) continue;
      used.add(next);
      row.push(items[next]);
      free -= items[next].span;
    }
    if (free > 0 && row.length === 1 && row[0].span === 2)
      row[0] = { ...row[0], width: 6 };
    else if (free > 0 && row.length === 2)
      row.forEach((item, index) => (row[index] = { ...item, width: 3 }));
    rows.push(row);
  }
  return rows;
}

function Grouped({
  groups,
  filter,
  context,
  edition,
}: {
  groups: ProgrammeGroup[];
  filter: Filter;
  context: SecretariatContext;
  edition: number;
}) {
  const [budget, setBudget] = useState(pageSize);
  const [open, setOpen] = useState<Set<string>>(new Set());

  // Whole rows until the card budget is spent.
  const rows = packRows(groups, open);
  const visible: Placed[] = [];
  let used = 0;
  for (const row of rows) {
    if (visible.length > 0 && used >= budget) break;
    for (const item of row) {
      visible.push(item);
      used += item.cards;
    }
  }
  const onlyOne =
    filter.state.offices.length === 1 ? filter.state.offices[0] : null;
  let previousArea: string | null = null;

  return (
    <>
      <div className={styles.groups}>
        {visible.map(({ group, span, cards: count, width, columns: cols }) => {
          const expanded = open.has(group.key);
          const cards = group.results.slice(0, count);
          const newArea = group.priority !== previousArea;
          previousArea = group.priority;
          return (
            <section
              key={group.key}
              className={styles.group}
              data-span={span}
              style={
                {
                  ...areaStyle(group.priority, context),
                  "--width": width,
                } as CSSProperties
              }
              aria-labelledby={`programme-${group.key}`}
            >
              <header className={styles.groupHead}>
                <span className={styles.groupMark} aria-hidden />
                <div className={styles.groupTitles}>
                  {newArea && (
                    <p className={styles.groupArea}>
                      {areaShortName(group.priority, context)}
                    </p>
                  )}
                  <h3
                    id={`programme-${group.key}`}
                    className={styles.groupName}
                  >
                    {group.name}
                  </h3>
                  <p className={styles.groupMeta}>
                    {group.acronym && (
                      <span className={styles.groupAcronym}>
                        {group.acronym}
                      </span>
                    )}
                    <span>
                      {group.achieved > 0 &&
                        `${formatValue(group.achieved)} achieved`}
                      {group.achieved > 0 &&
                        group.results.length > group.achieved &&
                        " · "}
                      {group.results.length > group.achieved &&
                        `${formatValue(group.results.length - group.achieved)} planned`}
                    </span>
                  </p>
                </div>
                {groups.length > 1 && onlyOne !== group.budgetKey && (
                  <Tooltip content="Only this programme">
                    <button
                      type="button"
                      className={styles.groupFocus}
                      aria-label={`Show only ${group.name}`}
                      onClick={() => {
                        filter.set({ offices: [group.budgetKey] });
                        document
                          .getElementById("finder-top")
                          ?.scrollIntoView({ block: "start" });
                      }}
                    >
                      <ListFilter aria-hidden />
                    </button>
                  </Tooltip>
                )}
              </header>
              <CardGrid
                results={cards}
                context={context}
                edition={edition}
                maxColumns={cols}
                showProgramme={false}
              />
              {group.results.length > perProgramme && (
                <ActionPill
                  variant="secondary"
                  icon={expanded ? ChevronUp : ArrowRight}
                  className={styles.groupMore}
                  aria-expanded={expanded}
                  onClick={() =>
                    setOpen((current) => {
                      const next = new Set(current);
                      if (expanded) next.delete(group.key);
                      else next.add(group.key);
                      return next;
                    })
                  }
                >
                  {expanded
                    ? "Show fewer"
                    : `Show all ${group.results.length} results of this programme`}
                </ActionPill>
              )}
            </section>
          );
        })}
      </div>
      {visible.length < groups.length && (
        <ShowMore
          shown={visible.length}
          total={groups.length}
          noun="programmes"
          onClick={() => setBudget((value) => value + pageSize)}
        />
      )}
    </>
  );
}

function ShowMore({
  shown,
  total,
  noun,
  onClick,
}: {
  shown: number;
  total: number;
  noun: string;
  onClick: () => void;
}) {
  return (
    <div className={styles.showMore}>
      <div className={styles.progress} aria-hidden>
        <span style={{ width: `${(shown / total) * 100}%` }} />
      </div>
      <p>
        {formatValue(shown)} of {formatValue(total)} {noun}
      </p>
      <ActionPill variant="primary" onClick={onClick}>
        Show more {noun}
      </ActionPill>
    </div>
  );
}

// ---- Nothing found ---------------------------------------------------------------------

export function EmptyState({ filter }: { filter: Filter }) {
  const { state, counts, display } = filter;
  const suggestions = [
    state.kind && {
      label: `Achieved and planned instead of “${display.kind}”`,
      count: counts.kind.total,
      apply: () => filter.set({ kind: null }),
    },
    state.topic && {
      label: `Any topic instead of “${display.topic}”`,
      count: counts.topic.total,
      apply: () => filter.set({ topic: null }),
    },
    state.who && {
      label: `Anyone instead of “${display.who}”`,
      count: counts.who.total,
      apply: () => filter.set({ who: null }),
    },
    state.where && {
      label: `Anywhere instead of “${display.where}”`,
      count: counts.where.total,
      apply: () => filter.set({ where: null }),
    },
    state.offices.length > 0 && {
      label: `Any office instead of “${display.office}”`,
      count: counts.offices.total,
      apply: () => filter.toggleOffice(null),
    },
  ].filter(
    (entry): entry is { label: string; count: number; apply: () => void } =>
      Boolean(entry) && (entry as { count: number }).count > 0,
  );
  return (
    <section className={styles.empty} aria-labelledby="finder-empty">
      <h2 id="finder-empty" className={styles.emptyTitle}>
        Nothing fits this sentence yet.
      </h2>
      <p className={styles.emptyText}>
        {state.query.trim()
          ? `No result matches “${state.query.trim()}” together with these choices.`
          : "No result has all of these choices at once. Loosen one of them:"}
      </p>
      {suggestions.length > 0 && (
        <ul className={styles.suggestions}>
          {suggestions.map((entry) => (
            <li key={entry.label}>
              <button
                type="button"
                className={styles.suggestion}
                onClick={entry.apply}
              >
                <span>{entry.label}</span>
                <span className={styles.suggestionCount}>
                  {countLabel(entry.count, "result")}
                  <ArrowRight aria-hidden />
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className={styles.emptyActions}>
        {state.query.trim() && (
          <ActionPill
            variant="secondary"
            onClick={() => filter.set({ query: "" })}
          >
            Clear the search words
          </ActionPill>
        )}
        <ActionPill
          variant="primary"
          icon={Undo2}
          onClick={() => filter.reset()}
        >
          Start again with all results
        </ActionPill>
      </div>
    </section>
  );
}
