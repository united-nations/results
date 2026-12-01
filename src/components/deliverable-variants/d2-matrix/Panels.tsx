"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Button } from "@un-eosg/ui/components/button";
import { ExternalLink } from "@un-eosg/ui/components/external-link";
import { typography } from "@un-eosg/ui/typography";
import { BudgetOverviewSidebar } from "@/components/BudgetOverviewSidebar";
import { SecretariatBudgetAmount } from "@/components/SecretariatBudgetAmount";
import {
  openBudgetLink,
  type SecretariatBudget,
} from "@/lib/secretariat-budget";
import {
  formatQuantity,
  observed,
  periods,
  unitLabel,
  type Deliverable,
} from "../shared/data";
import type { Cell, Office, OutputType } from "./model";

const pageSize = 20;

/** "rate over 12 of 33 lines" — the lines that report both plan and actual. */
export function rateCoverage(agg: Cell["agg"]) {
  if (agg.lines === 1) return "the one line reports plan and actual";
  if (agg.rateLines === agg.lines) return `rate over all ${agg.lines} lines`;
  return `rate over ${agg.rateLines} of ${agg.lines} lines`;
}

/** "94% of plan", with the coverage when not every line counts. */
export function shareOfPlan(agg: Cell["agg"]) {
  if (agg.rate === null) return null;
  const share = `${Math.round(agg.rate * 100)}% of plan`;
  return agg.rateLines < agg.lines
    ? `${share} · ${agg.rateLines} of ${agg.lines} lines`
    : share;
}

function Paged<T>({
  items,
  render,
  noun,
}: {
  items: T[];
  render: (item: T) => ReactNode;
  noun: string;
}) {
  const [shown, setShown] = useState(pageSize);
  const rest = items.length - shown;
  return (
    <>
      <ul className="border-t border-border">
        {items.slice(0, shown).map(render)}
      </ul>
      {rest > 0 && (
        <Button
          variant="outline"
          size="sm"
          className="mt-3 focus-visible:outline-2 focus-visible:outline-un-blue focus-visible:outline-solid"
          onClick={() => setShown((count) => count + pageSize)}
        >
          Show {Math.min(pageSize, rest)} more {noun}
          <span className="text-muted-foreground">· {rest} left</span>
        </Button>
      )}
    </>
  );
}

const linkClass =
  "rounded-sm text-un-blue-text underline underline-offset-4 hover:decoration-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-un-blue";

function SourceLine({ item }: { item: Deliverable }) {
  const notes = [
    ...new Set(item.observations.map((entry) => entry.note).filter(Boolean)),
  ];
  return (
    <p className={`${typography.caption} mt-1.5`}>
      {item.subprogramme?.name ?? item.programme}
      {" · "}
      <ExternalLink href={item.source} className={linkClass}>
        {item.symbol}
        {item.table ? ` · Table ${item.table}` : ""}
      </ExternalLink>
      {item.attribution === "source-unit" &&
        " · Shown under the budget unit as printed in the source."}
      {notes.map((note) => ` · ${note}`).join("")}
    </p>
  );
}

function LineItem({
  item,
  showUnit,
}: {
  item: Deliverable;
  showUnit?: boolean;
}) {
  return (
    <li className="border-b border-border py-3">
      <p className={`${typography.body} line-clamp-2`} title={item.title}>
        {item.title}
      </p>
      <dl className="mt-1.5 grid grid-cols-4 gap-2">
        {periods.map((period) => {
          const value = observed(item, period.year, period.measure);
          return (
            <div key={period.key} className="min-w-0">
              <dt className={typography.caption}>{period.label}</dt>
              <dd
                className={`${typography.numeric} ${period.key === "2025-actual" ? "font-semibold" : ""}`}
              >
                {value === null ? (
                  <span className="text-muted-foreground" title="Not reported">
                    –
                  </span>
                ) : (
                  formatQuantity(value)
                )}
              </dd>
            </div>
          );
        })}
      </dl>
      {showUnit && (
        <p className={`${typography.caption} mt-1`}>
          {item.unit ? unitLabel(item.unit) : "Unit not stated"}
          {item.standardizedSubcategory
            ? ` · ${item.standardizedSubcategory}`
            : " · No standard output type"}
        </p>
      )}
      <SourceLine item={item} />
    </li>
  );
}

/** Office actions shared by both panels. */
function OfficeLinks({
  office,
  onOffice,
}: {
  office: Office;
  onOffice?: () => void;
}) {
  return (
    <p className={`${typography.body} flex flex-wrap gap-x-4 gap-y-1`}>
      {onOffice && (
        <button type="button" className={linkClass} onClick={onOffice}>
          All outputs of {office.office ? office.label : "this unit"}
        </button>
      )}
      {office.known && (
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
      <Link href="/secretariat/results/?view=n4-index" className={linkClass}>
        Results
      </Link>
    </p>
  );
}

export function CellPanelBody({
  office,
  type,
  cell,
  onOffice,
}: {
  office: Office;
  type: OutputType;
  cell: Cell;
  onOffice: () => void;
}) {
  const { agg } = cell;
  const figures = [
    { label: "2025 actual", total: agg.actual, lines: agg.actualLines },
    {
      label: "2026 planned",
      total: agg.planned2026,
      lines: agg.planned2026Lines,
    },
    {
      label: "2027 planned",
      total: agg.planned2027,
      lines: agg.planned2027Lines,
    },
  ];
  return (
    <>
      <section aria-label="Totals" className="space-y-3">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
          {figures.map((figure) => (
            <div key={figure.label} className="min-w-0">
              <dt className={typography.caption}>{figure.label}</dt>
              <dd className={typography.numeric}>
                <span className="font-semibold">
                  {figure.lines ? formatQuantity(figure.total) : "–"}
                </span>{" "}
                <span className={typography.caption}>{type.unit}</span>
              </dd>
              {figure.lines < agg.lines && (
                <dd className={typography.caption}>
                  {figure.lines} of {agg.lines} lines
                </dd>
              )}
            </div>
          ))}
        </dl>
        <p
          className={`${typography.meta} ${agg.rate !== null && agg.coverage < 0.5 ? "italic" : ""}`}
        >
          {agg.rate === null
            ? "No line reports both the 2025 plan and the actual."
            : `${Math.round(agg.rate * 100)}% of the 2025 plan delivered: ${formatQuantity(agg.rateActual)} of ${formatQuantity(agg.ratePlanned)} ${type.unit} planned · ${rateCoverage(agg)}`}
        </p>
        <OfficeLinks office={office} onOffice={onOffice} />
      </section>
      <section aria-labelledby="d2-lines">
        <h3 id="d2-lines" className={`${typography.subTitle} mb-2`}>
          Lines ({cell.lines.length})
        </h3>
        <Paged
          items={cell.lines}
          noun="lines"
          render={(item) => <LineItem key={item.id} item={item} />}
        />
      </section>
    </>
  );
}

// Narrative text as the current view shows it: the description (or the
// title), without its leading subcategory label, split at semicolons.
function narrativeParts(item: Deliverable) {
  const text = item.description.trim() || item.title.trim();
  const separator = text.indexOf(":");
  const label = separator > 0 ? text.slice(0, separator).trim() : "";
  return label ? text.slice(separator + 1).trim() : text;
}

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
  const parts = narrativeParts(item)
    .split(";")
    .map((part) => capitalizeStart(part.trim()))
    .filter(Boolean);
  return (
    <li className="border-b border-border py-3">
      <p className={typography.caption}>
        {item.standardizedSubcategory ?? item.category}
      </p>
      {parts.length < 2 ? (
        <p className={`${typography.body} mt-1`}>
          {parts[0] ?? "No further detail reported."}
        </p>
      ) : (
        <ul
          className={`${typography.body} mt-1 list-disc space-y-1 ps-4 marker:text-muted-foreground`}
        >
          {parts.map((part, index) => (
            <li key={index}>{part}</li>
          ))}
        </ul>
      )}
      <SourceLine item={item} />
    </li>
  );
}

export function OfficePanelBody({
  office,
  types,
  budget,
  onType,
}: {
  office: Office;
  types: OutputType[];
  budget: SecretariatBudget;
  onType: (key: string) => void;
}) {
  const money = budget.entities[`${office.id}|${office.sectionId}`];
  const link = money ? openBudgetLink(budget, money.nodeIds) : null;
  const own = types.filter((type) => office.cells.has(type.key));
  return (
    <>
      <section aria-label="Office" className="space-y-3">
        {money && link && (
          <p className={`${typography.meta} flex items-center gap-2`}>
            <SecretariatBudgetAmount
              fluid
              amount={money.amount}
              values={money.values}
              chf={money.chf}
              href={link.href}
              destination={link.label}
            />
            spent in 2025
          </p>
        )}
        <OfficeLinks office={office} />
      </section>
      <section aria-labelledby="d2-totals">
        <h3 id="d2-totals" className={`${typography.subTitle} mb-2`}>
          Numerical outputs in 2025
        </h3>
        {own.length ? (
          <ul className="border-t border-border">
            {own.map((type) => {
              const cell = office.cells.get(type.key)!;
              return (
                <li key={type.key} className="border-b border-border">
                  <button
                    type="button"
                    onClick={() => onType(type.key)}
                    className="flex w-full items-center gap-3 py-2.5 text-start hover:bg-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-un-blue"
                  >
                    <span className="min-w-0 flex-1">
                      <span
                        className={`${typography.body} block truncate`}
                        title={type.official}
                      >
                        {type.name}
                      </span>
                      <span className={`${typography.caption} block`}>
                        {cell.lines.length}{" "}
                        {cell.lines.length === 1 ? "line" : "lines"}
                        {shareOfPlan(cell.agg) && ` · ${shareOfPlan(cell.agg)}`}
                      </span>
                    </span>
                    <span className={`${typography.numeric} text-end`}>
                      <span className="font-semibold">
                        {cell.agg.actualLines
                          ? formatQuantity(cell.agg.actual)
                          : "–"}
                      </span>{" "}
                      <span className={typography.caption}>{type.unit}</span>
                    </span>
                    <ChevronRight
                      aria-hidden
                      className="size-4 shrink-0 text-muted-foreground"
                    />
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className={typography.meta}>
            No numerical output of a standard type.
          </p>
        )}
      </section>
      {office.unsummed.length > 0 && (
        <section aria-labelledby="d2-unsummed">
          <h3 id="d2-unsummed" className={`${typography.subTitle} mb-1`}>
            Other numerical lines ({office.unsummed.length})
          </h3>
          <p className={`${typography.caption} mb-2`}>
            Not added up: no standard output type or unit.
          </p>
          <Paged
            items={office.unsummed}
            noun="lines"
            render={(item) => <LineItem key={item.id} item={item} showUnit />}
          />
        </section>
      )}
      <section aria-labelledby="d2-narrative">
        <h3 id="d2-narrative" className={`${typography.subTitle} mb-2`}>
          Narrative deliverables ({office.narrative.length})
        </h3>
        {office.narrative.length ? (
          <Paged
            items={office.narrative}
            noun="deliverables"
            render={(item) => <NarrativeItem key={item.id} item={item} />}
          />
        ) : (
          <p className={typography.meta}>None reported.</p>
        )}
      </section>
    </>
  );
}
