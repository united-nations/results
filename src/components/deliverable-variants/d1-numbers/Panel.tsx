"use client";

import { useMemo, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import * as Popover from "@radix-ui/react-popover";
import { Info } from "lucide-react";
import { ExternalLink } from "@un-eosg/ui/components/external-link";
import { typography } from "@un-eosg/ui/typography";
import { SidecarContent } from "@/components/SidecarContent";
import { withBasePath } from "@/lib/paths";
import {
  aggregate2025,
  formatQuantity,
  isOffice,
  observed,
  reportingUnitName,
  unitLabel,
  type Deliverable,
} from "../shared/data";
import {
  narrativeParts,
  officeName,
  shareOfPlan,
  type Aggregate,
  type NarrativeType,
  type NumericType,
  type Section,
} from "./model";

export const focusRing =
  "focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-un-blue";

const pageSize = 20;

/** Offices by acronym and short name; other budget units with their budget
 * section, so they do not read as offices. */
export function unitName(
  item: Pick<Deliverable, "entity" | "budgetSection" | "symbol">,
) {
  return isOffice(item.entity)
    ? officeName(item.entity)
    : reportingUnitName(item);
}

/** Next page size: the rest when 40 or fewer remain. */
function nextPage(shown: number, total: number) {
  const remaining = total - shown;
  return remaining <= 2 * pageSize ? remaining : pageSize;
}

export type PanelSubject =
  | { kind: "type"; type: NumericType | NarrativeType }
  | { kind: "unsummed"; section: Section };

export function ShowMore({
  shown,
  total,
  onMore,
  noun,
}: {
  shown: number;
  total: number;
  onMore: () => void;
  noun: string;
}) {
  if (shown >= total) return null;
  return (
    <p className={`${typography.caption} mt-3`}>
      Showing {shown} of {total} {noun} ·{" "}
      <button
        type="button"
        onClick={onMore}
        className={`rounded-sm font-medium text-un-blue-text underline-offset-2 hover:underline ${focusRing}`}
      >
        {nextPage(shown, total) === total - shown
          ? `Show all ${total}`
          : `Show ${pageSize} more`}
      </button>
    </p>
  );
}

export function SourceInfo({ item }: { item: Deliverable }) {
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
            <p key={note} className="mt-1">
              {note}
            </p>
          ))}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

function value(item: Deliverable, year: number, measure: string) {
  const entry = observed(item, year, measure);
  return entry === null ? "–" : formatQuantity(entry);
}

/** One numerical line: title, office, 2025 actual / planned, source. */
function LineRow({ item, showUnit }: { item: Deliverable; showUnit: boolean }) {
  const office = unitName(item);
  return (
    <li className="flex items-center gap-3 border-b border-border py-2 last:border-b-0">
      <div className="min-w-0 flex-1">
        <p
          className={`${typography.body} line-clamp-2 sm:line-clamp-none sm:truncate`}
          title={item.title}
        >
          {item.title}
        </p>
        <p className={`${typography.caption} truncate`} title={office}>
          {office}
          {showUnit
            ? ` · ${item.unit ? unitLabel(item.unit) : "unit not stated"}`
            : ""}
        </p>
      </div>
      <p className={`${typography.numeric} shrink-0 text-end`}>
        <span className="font-semibold">{value(item, 2025, "actual")}</span>
        <span className="text-muted-foreground">
          {" / "}
          {value(item, 2025, "planned")}
        </span>
      </p>
      <SourceInfo item={item} />
    </li>
  );
}

function LineList({
  rows,
  showUnit,
}: {
  rows: Deliverable[];
  showUnit: boolean;
}) {
  const [shown, setShown] = useState(pageSize);
  const total = rows.length;
  const sorted = useMemo(
    () =>
      [...rows].sort(
        (a, b) =>
          (observed(b, 2025, "actual") ?? -1) -
          (observed(a, 2025, "actual") ?? -1),
      ),
    [rows],
  );
  return (
    <section aria-label="Lines">
      <div className="sticky top-0 z-10 flex items-end justify-between gap-3 border-b border-border bg-background py-2">
        <h3 className={typography.subTitle}>Lines ({rows.length})</h3>
        <p className={`${typography.caption} me-11`}>2025 actual / planned</p>
      </div>
      <ul>
        {sorted.slice(0, shown).map((item) => (
          <LineRow key={item.id} item={item} showUnit={showUnit} />
        ))}
      </ul>
      <ShowMore
        shown={Math.min(shown, rows.length)}
        total={rows.length}
        noun="lines"
        onMore={() => setShown((count) => count + nextPage(count, total))}
      />
    </section>
  );
}

type UnitTotal = {
  id: string;
  label: string;
  office: boolean;
  agg: Aggregate;
};

/** Offices ranked by 2025 actual (all lines that report one), each with its
 * share of plan over the lines that report both; other budget units after
 * them. No plan figure stands next to an actual of other lines. */
function Offices({ type }: { type: NumericType }) {
  const [shown, setShown] = useState(10);
  const units = useMemo(
    () =>
      [...Map.groupBy(type.rows, (row) => row.entity.id).values()]
        .map((rows): UnitTotal => ({
          id: rows[0].entity.id,
          label: unitName(rows[0]),
          office: isOffice(rows[0].entity),
          agg: aggregate2025(rows),
        }))
        .sort(
          (a, b) =>
            Number(!a.office) - Number(!b.office) ||
            Number(!a.agg.actualLines) - Number(!b.agg.actualLines) ||
            b.agg.actual - a.agg.actual,
        ),
    [type.rows],
  );
  const offices = units.filter((unit) => unit.office);
  const others = units.filter((unit) => !unit.office);
  const total = offices.length;
  const maximum = Math.max(1, ...units.map((unit) => unit.agg.actual));
  const row = (unit: UnitTotal) => {
    const { agg } = unit;
    const figure = agg.actualLines ? formatQuantity(agg.actual) : "–";
    const share = shareOfPlan(agg);
    return (
      <li
        key={unit.id}
        className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 sm:grid-cols-[minmax(0,18rem)_minmax(0,1fr)_auto] sm:items-center"
      >
        <div className="min-w-0">
          <p className={`${typography.body} truncate`} title={unit.label}>
            {unit.label}
          </p>
          <p
            className={`${typography.caption} truncate ${share.low ? "italic opacity-80" : ""}`}
            title={
              share.low
                ? `${share.text}. Fewer than half of the lines report both plan and actual.`
                : `${share.text}, on lines that report both plan and actual`
            }
          >
            {share.text}
          </p>
        </div>
        <div
          aria-hidden="true"
          className="relative col-span-2 row-start-2 mt-1 h-2.5 sm:col-span-1 sm:row-start-auto sm:mt-0"
        >
          <span
            className={`absolute inset-y-0 start-0 rounded-[1px] ${share.low ? "bg-neutral-control" : "bg-foreground"}`}
            style={{ width: `${(100 * agg.actual) / maximum}%` }}
          />
        </div>
        <p
          className={`${typography.numeric} self-start text-end whitespace-nowrap sm:self-center`}
          title={`${unit.label}: ${figure} ${type.unit} in 2025, sum of ${agg.actualLines} of ${agg.lines} lines`}
        >
          <span className="font-semibold">{figure}</span>
        </p>
      </li>
    );
  };
  return (
    <section aria-labelledby="d1-offices">
      <h3 id="d1-offices" className={`${typography.subTitle} mb-1`}>
        Who delivers it
      </h3>
      <p className={`${typography.caption} mb-3`}>
        {total} {total === 1 ? "office" : "offices"} · {type.unit} in 2025,
        largest first; share of plan over each office&apos;s lines that report
        both
      </p>
      <ul className="space-y-3">{offices.slice(0, shown).map(row)}</ul>
      <ShowMore
        shown={Math.min(shown, total)}
        total={total}
        noun="offices"
        onMore={() => setShown((count) => count + nextPage(count, total))}
      />
      {others.length > 0 && (
        <>
          <h4 className={`${typography.label} mt-5 mb-2`}>
            Other budget units
          </h4>
          <ul className="space-y-3">{others.map(row)}</ul>
        </>
      )}
    </section>
  );
}

function NumericBody({ type }: { type: NumericType }) {
  const { agg } = type;
  const share = shareOfPlan(agg);
  return (
    <>
      <section aria-label="Total">
        <p>
          <span className={typography.chartTotal}>
            {agg.actualLines ? formatQuantity(agg.actual) : "–"}
          </span>{" "}
          <span className={typography.meta}>{type.unit} in 2025</span>
        </p>
        <p className={`${typography.meta} mt-1`}>
          Sum of {agg.actualLines} of {agg.lines} lines that report a 2025
          actual
        </p>
        <p
          className={`${typography.meta} mt-1 ${share.low ? "italic" : ""}`}
          title={
            share.low
              ? "Fewer than half of the lines report both plan and actual"
              : undefined
          }
        >
          {agg.rate === null
            ? share.text
            : `${share.text}: ${formatQuantity(agg.rateActual)} delivered of ${formatQuantity(agg.ratePlanned)} planned, on lines that report both`}
          {" · "}
          <a
            href={withBasePath("/secretariat/deliverables/?view=d4-delivery")}
            className={`rounded-sm font-medium text-un-blue-text underline-offset-2 hover:underline ${focusRing}`}
          >
            See lines that fell short
          </a>
        </p>
        <dl
          className={`${typography.caption} mt-3 flex flex-wrap gap-x-4 gap-y-1`}
        >
          {type.bars
            .filter((bar) => !bar.label.startsWith("2025"))
            .map((bar) => (
              <div key={bar.label} className="flex gap-1">
                <dt>{bar.label}</dt>
                <dd className="text-foreground tabular-nums">
                  {bar.lines ? formatQuantity(bar.total) : "–"}
                  <span className="text-muted-foreground">
                    {" "}
                    ({bar.lines} lines)
                  </span>
                </dd>
              </div>
            ))}
        </dl>
      </section>
      <Offices type={type} />
      <LineList rows={type.rows} showUnit={false} />
    </>
  );
}

/** Like the current view: parts split on ";"; one line each, full text on
 * hover (two lines on small screens). */
function NarrativeText({ item }: { item: Deliverable }) {
  const parts = narrativeParts(item);
  if (!parts.length)
    return (
      <p className={`${typography.body} min-w-0 flex-1 text-muted-foreground`}>
        No further detail reported.
      </p>
    );
  return (
    <ul
      className={`${typography.body} min-w-0 flex-1 list-disc ps-4 marker:text-muted-foreground`}
    >
      {parts.map((part, index) => (
        <li key={index} title={part}>
          <span className="line-clamp-2 sm:line-clamp-none sm:block sm:truncate">
            {part}
          </span>
        </li>
      ))}
    </ul>
  );
}

function UnitBlock({ rows }: { rows: Deliverable[] }) {
  return (
    <li className="border-b border-border py-3 last:border-b-0">
      <h4 className={`${typography.label} mb-1`}>{unitName(rows[0])}</h4>
      <ul className="space-y-1">
        {rows.map((item) => (
          <li key={item.id} className="flex items-start gap-2">
            <NarrativeText item={item} />
            <SourceInfo item={item} />
          </li>
        ))}
      </ul>
    </li>
  );
}

/** One block per reporting unit: offices first, other budget units after. */
function NarrativeBody({ type }: { type: NarrativeType }) {
  const [shown, setShown] = useState(pageSize);
  const groups = useMemo(
    () =>
      [...Map.groupBy(type.rows, (row) => row.entity.id).values()].sort(
        (a, b) => unitName(a[0]).localeCompare(unitName(b[0])),
      ),
    [type.rows],
  );
  const offices = groups.filter((rows) => isOffice(rows[0].entity));
  const others = groups.filter((rows) => !isOffice(rows[0].entity));
  const total = offices.length;
  return (
    <section aria-label="Offices">
      <div className="sticky top-0 z-10 border-b border-border bg-background py-2">
        <h3 className={typography.subTitle}>
          {total} {total === 1 ? "office lists" : "offices list"} this
        </h3>
      </div>
      <ul>
        {offices.slice(0, shown).map((rows) => (
          <UnitBlock key={rows[0].entity.id} rows={rows} />
        ))}
      </ul>
      <ShowMore
        shown={Math.min(shown, total)}
        total={total}
        noun="offices"
        onMore={() => setShown((count) => count + nextPage(count, total))}
      />
      {others.length > 0 && (
        <>
          <h3
            className={`${typography.subTitle} mt-6 border-b border-border pb-2`}
          >
            Other budget units
          </h3>
          <ul>
            {others.map((rows) => (
              <UnitBlock key={rows[0].entity.id} rows={rows} />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

export function OutputPanel({
  subject,
  onClose,
}: {
  subject: PanelSubject | null;
  onClose: () => void;
}) {
  return (
    <Dialog.Root
      open={subject !== null}
      onOpenChange={(open) => !open && onClose()}
    >
      {subject?.kind === "type" && (
        <SidecarContent
          key={subject.type.key}
          title={subject.type.name}
          headerMetadata={
            <p className={typography.caption}>
              {[
                subject.type.note,
                subject.type.official !== subject.type.name
                  ? subject.type.official
                  : "",
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          }
          closeLabel="Close"
          onClose={onClose}
        >
          {subject.type.kind === "numeric" ? (
            <NumericBody type={subject.type} />
          ) : (
            <NarrativeBody type={subject.type} />
          )}
        </SidecarContent>
      )}
      {subject?.kind === "unsummed" && (
        <SidecarContent
          key={subject.section.code}
          title="Other numerical lines"
          headerMetadata={
            <p className={typography.caption}>
              {subject.section.title} · without a standard output type or unit,
              so not added up
            </p>
          }
          closeLabel="Close"
          onClose={onClose}
        >
          <LineList rows={subject.section.unsummed} showUnit />
        </SidecarContent>
      )}
    </Dialog.Root>
  );
}
