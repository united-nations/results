"use client";

import { useState, type ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import {
  ActionPill,
  areaColor,
  areaShortName,
  areaStyle,
  SidePanel,
} from "@/components/look";
import { PanelSection, PanelSections } from "@/components/look/PanelKit";
import { cn } from "@/lib/utils";
import type { SecretariatContext } from "@/lib/secretariat-context";
import {
  aggregate2025,
  formatQuantity,
  isOffice,
  narrativeBody,
  observed,
  outputName,
  periods,
  sumPeriod,
  type Deliverable,
  delivery2025,
} from "./data";
import { officeLabel, officeLongName } from "./filter";
import styles from "./kit.module.css";

export { styles as kit };

export const formatCount = new Intl.NumberFormat("en").format;

/** A figure for display: whole numbers from 1,000 up (13,918, not
 * 13,917.5); panels keep the decimals (formatQuantity). */
export function formatDisplay(value: number) {
  return value >= 100 ? formatCount(Math.round(value)) : formatQuantity(value);
}

/** "1 line", "2 lines". */
export function plural(count: number, one: string, many = `${one}s`) {
  return `${formatCount(count)} ${count === 1 ? one : many}`;
}

/** "publications", "three-hour meetings", "thousand words". */
export function unitWord(unit: string) {
  if (/^thousands of words$/i.test(unit)) return "thousand words";
  return unit.replace(/^number of /i, "");
}

export function Loading({
  failed,
  retry,
}: {
  failed?: boolean;
  retry: () => void;
}) {
  return (
    <div className="py-16">
      <p
        role={failed ? "alert" : "status"}
        className="text-2xl font-light text-muted-foreground"
      >
        {failed ? "Deliverables could not be loaded." : "Loading deliverables…"}
      </p>
      {failed && (
        <ActionPill variant="primary" className="mt-4" onClick={retry}>
          Try again
        </ActionPill>
      )}
    </div>
  );
}

/** The side panel of the deliverables views: the site SidePanel (C5) with
 * the identity colour of `priority` when there is one. The body is the
 * panel kit (PanelSections, one question per section) on the type scale
 * of the result panel: 14 for text, 12 for hints and notes. */
export function DeliverablePanel({
  open,
  onOpenChange,
  eyebrow,
  title,
  meta,
  priority,
  context,
  closeLabel = "Close",
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  eyebrow?: ReactNode;
  title: ReactNode;
  meta?: ReactNode;
  /** Area of the panel; none: warm neutral header. */
  priority?: string | null;
  context: SecretariatContext;
  closeLabel?: string;
  children: ReactNode;
}) {
  return (
    <SidePanel
      open={open}
      onOpenChange={onOpenChange}
      eyebrow={eyebrow}
      title={title}
      meta={meta}
      closeLabel={closeLabel}
      color={priority ? areaColor(priority, context) : undefined}
      style={priority ? areaStyle(priority, context) : undefined}
    >
      <div className={styles.panelBody}>
        <PanelSections>{children}</PanelSections>
      </div>
    </SidePanel>
  );
}

/** One section of a deliverable panel: the panel kit's PanelSection, with
 * `heading` as its question, `aside` as its hint and `source` as the `i`
 * mark beside the heading. */
export function PanelBlock({
  heading,
  aside,
  source,
  children,
  className,
}: {
  heading: ReactNode;
  aside?: ReactNode;
  source?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <PanelSection
      question={heading}
      hint={aside}
      source={source}
      className={className}
    >
      <div className={styles.panelBlock}>{children}</div>
    </PanelSection>
  );
}

type Agg = Pick<
  ReturnType<typeof aggregate2025>,
  "rate" | "ratePlanned" | "rateActual" | "rateLines" | "lines"
>;

const percentFormat = new Intl.NumberFormat("en", {
  style: "percent",
  maximumFractionDigits: 0,
}).format;

/** Share of the 2025 plan delivered, ONLY over lines that report both the
 * plan and the actual, with that coverage said in words. The hatched track
 * is the plan; the black tick marks 100 %. Fewer than half the lines
 * comparable: the fill is faded. */
export function PlanMeter({
  agg,
  className,
  short = false,
}: {
  agg: Agg;
  className?: string;
  /** Coverage as "602 of 727 outputs" instead of a sentence. */
  short?: boolean;
}) {
  if (agg.rate === null)
    return (
      <p className={cn(styles.meterText, className)}>
        No deliverable reports both a 2025 plan and a result
      </p>
    );
  const over = agg.rateActual > agg.ratePlanned;
  const fill = over ? 100 : (100 * agg.rateActual) / agg.ratePlanned;
  const plan = over ? (100 * agg.ratePlanned) / agg.rateActual : 100;
  const low = agg.rateLines / agg.lines < 0.5;
  const coverage =
    agg.rateLines === agg.lines
      ? agg.lines === 1
        ? ""
        : short
          ? `all ${formatCount(agg.lines)} deliverables`
          : `all ${formatCount(agg.lines)} deliverables compared`
      : short
        ? `${formatCount(agg.rateLines)} of ${formatCount(agg.lines)} deliverables`
        : `${formatCount(agg.rateLines)} of ${formatCount(agg.lines)} deliverables report plan and result`;
  const label = `${percentFormat(agg.rate)} of the 2025 plan delivered${coverage ? `, ${coverage}` : ""}`;
  return (
    <div
      className={cn(styles.meter, className)}
      data-low={low}
      role="img"
      aria-label={label}
    >
      <div className={styles.meterTrack} aria-hidden>
        <span className={styles.meterFill} style={{ width: `${fill}%` }} />
        <span
          className={styles.meterPlan}
          style={{ insetInlineStart: `${plan}%` }}
        />
      </div>
      <p className={styles.meterText} aria-hidden>
        <strong>{percentFormat(agg.rate)}</strong>
        <span>of plan{coverage ? ` · ${coverage}` : ""}</span>
      </p>
    </div>
  );
}

/** 2025 plan, 2025 actual, 2026 plan and 2027 plan of some lines of ONE
 * output type and unit. Each bar sums the lines that report its period, and
 * says how many those are. */
export function YearBars({ rows }: { rows: Deliverable[] }) {
  const bars = periods.map((period) => ({
    ...period,
    ...sumPeriod(rows, period.year, period.measure),
  }));
  const max = Math.max(1, ...bars.map((bar) => bar.total));
  return (
    <div className={styles.years}>
      {bars.map((bar) => (
        <div
          key={bar.key}
          className={styles.year}
          data-actual={bar.measure === "actual"}
        >
          <div className={styles.yearBarBox} aria-hidden>
            {bar.lines > 0 && (
              <span
                className={styles.yearBar}
                style={{ height: `${Math.max(2, (100 * bar.total) / max)}%` }}
              />
            )}
          </div>
          <span className={styles.yearValue}>
            {bar.lines ? formatQuantity(bar.total) : "–"}
          </span>
          <span className={styles.yearLabel}>
            {bar.measure === "actual" ? (
              <b className="font-semibold text-foreground">Delivered 2025</b>
            ) : (
              `Planned ${bar.year}`
            )}
            {rows.length > 1 && (
              <span className="block">
                {bar.lines === rows.length
                  ? "all deliverables"
                  : `${formatCount(bar.lines)} of ${formatCount(rows.length)} deliverables`}
              </span>
            )}
          </span>
        </div>
      ))}
    </div>
  );
}

/** "45 of 60 publications" with the 2025 actual large. */
export function LineFigure({
  item,
  size = "md",
}: {
  item: Deliverable;
  size?: "md" | "sm";
}) {
  const actual = observed(item, 2025, "actual");
  const plan = observed(item, 2025, "planned");
  const unit = item.unit ? unitWord(item.unit) : "";
  if (actual === null)
    return (
      <p className={styles.figureOf}>
        No 2025 result reported
        {plan !== null && (
          <>
            {" · "}
            <strong>{formatQuantity(plan)}</strong> planned
          </>
        )}
      </p>
    );
  return (
    <p className={styles.figure}>
      <span
        className={styles.figureValue}
        style={size === "sm" ? { fontSize: "1.75rem" } : undefined}
      >
        {formatQuantity(actual)}
      </span>
      <span className={styles.figureOf}>
        {plan !== null ? (
          <>
            of <strong>{formatQuantity(plan)}</strong> planned
          </>
        ) : (
          "delivered"
        )}
        {unit && ` ${unit}`}
      </span>
    </p>
  );
}

/** Card of one line: numbers with a plan meter, or the text of a service. */
export function LineCard({
  item,
  context,
  onOpen,
  showOffice = true,
  showType = true,
}: {
  item: Deliverable;
  context: SecretariatContext;
  onOpen: () => void;
  showOffice?: boolean;
  showType?: boolean;
}) {
  const agg = item.kind === "numeric" ? aggregate2025([item]) : null;
  return (
    <button
      type="button"
      onClick={onOpen}
      className={styles.card}
      style={areaStyle(item.priority, context)}
    >
      <span className={styles.cardMeta}>
        {showOffice && isOffice(item.entity) && <b>{officeLabel(item)}</b>}
        {showOffice && (!showType || !isOffice(item.entity)) && (
          <span>{officeLongName(item)}</span>
        )}
        {showType && (
          <span>
            {item.standardizedSubcategory ? outputName(item) : item.category}
          </span>
        )}
      </span>
      {item.kind === "numeric" ? (
        <>
          <span className={styles.cardTitle}>{item.title}</span>
          <span className={cn(styles.cardFooter, "flex flex-col gap-3")}>
            <LineFigure item={item} />
            {agg && agg.rate !== null && <PlanMeter agg={agg} />}
          </span>
        </>
      ) : (
        <span className={styles.cardText}>
          {capitalize(narrativeBody(item))}
        </span>
      )}
    </button>
  );
}

export function capitalize(text: string) {
  return text ? text[0].toUpperCase() + text.slice(1) : text;
}

/** Source document of a line, as a link. */
export function SourceLink({ item }: { item: Deliverable }) {
  return (
    <a
      href={item.source}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1 font-medium text-un-blue-text underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-un-blue"
    >
      {item.symbol}
      {item.table ? ` · Table ${item.table}` : ""}
      <ArrowUpRight aria-hidden className="size-3.5" />
    </a>
  );
}

/** Panel of one line. */
export function LinePanel({
  item,
  context,
  onClose,
}: {
  item: Deliverable | null;
  context: SecretariatContext;
  onClose: () => void;
}) {
  const notes = item
    ? [...new Set(item.observations.map((entry) => entry.note).filter(Boolean))]
    : [];
  return (
    <DeliverablePanel
      open={item !== null}
      onOpenChange={(open) => !open && onClose()}
      priority={item?.priority}
      context={context}
      eyebrow={item && areaShortName(item.priority, context)}
      title={
        item
          ? item.kind === "numeric"
            ? item.title
            : item.standardizedSubcategory
              ? outputName(item)
              : "Service"
          : ""
      }
      meta={
        item && (
          <>
            <b className="font-semibold">{officeLabel(item)}</b>
            {officeLongName(item) !== officeLabel(item) &&
              ` · ${officeLongName(item)}`}
          </>
        )
      }
    >
      {item && item.kind === "numeric" && (
        <PanelBlock heading="What was planned and delivered?">
          <LineFigure item={item} />
          {aggregate2025([item]).rate !== null && (
            <PlanMeter agg={aggregate2025([item])} />
          )}
          <YearBars rows={[item]} />
        </PanelBlock>
      )}
      {item && item.kind === "narrative" && (
        <PanelBlock heading="What was delivered?">
          <ul className={styles.panelList}>
            {narrativeBody(item)
              .split(";")
              .map((part) => part.trim().replace(/^and\s+/, ""))
              .filter(Boolean)
              .map((part, index) => (
                <li key={index}>{capitalize(part)}</li>
              ))}
          </ul>
        </PanelBlock>
      )}
      {item && (
        <PanelBlock heading="Where is it in the budget?">
          <dl className={styles.facts}>
            <Fact term="Type">
              {item.standardizedSubcategory
                ? outputName(item)
                : "No standard type"}
              <span className="block text-muted-foreground">
                {item.categoryCode}. {item.category}
              </span>
            </Fact>
            <Fact term="Programme">
              {item.subprogramme?.name ?? item.programme}
              {item.component && (
                <span className="block text-muted-foreground">
                  {item.component}
                </span>
              )}
            </Fact>
            <Fact term="Budget section">
              Section {item.budgetSection.number}. {item.budgetSection.name}
            </Fact>
            <Fact term="Source">
              <SourceLink item={item} />
              {item.attribution === "source-unit" && (
                <span className="block text-muted-foreground">
                  Shown under the budget line as printed in the source.
                </span>
              )}
            </Fact>
            {notes.length > 0 && (
              <Fact term="Notes in the source">
                {notes.map((note) => (
                  <span key={note} className="block">
                    {note}
                  </span>
                ))}
              </Fact>
            )}
          </dl>
        </PanelBlock>
      )}
    </DeliverablePanel>
  );
}

/** A label and its value on one line, as "Where" and "Programme" in the
 * result panel. */
export function Fact({
  term,
  children,
}: {
  term: string;
  children: ReactNode;
}) {
  return (
    <div className={styles.fact}>
      <dt>{term}</dt> <dd>{children}</dd>
    </div>
  );
}

/** "Show 12 more" / "Show all 40" for a paged list. */
export function MoreButton({
  shown,
  total,
  page,
  onMore,
  noun,
  className,
}: {
  shown: number;
  total: number;
  page: number;
  onMore: () => void;
  noun: string;
  className?: string;
}) {
  if (shown >= total) return null;
  const rest = total - shown;
  return (
    <ActionPill variant="secondary" className={className} onClick={onMore}>
      {rest <= page * 2
        ? `Show all ${formatCount(total)} ${noun}`
        : `Show ${page} more ${noun}`}
    </ActionPill>
  );
}

/** Offices of some lines of ONE output type and unit, ranked by their 2025
 * result (all their lines that report one), each bar in its area colour,
 * with the share of plan over the lines that report both. */
export function OfficeBars({
  rows,
  context,
  pageSize = 10,
}: {
  rows: Deliverable[];
  context: SecretariatContext;
  pageSize?: number;
}) {
  const [shown, setShown] = useState(pageSize);
  const units = [...Map.groupBy(rows, (row) => row.entity.id).values()]
    .map((items) => ({ first: items[0], agg: aggregate2025(items) }))
    .sort(
      (a, b) =>
        Number(!a.agg.actualLines) - Number(!b.agg.actualLines) ||
        b.agg.actual - a.agg.actual,
    );
  const max = Math.max(1, ...units.map((unit) => unit.agg.actual));
  return (
    <>
      <ul className="flex flex-col gap-3.5">
        {units.slice(0, shown).map(({ first, agg }) => (
          <li
            key={first.entity.id}
            style={areaStyle(first.priority, context)}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-1.5"
          >
            <span className="min-w-0 truncate text-(length:--panel-body)">
              {isOffice(first.entity) && (
                <b className="me-1.5 font-semibold text-(--area-ink)">
                  {officeLabel(first)}
                </b>
              )}
              <span className="text-muted-foreground">
                {officeLongName(first)}
              </span>
            </span>
            <span className="text-end text-(length:--panel-body) font-semibold tabular-nums">
              {agg.actualLines ? formatQuantity(agg.actual) : "–"}
              {agg.rate !== null && (
                <span className="ms-2 text-(length:--panel-meta) font-normal text-muted-foreground">
                  {percentFormat(agg.rate)} of plan
                  {agg.rateLines < agg.lines && "*"}
                </span>
              )}
            </span>
            <span
              aria-hidden
              className="col-span-2 h-2 overflow-hidden rounded-full bg-un-black/5"
            >
              <span
                className="block h-full rounded-full bg-(--area-strong,var(--data-ink))"
                style={{ width: `${(100 * agg.actual) / max}%` }}
              />
            </span>
          </li>
        ))}
      </ul>
      {units.some(
        (unit) => unit.agg.rate !== null && unit.agg.rateLines < unit.agg.lines,
      ) && (
        <p className="text-(length:--panel-meta) text-muted-foreground">
          * Share of plan over the deliverables of that office that report both
          the plan and the result.
        </p>
      )}
      <MoreButton
        shown={shown}
        total={units.length}
        page={pageSize}
        noun="offices"
        onMore={() => setShown(shown + pageSize * 2)}
        className="self-start"
      />
    </>
  );
}

/** Compact rows of numerical lines: title, office, delivered of planned. */
export function LineRows({
  rows,
  pageSize = 15,
  showOffice = true,
  showUnit = false,
}: {
  rows: Deliverable[];
  pageSize?: number;
  showOffice?: boolean;
  showUnit?: boolean;
}) {
  const [shown, setShown] = useState(pageSize);
  return (
    <>
      <ul className={styles.rowList}>
        {rows.slice(0, shown).map((item) => {
          const actual = observed(item, 2025, "actual");
          const plan = observed(item, 2025, "planned");
          return (
            <li key={item.id} className={styles.row}>
              <span className="min-w-0">
                <span className="line-clamp-2 text-(length:--panel-body) leading-(--panel-body-leading)">
                  {item.title}
                </span>
                <span className="mt-0.5 block truncate text-(length:--panel-meta) text-muted-foreground">
                  {showOffice && officeLabel(item)}
                  {showOffice && showUnit && " · "}
                  {showUnit &&
                    (item.unit ? unitWord(item.unit) : "unit not stated")}
                </span>
              </span>
              <span className="text-end text-(length:--panel-body) whitespace-nowrap tabular-nums">
                <b className="font-semibold">
                  {actual === null ? "–" : formatQuantity(actual)}
                </b>
                <span className="text-muted-foreground">
                  {" "}
                  of {plan === null ? "–" : formatQuantity(plan)}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
      <MoreButton
        shown={shown}
        total={rows.length}
        page={pageSize}
        noun="deliverables"
        onMore={() => setShown(shown + pageSize * 2)}
        className="self-start"
      />
    </>
  );
}

/** Texts of services, one block per office. */
export function NarrativeRows({
  rows,
  context,
  pageSize = 8,
}: {
  rows: Deliverable[];
  context: SecretariatContext;
  pageSize?: number;
}) {
  const [shown, setShown] = useState(pageSize);
  const groups = [...Map.groupBy(rows, (row) => row.entity.id).values()];
  return (
    <>
      <ul className="flex flex-col gap-5">
        {groups.slice(0, shown).map((items) => (
          <li
            key={items[0].entity.id}
            style={areaStyle(items[0].priority, context)}
          >
            <p className="mb-1.5 truncate text-(length:--panel-meta)">
              {isOffice(items[0].entity) && (
                <b className="me-1.5 font-semibold text-(--area-ink)">
                  {officeLabel(items[0])}
                </b>
              )}
              <span className="text-muted-foreground">
                {officeLongName(items[0])}
              </span>
            </p>
            <ul className="flex flex-col gap-1.5 text-(length:--panel-body) leading-(--panel-body-leading)">
              {items.map((item) => (
                <li key={item.id}>{capitalize(narrativeBody(item))}</li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      <MoreButton
        shown={shown}
        total={groups.length}
        page={pageSize}
        noun="offices"
        onMore={() => setShown(shown + pageSize * 2)}
        className="self-start"
      />
    </>
  );
}

/** How the output totals relate, the same line in d1 and d4: "3,019 have a
 * number; 2,405 report both plan and result". */
export function countsLine(rows: Deliverable[]) {
  const numeric = rows.filter((row) => row.kind === "numeric");
  const both = delivery2025(numeric).lines;
  return `${formatCount(numeric.length)} ${numeric.length === 1 ? "has" : "have"} a number; ${formatCount(both)} ${both === 1 ? "reports" : "report"} both plan and result`;
}
