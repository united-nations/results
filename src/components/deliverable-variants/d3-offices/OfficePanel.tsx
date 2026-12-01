"use client";

import { useState } from "react";
import Link from "next/link";
import * as Dialog from "@radix-ui/react-dialog";
import * as Popover from "@radix-ui/react-popover";
import { ChevronDown, Info } from "lucide-react";
import { ExternalLink } from "@un-eosg/ui/components/external-link";
import { SegmentedControl } from "@un-eosg/ui/components/segmented-control";
import { typography } from "@un-eosg/ui/typography";
import { SidecarContent } from "@/components/SidecarContent";
import { BudgetOverviewSidebar } from "@/components/BudgetOverviewSidebar";
import { FinancialTooltip } from "@un-eosg/ui/components/financial-tooltip";
import { Tooltip } from "@un-eosg/ui/components/tooltip";
import { fundingSources } from "@un-eosg/ui/funding-sources";
import {
  budgetFundingSources,
  formatExpenditure,
  openBudgetLink,
  type SecretariatBudget,
} from "@/lib/secretariat-budget";
import type { SecretariatContext } from "@/lib/secretariat-context";
import {
  aggregate2025,
  formatQuantity,
  observed,
  quantityKey,
  unitLabel,
  type Deliverable,
} from "../shared/data";
import {
  barTotals,
  groupName,
  minCoverage,
  planShare,
  narrativeText,
  type Office,
  type OutputGroup,
} from "./offices";

export const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

export type PanelTab = "numbers" | "services";

const firstPage = 10;
const pageSize = 20;

function MoreButton({
  shown,
  total,
  onMore,
}: {
  shown: number;
  total: number;
  onMore: () => void;
}) {
  if (shown >= total) return null;
  const next = Math.min(pageSize, total - shown);
  return (
    <button
      type="button"
      onClick={onMore}
      className={`${typography.meta} mt-2 rounded-sm py-1 text-foreground underline underline-offset-4 hover:decoration-2 ${focusRing}`}
    >
      {next === total - shown ? `Show all ${total}` : `Show ${next} more`}
      <span className="text-muted-foreground">
        {" "}
        · {total - shown} not shown
      </span>
    </button>
  );
}

function SourceInfo({ item }: { item: Deliverable }) {
  const notes = [
    ...new Set(item.observations.map((entry) => entry.note).filter(Boolean)),
  ];
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label="Source information"
          className={`inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground ${focusRing}`}
        >
          <Info aria-hidden="true" className="size-4" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          aria-label="Source information"
          side="bottom"
          align="end"
          sideOffset={4}
          collisionPadding={12}
          className={`z-50 max-w-[min(20rem,90vw)] rounded-md border bg-background p-3 shadow-md ${typography.caption}`}
        >
          <ExternalLink
            href={item.source}
            className="inline-block underline underline-offset-2"
          >
            {item.symbol}
            {item.table ? ` · Table ${item.table}` : ""}
          </ExternalLink>
          {item.attribution === "source-unit" && (
            <p className="mt-2">
              Shown under the budget unit as printed in the source.
            </p>
          )}
          {notes.map((note) => (
            <p key={note} className="mt-2">
              {note}
            </p>
          ))}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

const value = (item: Deliverable, year: number, measure: string) => {
  const entry = observed(item, year, measure);
  return entry === null ? "–" : formatQuantity(entry);
};

function lineFigures(item: Deliverable) {
  return `2025: ${value(item, 2025, "actual")} of ${value(item, 2025, "planned")} planned · 2026: ${value(item, 2026, "planned")} · 2027: ${value(item, 2027, "planned")}`;
}

function NumericLine({
  item,
  withUnit,
}: {
  item: Deliverable;
  withUnit?: boolean;
}) {
  const unit = item.unit ? unitLabel(item.unit) : "unit not reported";
  return (
    <li className="flex items-start gap-2 py-2">
      <div className="min-w-0 flex-1">
        <p
          title={item.title}
          className={`${typography.body} line-clamp-2 sm:line-clamp-1`}
        >
          {item.title || "Untitled line"}
        </p>
        <p className={`${typography.caption} tabular-nums`}>
          {lineFigures(item)}
          {withUnit && ` · ${unit}`}
        </p>
      </div>
      <SourceInfo item={item} />
    </li>
  );
}

function Bars({ rows }: { rows: Deliverable[] }) {
  const totals = barTotals(rows);
  const maximum = Math.max(1, ...totals);
  return (
    <span
      aria-hidden="true"
      className="inline-flex h-6 shrink-0 items-end gap-0.5"
    >
      {totals.map((total, index) => (
        <span
          key={index}
          className={`flex h-full w-1.5 items-end ${index === 2 ? "ms-1" : ""}`}
        >
          <span
            className={`w-full rounded-t-[1px] ${index === 1 ? "bg-foreground" : "bg-neutral-control"}`}
            style={{
              height: `${Math.max(total ? 4 : 0, (100 * total) / maximum)}%`,
            }}
          />
        </span>
      ))}
    </span>
  );
}

function BarKey() {
  return (
    <p className={`${typography.caption} flex items-center gap-1.5`}>
      <span aria-hidden="true" className="inline-flex h-3 items-end gap-0.5">
        <span className="h-2 w-1.5 bg-neutral-control" />
        <span className="h-3 w-1.5 bg-foreground" />
        <span className="ms-1 h-2.5 w-1.5 bg-neutral-control" />
        <span className="h-2.5 w-1.5 bg-neutral-control" />
      </span>
      Bars: 2025 plan · 2025 actual · 2026 plan · 2027 plan
    </p>
  );
}

function GroupLabel({ group }: { group: OutputGroup }) {
  const name = groupName(group);
  const unit = unitLabel(group.unit);
  return (
    <>
      {name}
      {!name.toLowerCase().includes(unit.toLowerCase()) && (
        <span className="font-normal text-muted-foreground">
          {" · "}
          {unit}
        </span>
      )}
    </>
  );
}

const amount = (value: number, lines: number) =>
  lines ? formatQuantity(value) : "–";

/** Share of plan with its coverage; low coverage is muted (DC1). */
function Share({
  total,
  stacked = false,
}: {
  total: ReturnType<typeof aggregate2025>;
  stacked?: boolean;
}) {
  if (stacked && total.rate !== null && total.rateLines < total.lines) {
    const low = total.coverage < minCoverage;
    return (
      <span
        title={`${total.rateLines} of ${total.lines} lines report both plan and actual for 2025.`}
        className={low ? "text-muted-foreground italic" : undefined}
      >
        <span className={low ? undefined : "text-foreground"}>
          {planShare({ ...total, rateLines: total.lines })}
        </span>
        <span className="block">
          {total.rateLines} of {total.lines} lines
        </span>
      </span>
    );
  }
  const share = planShare(total);
  if (!share) return <span className="text-muted-foreground">–</span>;
  const low = total.coverage < minCoverage;
  return (
    <span
      title={
        low
          ? `Only ${total.rateLines} of ${total.lines} lines report both plan and actual for 2025.`
          : undefined
      }
      className={low ? "text-muted-foreground italic" : undefined}
    >
      {share}
    </span>
  );
}

/** One row per output type for the whole office (or the matching lines). */
function TotalsTable({ groups }: { groups: OutputGroup[] }) {
  const rows = groups.map((group) => ({
    group,
    total: aggregate2025(group.rows),
  }));
  return (
    <section aria-label="Office totals">
      <h3 className={`${typography.subTitle} border-b pb-2`}>
        Totals of the office
      </h3>
      <table
        className={`${typography.body} hidden w-full table-fixed sm:table`}
      >
        <colgroup>
          <col />
          <col className="w-20" />
          <col className="w-20" />
          <col className="w-28" />
          <col className="w-20" />
          <col className="w-20" />
        </colgroup>
        <thead>
          <tr className={`${typography.caption} border-b text-end`}>
            <th className="py-2 text-start font-normal">Output</th>
            <th className="py-2 ps-3 font-normal">2025 plan</th>
            <th className="py-2 ps-3 font-normal">2025 actual</th>
            <th className="py-2 ps-3 font-normal">Share of plan</th>
            <th className="py-2 ps-3 font-normal">2026 plan</th>
            <th className="py-2 ps-3 font-normal">2027 plan</th>
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {rows.map(({ group, total }) => (
            <tr key={group.key} className="border-b last:border-b-0">
              <th
                scope="row"
                title={group.name}
                className="py-2 text-start font-medium"
              >
                <GroupLabel group={group} />
              </th>
              <td className="py-2 ps-3 text-end">
                {amount(total.ratePlanned, total.rateLines)}
              </td>
              <td className="py-2 ps-3 text-end font-medium">
                {amount(total.actual, total.actualLines)}
              </td>
              <td className={`${typography.caption} py-2 ps-3 text-end`}>
                <Share total={total} stacked />
              </td>
              <td className="py-2 ps-3 text-end">
                {amount(total.planned2026, total.planned2026Lines)}
              </td>
              <td className="py-2 ps-3 text-end">
                {amount(total.planned2027, total.planned2027Lines)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="divide-y sm:hidden">
        {rows.map(({ group, total }) => (
          <li key={group.key} className="py-2">
            <p className={`${typography.body} font-medium`}>
              <GroupLabel group={group} />
            </p>
            <p className={`${typography.caption} tabular-nums`}>
              2025: {amount(total.actual, total.actualLines)} actual ·{" "}
              <Share total={total} /> · 2026:{" "}
              {amount(total.planned2026, total.planned2026Lines)} · 2027:{" "}
              {amount(total.planned2027, total.planned2027Lines)}
            </p>
          </li>
        ))}
      </ul>
      <p className={`${typography.caption} mt-2`}>
        2025 actual sums all lines that report it; 2025 plan and the share use
        only lines that report both.
      </p>
    </section>
  );
}

function OutputRow({ group }: { group: OutputGroup }) {
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(firstPage);
  const total = aggregate2025(group.rows);
  const lines = group.rows.length;
  return (
    <li className="border-b last:border-b-0">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={`flex w-full items-center gap-3 rounded-sm py-3 text-start hover:bg-muted/40 ${focusRing}`}
      >
        <span className="min-w-0 flex-1">
          <span
            className={`${typography.body} block truncate font-medium`}
            title={group.name}
          >
            <GroupLabel group={group} />
          </span>
          <span className={`${typography.caption} block tabular-nums`}>
            2025: {amount(total.actual, total.actualLines)} actual ·{" "}
            <Share total={total} /> · 2026:{" "}
            {amount(total.planned2026, total.planned2026Lines)} · 2027:{" "}
            {amount(total.planned2027, total.planned2027Lines)} · {lines}{" "}
            {lines === 1 ? "line" : "lines"}
          </span>
        </span>
        <Bars rows={group.rows} />
        <ChevronDown
          aria-hidden="true"
          className={`size-4 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <div className="ps-3 pb-3">
          <ul className="divide-y">
            {group.rows.slice(0, shown).map((item) => (
              <NumericLine key={item.id} item={item} />
            ))}
          </ul>
          <MoreButton
            shown={shown}
            total={lines}
            onMore={() => setShown(shown + pageSize)}
          />
        </div>
      )}
    </li>
  );
}

function OtherNumbers({ rows }: { rows: Deliverable[] }) {
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(firstPage);
  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={`flex w-full items-center gap-3 rounded-sm py-3 text-start hover:bg-muted/40 ${focusRing}`}
      >
        <span className="min-w-0 flex-1">
          <span className={`${typography.body} block font-medium`}>
            Other numbers
          </span>
          <span className={`${typography.caption} block`}>
            Lines without a standard output type or unit, not added up ·{" "}
            {rows.length} {rows.length === 1 ? "line" : "lines"}
          </span>
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`size-4 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <div className="ps-3 pb-3">
          <ul className="divide-y">
            {rows.slice(0, shown).map((item) => (
              <NumericLine key={item.id} item={item} withUnit />
            ))}
          </ul>
          <MoreButton
            shown={shown}
            total={rows.length}
            onMore={() => setShown(shown + pageSize)}
          />
        </div>
      )}
    </li>
  );
}

// Preserve list markers and source spellings such as eTrade and iSeek.
function capitalizeStart(text: string) {
  return text.replace(
    /^((?:\([a-z]\)\s+)?[“"'‘]*)(\p{Ll}[\p{L}\p{N}]*)/u,
    (original, prefix: string, word: string) =>
      /\p{Lu}/u.test(word) ||
      /^(?:https?|www)[.:]/i.test(text.slice(prefix.length))
        ? original
        : prefix + word[0].toUpperCase() + word.slice(1),
  );
}

function NarrativeItem({ item }: { item: Deliverable }) {
  const parts = narrativeText(item)
    .split(";")
    .map((part) => capitalizeStart(part.trim()))
    .filter(Boolean);
  return (
    <li className="flex items-start gap-2 py-3">
      <div className="min-w-0 flex-1">
        {parts.length < 2 ? (
          <p className={typography.body}>
            {parts[0] ?? "No further detail reported."}
          </p>
        ) : (
          <ul
            className={`${typography.body} list-disc space-y-1 ps-4 marker:text-muted-foreground`}
          >
            {parts.map((part, index) => (
              <li key={index}>{part}</li>
            ))}
          </ul>
        )}
      </div>
      <SourceInfo item={item} />
    </li>
  );
}

function NarrativeGroup({
  title,
  rows,
}: {
  title: string;
  rows: Deliverable[];
}) {
  const [shown, setShown] = useState(5);
  return (
    <section>
      <h4 className={`${typography.body} font-medium`}>
        {title}
        <span className="font-normal text-muted-foreground">
          {" · "}
          {rows.length}
        </span>
      </h4>
      <ul className="divide-y">
        {rows.slice(0, shown).map((item) => (
          <NarrativeItem key={item.id} item={item} />
        ))}
      </ul>
      <MoreButton
        shown={shown}
        total={rows.length}
        onMore={() => setShown(shown + pageSize)}
      />
    </section>
  );
}

/** Subprogramme, or the scope printed in the source for other lines. */
function scopeName(item: Deliverable) {
  return item.subprogramme?.name ?? item.programme;
}

function byScope(rows: Deliverable[]) {
  return [...Map.groupBy(rows, scopeName)];
}

function NumbersTab({ office, rows }: { office: Office; rows: Deliverable[] }) {
  const numeric = rows.filter((row) => row.kind === "numeric");
  if (!numeric.length)
    return <p className={typography.meta}>No numerical lines.</p>;
  const shown = new Set(numeric);
  const groupsOf = (keep: Set<Deliverable>) =>
    office.groups
      .map((group) => ({
        ...group,
        rows: group.rows.filter((row) => keep.has(row)),
      }))
      .filter((group) => group.rows.length);
  const totals = groupsOf(shown);
  const scopes = byScope(numeric);
  return (
    <div className="space-y-10">
      {totals.length > 0 && <TotalsTable groups={totals} />}
      <section aria-label="Lines" className="space-y-6">
        <div className="space-y-1 border-b pb-2">
          <h3 className={typography.subTitle}>
            {scopes.length > 1 ? "By subprogramme" : "Lines by output type"}
          </h3>
          <BarKey />
        </div>
        {scopes.map(([scope, scopeRows]) => {
          const groups = groupsOf(new Set(scopeRows));
          const other = scopeRows.filter((row) => !quantityKey(row));
          return (
            <section key={scope}>
              {scopes.length > 1 && (
                <h4 className={`${typography.body} font-semibold`}>{scope}</h4>
              )}
              <ul>
                {groups.map((group) => (
                  <OutputRow key={group.key} group={group} />
                ))}
                {other.length > 0 && <OtherNumbers rows={other} />}
              </ul>
            </section>
          );
        })}
      </section>
    </div>
  );
}

function ServicesTab({ rows }: { rows: Deliverable[] }) {
  const narrative = rows.filter((row) => row.kind === "narrative");
  if (!narrative.length)
    return <p className={typography.meta}>No services or advice reported.</p>;
  const scopes = byScope(narrative);
  return (
    <div className="space-y-10">
      {scopes.map(([scope, scopeRows]) => (
        <section key={scope} className="space-y-6">
          {scopes.length > 1 && (
            <h3 className={`${typography.subTitle} border-b pb-2`}>{scope}</h3>
          )}
          {[
            ...Map.groupBy(
              scopeRows,
              (row) => row.standardizedSubcategory ?? "No explicit subcategory",
            ),
          ]
            .sort((a, b) => b[1].length - a[1].length)
            .map(([subcategory, items]) => (
              <NarrativeGroup
                key={subcategory}
                title={subcategory}
                rows={items}
              />
            ))}
        </section>
      ))}
    </div>
  );
}

/** 2025 expenditure as plain muted text; the breakdown is in the tooltip. */
function Money({
  money,
  link,
}: {
  money: NonNullable<Office["money"]>;
  link: { href: string; label: string };
}) {
  const formatted = formatExpenditure(money.amount, money.chf);
  return (
    <Tooltip
      interactive
      width={400}
      content={
        <div className="space-y-3">
          <FinancialTooltip
            title={link.label}
            context="2025 expenditure"
            total={{ label: "Expenditure", value: formatted }}
            rows={budgetFundingSources.map((key) => ({
              label: fundingSources[key].label,
              value:
                money.values[key] === undefined
                  ? "Not reported"
                  : formatExpenditure(
                      money.values[key]!,
                      key === "extrabudgetary" ? money.chf : undefined,
                    ),
              color: fundingSources[key].color,
            }))}
          />
          <ExternalLink
            href={link.href}
            className="inline-block text-un-blue-text underline underline-offset-4 hover:decoration-2"
          >
            View details on Open UN
          </ExternalLink>
        </div>
      }
    >
      <span
        tabIndex={0}
        className={`cursor-default rounded-sm tabular-nums ${focusRing}`}
      >
        {formatted} in 2025
      </span>
    </Tooltip>
  );
}

export function OfficePanel({
  office,
  matchIds,
  query,
  tab,
  onTab,
  onClose,
  budget,
  context,
}: {
  office: Office | null;
  /** Lines matching the search; null when all lines are shown. */
  matchIds: Set<string> | null;
  query: string;
  tab: PanelTab;
  onTab: (tab: PanelTab) => void;
  onClose: () => void;
  budget: SecretariatBudget;
  context: SecretariatContext;
}) {
  const [showAll, setShowAll] = useState(false);
  const filtered = matchIds !== null && !showAll;
  const rows = office
    ? filtered
      ? office.records.filter((row) => matchIds.has(row.id))
      : office.records
    : [];
  const numericCount = rows.filter((row) => row.kind === "numeric").length;
  const link = office?.money
    ? openBudgetLink(budget, office.money.nodeIds)
    : null;
  const linkClass = `rounded-sm text-un-blue-text underline underline-offset-4 hover:decoration-2 ${focusRing}`;
  return (
    <Dialog.Root
      open={office !== null}
      onOpenChange={(open) => {
        if (!open) {
          setShowAll(false);
          onClose();
        }
      }}
    >
      {office && (
        <SidecarContent
          title={office.shortName}
          eyebrow={office.code ?? undefined}
          closeLabel="Close"
          onClose={() => {
            setShowAll(false);
            onClose();
          }}
          headerMetadata={
            <div className="space-y-3">
              {office.name !== office.shortName && (
                <p className={typography.meta}>{office.name}</p>
              )}
              <div
                className={`${typography.meta} flex flex-wrap items-center gap-x-4 gap-y-2`}
              >
                {office.money && link && (
                  <Money money={office.money} link={link} />
                )}
                {context.entities[office.id] && (
                  <BudgetOverviewSidebar
                    entityId={office.id}
                    title={office.name}
                    trigger={
                      <button type="button" className={linkClass}>
                        Office details
                      </button>
                    }
                  />
                )}
                <Link
                  href="/secretariat/results/?view=n4-index"
                  className={linkClass}
                >
                  Results of this office
                </Link>
              </div>
              {matchIds !== null && (
                <p className={typography.meta}>
                  {showAll
                    ? `All ${office.records.length} lines`
                    : `${matchIds.size} of ${office.records.length} lines match “${query.trim()}”`}
                  {" · "}
                  <button
                    type="button"
                    onClick={() => setShowAll(!showAll)}
                    className={`${linkClass} text-foreground`}
                  >
                    {showAll ? "Show matching lines" : "Show all lines"}
                  </button>
                </p>
              )}
              <SegmentedControl
                label="Show"
                value={tab}
                onValueChange={(value) => onTab(value as PanelTab)}
                options={[
                  { value: "numbers", label: `Numbers (${numericCount})` },
                  {
                    value: "services",
                    label: `Services and advice (${rows.length - numericCount})`,
                  },
                ]}
              />
            </div>
          }
        >
          {tab === "numbers" ? (
            <NumbersTab
              key={`${office.id}-${filtered}`}
              office={office}
              rows={rows}
            />
          ) : (
            <ServicesTab key={`${office.id}-${filtered}`} rows={rows} />
          )}
        </SidecarContent>
      )}
    </Dialog.Root>
  );
}
