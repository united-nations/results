"use client";

import { useId, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpRight, ChevronDown } from "lucide-react";
import { ExternalLink } from "@un-eosg/ui/components/external-link";
import type { ExplorerResult } from "@/lib/result-explorer";
import {
  openBudgetLink,
  type SecretariatBudget,
} from "@/lib/secretariat-budget";
import type { SecretariatContext } from "@/lib/secretariat-context";
import {
  ActionPill,
  areaShortName,
  areaStyle,
  formatValue,
} from "@/components/look";
import {
  chfNote,
  filteredMoneyNote,
  formatMoneyOn,
  moneyScope,
  moneyWords,
  noMoneyPhrase,
  officeRestLabel,
  allSecretariatMoney,
  resultsScopeNote,
  peacekeepingNote,
  selectionMoney,
} from "../shared/money";
import type { SentenceFilterState } from "../shared/sentence";
import { MandateLink, MoneyTooltip, SourceBar, SourceLegend } from "./Money";
import {
  layoutValue,
  mandateLink,
  tableRows,
  type LinkedMoney,
  type Mandates,
  type MoneyIndex,
  type ProgrammeGroup,
  type TableRow,
} from "./model";
import styles from "./finder.module.css";

type SortKey = "money" | "results" | "name";
const pageSize = 25;
const year = 2025;
const sentenceCase = (text: string) => text[0].toUpperCase() + text.slice(1);

/** Share of the selection's money: "43% of total", "<1% of total". */
function shareLabel(share: number) {
  if (share > 0 && share < 0.01) return "<1% of total";
  return `${Math.round(share * 100)}% of total`;
}

const rowName = (row: TableRow) =>
  row.group?.name ?? `${row.office.label}: ${officeRestLabel.toLowerCase()}`;

/** Results of a row: its programme, or the programmes folded into it. */
const rowResults = (row: TableRow) =>
  row.group
    ? row.group.results.length
    : row.members.reduce((sum, group) => sum + group.results.length, 0);
const rowAchieved = (row: TableRow) =>
  row.group
    ? row.group.achieved
    : row.members.reduce((sum, group) => sum + group.achieved, 0);

/** The matching programme units as a sortable table: results, 2025
 * spending (shared money rule, all funding sources, with the split) and
 * mandates. Rows add up to the selection total. */
export function ProgrammeTable({
  groups,
  moneyIndex,
  mandates,
  matches,
  universe,
  filtered,
  budget,
  filter,
  context,
}: {
  groups: ProgrammeGroup[];
  moneyIndex: MoneyIndex;
  mandates: Map<string, Mandates>;
  matches: ExplorerResult[];
  /** All results of the money scope (the chosen area, or all). */
  universe: ExplorerResult[];
  /** True when choices other than the area narrow the results. */
  filtered: boolean;
  budget: SecretariatBudget;
  filter: SentenceFilterState;
  context: SecretariatContext;
}) {
  const [sort, setSort] = useState<{ key: SortKey; down: boolean }>({
    key: "money",
    down: true,
  });
  const [limit, setLimit] = useState(pageSize);

  const total: LinkedMoney | null = useMemo(() => {
    const money = selectionMoney({
      budget,
      results: matches,
      universe,
      filtered,
    });
    if (!money) return null;
    const offices = new Set(matches.map((result) => result.reference.entity));
    const link = openBudgetLink(
      budget,
      Object.entries(budget.entities)
        .filter(([key]) => offices.has(key.split("|")[0]))
        .flatMap(([, allocation]) => allocation.nodeIds),
    );
    return { money, href: link.href, destination: link.label };
  }, [budget, matches, universe, filtered]);

  const rows = useMemo(() => {
    const list = tableRows(groups, moneyIndex, filtered);
    return list.sort((a, b) => {
      const order =
        sort.key === "money"
          ? layoutValue(a.money?.money ?? null) -
            layoutValue(b.money?.money ?? null)
          : sort.key === "results"
            ? rowResults(a) - rowResults(b)
            : rowName(b).localeCompare(rowName(a));
      return (
        (sort.down ? -order : order) || rowName(a).localeCompare(rowName(b))
      );
    });
  }, [groups, moneyIndex, filtered, sort]);

  const totalValue = layoutValue(total?.money ?? null);
  const maxMoney = Math.max(
    1,
    ...rows.map((row) => layoutValue(row.money?.money ?? null)),
  );
  const withoutOwn = rows.reduce((sum, row) => sum + row.members.length, 0);
  const hasChf = rows.some((row) => (row.money?.money.chf ?? 0) > 0);
  const mentionsPeace = groups.some(
    (group) =>
      group.priority === "Maintenance of international peace and security",
  );

  const header = (key: SortKey, label: string, className?: string) => {
    const active = sort.key === key;
    const Arrow = sort.down ? ArrowDown : ArrowUp;
    return (
      <th
        scope="col"
        className={className}
        aria-sort={
          active ? (sort.down ? "descending" : "ascending") : undefined
        }
      >
        <button
          type="button"
          className={styles.sortButton}
          data-active={active || undefined}
          onClick={() =>
            setSort((current) =>
              current.key === key
                ? { key, down: !current.down }
                : { key, down: key !== "name" },
            )
          }
        >
          {label}
          {active && <Arrow aria-hidden />}
        </button>
      </th>
    );
  };

  const totalText = total ? formatMoneyOn(total.money) : null;
  const allMoney = useMemo(() => allSecretariatMoney(budget), [budget]);

  return (
    <div className={styles.programmes}>
      <div className={styles.totalBand}>
        <div>
          <p className={styles.headLabel}>
            {groups.length === 1
              ? "1 programme"
              : `${formatValue(groups.length)} programmes`}
          </p>
          {total && totalText ? (
            <MoneyTooltip linked={total} title="This selection">
              <ExternalLink href={total.href} className={styles.totalLink}>
                <span className={styles.totalAmount}>{totalText}</span>
                <span className={styles.fundingNote}>
                  {moneyWords("all", year)}
                  <ArrowUpRight aria-hidden />
                </span>
              </ExternalLink>
            </MoneyTooltip>
          ) : (
            <p className={styles.fundingMuted}>
              {sentenceCase(noMoneyPhrase.none)}
            </p>
          )}
          <p className={styles.scopeLine}>{moneyScope.results}</p>
        </div>
        <div className={styles.totalSide}>
          {total && <SourceBar money={total.money} />}
          <SourceLegend />
          <p className={styles.note}>
            Expenditure in {year} from all funding sources: regular budget,
            other assessed and voluntary (extrabudgetary) funds.{" "}
            {filtered && `${filteredMoneyNote} `}
            {withoutOwn > 0 &&
              `${formatValue(withoutOwn)} ${withoutOwn === 1 ? "programme" : "programmes"}: ${noMoneyPhrase.officeOnly}. `}
            {hasChf && `${chfNote} `}
            {mentionsPeace && `${peacekeepingNote} `}
            {allMoney && resultsScopeNote(allMoney)}
          </p>
        </div>
      </div>

      <table className={styles.table}>
        <caption className="sr-only">
          Programmes of {filter.phrase}, sorted by {sort.key}
        </caption>
        <thead>
          <tr>
            {header("name", "Programme")}
            {header("results", "Results", styles.numCol)}
            {header("money", `Spent in ${year}`, styles.moneyCol)}
            <th scope="col" className={styles.mandateCol}>
              Mandates
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.slice(0, limit).map((row) => (
            <Row
              key={row.key}
              row={row}
              mandates={row.group ? mandates.get(row.group.key) : undefined}
              totalValue={totalValue}
              maxMoney={maxMoney}
              filter={filter}
              context={context}
            />
          ))}
        </tbody>
      </table>
      {rows.length > limit && (
        <div className={styles.showMore}>
          <p>
            {formatValue(limit)} of {formatValue(rows.length)} rows
          </p>
          <ActionPill variant="primary" onClick={() => setLimit(rows.length)}>
            Show all {formatValue(rows.length)} rows
          </ActionPill>
        </div>
      )}
    </div>
  );
}

function Row({
  row,
  mandates,
  totalValue,
  maxMoney,
  filter,
  context,
}: {
  row: TableRow;
  mandates?: Mandates;
  totalValue: number;
  maxMoney: number;
  filter: SentenceFilterState;
  context: SecretariatContext;
}) {
  const { group, money } = row;
  const value = layoutValue(money?.money ?? null);
  const resultCount = rowResults(row);
  const achievedCount = rowAchieved(row);
  const text = money ? formatMoneyOn(money.money) : null;
  const link = mandates ? mandateLink(mandates) : null;
  const narrowed =
    !!group &&
    filter.state.offices.length === 1 &&
    filter.state.offices[0] === group.budgetKey;

  return (
    <tr
      style={areaStyle(row.priority, context)}
      className={styles.row}
      data-kind={row.kind}
    >
      <th scope="row" className={styles.nameCell}>
        <span className={styles.rowArea}>
          {areaShortName(row.priority, context)}
        </span>
        {group ? (
          <>
            <button
              type="button"
              className={styles.rowName}
              disabled={narrowed}
              title={
                narrowed ? undefined : "Show only this programme's results"
              }
              onClick={() => filter.set({ offices: [group.budgetKey] })}
            >
              {group.name}
            </button>
            {group.acronym && (
              <span className={styles.rowAcronym}>{group.acronym}</span>
            )}
          </>
        ) : row.members.length ? (
          <OfficeMembers row={row} filter={filter} />
        ) : (
          <span className={styles.rowRest}>
            <strong>{row.office.label}</strong> {officeRestLabel.toLowerCase()}
          </span>
        )}
      </th>
      <td className={styles.numCol}>
        {resultCount > 0 ? (
          <>
            <span className={styles.rowNumber}>
              {formatValue(resultCount)}
              <span className={styles.mobileLabel}>
                {resultCount === 1 ? " result" : " results"}
              </span>
            </span>
            {achievedCount > 0 && (
              <span className={styles.rowSub}>
                {formatValue(achievedCount)} achieved
              </span>
            )}
          </>
        ) : (
          <span className={styles.fundingMuted}>—</span>
        )}
      </td>
      <td className={styles.moneyCol}>
        {!money ? (
          <span className={styles.fundingMuted}>
            {row.office.rest || row.office.line
              ? sentenceCase(noMoneyPhrase.officeOnly)
              : sentenceCase(noMoneyPhrase.none)}
          </span>
        ) : value === 0 ? (
          <span className={styles.fundingMuted}>
            {sentenceCase(noMoneyPhrase.none)}
          </span>
        ) : (
          <MoneyTooltip linked={money}>
            <ExternalLink
              href={money.href}
              className={styles.moneyCell}
              aria-label={`${text} ${moneyWords("all", year)}. Open UN: ${money.destination}.`}
            >
              <span className={styles.moneyLine}>
                <span className={styles.rowNumber}>{text}</span>
                {totalValue > 0 && (
                  <span className={styles.rowShare}>
                    {shareLabel(value / totalValue)}
                  </span>
                )}
                <span className={styles.mobileLabel}>spent in {year}</span>
              </span>
              <span className={styles.moneyTrack} aria-hidden>
                <span
                  style={{
                    width: `${Math.max(2, (value / maxMoney) * 100)}%`,
                  }}
                >
                  <SourceBar money={money.money} />
                </span>
              </span>
            </ExternalLink>
          </MoneyTooltip>
        )}
      </td>
      <td className={styles.mandateCol}>
        {link ? (
          <MandateLink mandates={link} compact />
        ) : (
          <span className={styles.fundingMuted}>—</span>
        )}
      </td>
    </tr>
  );
}

/** Office row with folded programmes: "UNRWA · 6 programmes · reported for
 * the office as a whole". Opens to list the programmes; each one narrows
 * the sentence to that programme. */
function OfficeMembers({
  row,
  filter,
}: {
  row: TableRow;
  filter: SentenceFilterState;
}) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  const count = row.members.length;
  return (
    <>
      <button
        type="button"
        className={styles.rowFold}
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((value) => !value)}
      >
        <span>
          <strong>{row.office.label}</strong> ·{" "}
          {count === 1 ? "1 programme" : `${formatValue(count)} programmes`}
          {row.money
            ? ` · ${officeRestLabel.toLowerCase()}`
            : ` · ${noMoneyPhrase.none}`}
        </span>
        <ChevronDown aria-hidden data-open={open || undefined} />
      </button>
      <ul id={listId} className={styles.foldList} hidden={!open}>
        {row.members.map((group) => (
          <li key={group.key}>
            <button
              type="button"
              className={styles.foldName}
              title="Show only this programme's results"
              onClick={() => filter.set({ offices: [group.budgetKey] })}
            >
              {group.name}
            </button>
            <span className={styles.rowSub}>
              {formatValue(group.results.length)}{" "}
              {group.results.length === 1 ? "result" : "results"}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}
