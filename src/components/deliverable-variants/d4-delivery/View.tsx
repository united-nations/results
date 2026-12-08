"use client";

import { useMemo, useState } from "react";
import {
  areaStyle,
  Chip,
  DisplayTitle,
  Eyebrow,
  PillToggle,
  SortMenu,
  statusColors,
  type StatusKey,
} from "@/components/look";
import { cn } from "@/lib/utils";
import type { SecretariatContext } from "@/lib/secretariat-context";
import type { DeliverableViewProps } from "../types";
import { formatQuantity, quantityKey, useDeliverables } from "../shared/data";
import { useDeliverableFilter } from "../shared/filter";
import {
  countsLine,
  kit,
  LinePanel,
  Loading,
  MoreButton,
  formatCount,
  plural,
} from "../shared/kit";
import { DeliverableSentence } from "../shared/Sentence";
import {
  buildLines,
  compareLines,
  countStatuses,
  diffText,
  statusLabel,
  statusOrder,
  unitText,
  type Line,
  type Mode,
  type SortKey,
  type Status,
} from "./lines";

const firstPage = 6;
const page = 12;

/** The site status palette (look/statusColors) for each status. */
const statusKey: Record<Status, StatusKey> = {
  none: "notDelivered",
  less: "below",
  equal: "met",
  more: "above",
  down: "below",
  same: "words",
  up: "above",
};
const statusColor = Object.fromEntries(
  Object.entries(statusKey).map(([status, key]) => [
    status,
    statusColors[key].color,
  ]),
) as Record<Status, string>;
const statusText = Object.fromEntries(
  Object.entries(statusKey).map(([status, key]) => [
    status,
    statusColors[key].text,
  ]),
) as Record<Status, string>;

/** Whole-number shares of the statuses that add up to 100 (largest
 * remainder), so the headline equals the sum of the bar labels. */
function shares(counts: Record<Status, number>, statuses: Status[]) {
  const total = statuses.reduce((sum, status) => sum + counts[status], 0);
  const result = Object.fromEntries(
    statuses.map((status) => [status, 0]),
  ) as Record<Status, number>;
  if (!total) return result;
  const exact = statuses.map((status) => (100 * counts[status]) / total);
  statuses.forEach((status, index) => {
    result[status] = Math.floor(exact[index]);
  });
  let left = 100 - statuses.reduce((sum, status) => sum + result[status], 0);
  for (const index of exact
    .map((value, index) => index)
    .sort(
      (a, b) =>
        exact[b] - Math.floor(exact[b]) - (exact[a] - Math.floor(exact[a])),
    )) {
    if (left <= 0) break;
    result[statuses[index]]++;
    left--;
  }
  return result;
}

/** Plan on the hatched track, the result as a dot; the segment between them
 * in the status colour. */
function Dumbbell({ line }: { line: Line }) {
  const max = Math.max(line.plan, line.actual) || 1;
  const x = (value: number) => `${(100 * value) / max}%`;
  const from = Math.min(line.plan, line.actual);
  const to = Math.max(line.plan, line.actual);
  const color = statusColor[line.status];
  return (
    <span aria-hidden className="relative block h-4">
      <span className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-un-black/6" />
      <span
        className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full"
        style={{
          left: x(from),
          width: `calc(${x(to)} - ${x(from)})`,
          background: "var(--data-ink-soft)",
        }}
      />
      <span
        className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-foreground bg-white"
        style={{ left: x(line.plan) }}
      />
      <span
        className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white"
        style={{ left: x(line.actual), background: color }}
      />
    </span>
  );
}

function LineCard({
  line,
  mode,
  context,
  onOpen,
}: {
  line: Line;
  mode: Mode;
  context: SecretariatContext;
  onOpen: () => void;
}) {
  const unit = unitText(line.item);
  return (
    <button
      type="button"
      onClick={onOpen}
      className={kit.card}
      style={areaStyle(line.item.priority, context)}
    >
      <span className={kit.cardMeta}>
        <b>{line.isOffice ? line.office : line.office.split(/: | · /)[0]}</b>
        <span>{line.type ?? "No standard output type"}</span>
      </span>
      <span className={kit.cardTitle}>{line.item.title}</span>
      <span className="mt-auto flex flex-col gap-2.5">
        <span className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3">
          <span className="flex min-w-0 flex-wrap items-baseline gap-x-1.5">
            <span className="text-[1.75rem] leading-none font-light tracking-[-0.02em] tabular-nums">
              {formatQuantity(line.actual)}
            </span>
            <span className="text-sm text-muted-foreground">
              {mode === "delivery"
                ? `of ${formatQuantity(line.plan)} planned`
                : `→ ${formatQuantity(line.plan)} planned for 2027`}
              {unit && ` ${unit}`}
            </span>
          </span>
          <span
            className="text-[15px] font-semibold tabular-nums"
            style={{
              color: `color-mix(in oklab, ${statusColor[line.status]} 80%, black)`,
            }}
          >
            {line.diff === 0 && mode === "delivery"
              ? "As planned"
              : diffText(mode, line.diff).replace(" planned for 2027", "")}
          </span>
        </span>
        <Dumbbell line={line} />
      </span>
    </button>
  );
}

/** The share of lines in each status, as one wide bar of segments that
 * also filter the list. */
function StatusBar({
  mode,
  counts,
  total,
  show,
  onShow,
}: {
  mode: Mode;
  counts: Record<Status, number>;
  total: number;
  show: Status | "all";
  onShow: (status: Status | "all") => void;
}) {
  const statuses = statusOrder[mode];
  const share = shares(counts, statuses);
  return (
    <div className="flex flex-col gap-4">
      <div
        className="flex h-14 gap-[3px] overflow-hidden rounded-md"
        role="img"
        aria-label={statuses
          .map((s) => `${statusLabel[s]}: ${counts[s]}`)
          .join(", ")}
      >
        {statuses
          .filter((status) => counts[status] > 0)
          .map((status) => (
            <span
              key={status}
              className={cn(
                "flex min-w-1 items-end overflow-hidden px-3 pb-2 text-sm font-semibold whitespace-nowrap transition-opacity duration-200",
                show !== "all" && show !== status && "opacity-25",
              )}
              style={{
                width: `${(100 * counts[status]) / total}%`,
                background: statusColor[status],
                color: statusText[status],
              }}
            >
              {share[status] >= 6 && `${share[status]}%`}
            </span>
          ))}
      </div>
      <div
        className="-mx-4 flex gap-2 overflow-x-auto [mask-image:linear-gradient(90deg,#000_88%,transparent)] px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:[mask-image:none] sm:px-0 [&>*]:shrink-0"
        role="group"
        aria-label="Show"
      >
        <Chip
          selected={show === "all"}
          count={total}
          onClick={() => onShow("all")}
        >
          All
        </Chip>
        {statuses.map((status) => (
          <Chip
            key={status}
            selected={show === status}
            count={counts[status]}
            onClick={() => onShow(show === status ? "all" : status)}
          >
            <span
              aria-hidden
              className="me-1.5 inline-block size-2.5 rounded-full align-[0.05em]"
              style={{ background: statusColor[status] }}
            />
            {statusLabel[status]}
          </Chip>
        ))}
      </div>
    </div>
  );
}

/** How many outputs delivered what share of their plan, in bands. */
const bands = [
  { label: "0", test: (r: number) => r === 0 },
  { label: "<50%", test: (r: number) => r > 0 && r < 0.5 },
  { label: "50–89%", test: (r: number) => r >= 0.5 && r < 0.9 },
  { label: "90–99%", test: (r: number) => r >= 0.9 && r < 1 },
  { label: "100%", test: (r: number) => r === 1 },
  { label: "101–150%", test: (r: number) => r > 1 && r <= 1.5 },
  { label: ">150%", test: (r: number) => r > 1.5 },
];

function Histogram({ lines }: { lines: Line[] }) {
  const rated = lines.filter((line) => line.plan > 0);
  const counts = bands.map((band) => ({
    ...band,
    count: rated.filter((line) => band.test(line.actual / line.plan)).length,
  }));
  const max = Math.max(1, ...counts.map((band) => band.count));
  const color = (index: number) =>
    index === 0
      ? statusColor.none
      : index < 4
        ? statusColor.less
        : index === 4
          ? statusColor.equal
          : statusColor.more;
  return (
    <figure className="flex flex-col gap-2">
      <div className="grid h-40 grid-cols-7 items-end gap-1.5">
        {counts.map((band, index) => (
          <div
            key={band.label}
            className="flex h-full flex-col items-center justify-end gap-1"
          >
            <span className="text-[13px] font-semibold tabular-nums">
              {formatCount(band.count)}
            </span>
            <span
              className="w-full rounded-t-md"
              style={{
                height: `${Math.max(1, (100 * band.count) / max)}%`,
                background: color(index),
              }}
            />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1.5 border-t border-un-black/15 pt-1.5">
        {counts.map((band) => (
          <span
            key={band.label}
            className="text-center text-[11px] leading-tight text-muted-foreground"
          >
            {band.label}
          </span>
        ))}
      </div>
      <figcaption className="text-[13px] text-muted-foreground">
        Outputs by the share of their 2025 plan they delivered
        {rated.length < lines.length &&
          ` (${formatCount(lines.length - rated.length)} outputs with a plan of 0 left out)`}
      </figcaption>
    </figure>
  );
}

export default function View({ context }: DeliverableViewProps) {
  const { data, failed, retry } = useDeliverables();
  const numeric = useMemo(
    () => data?.records.filter((row) => row.kind === "numeric"),
    [data],
  );
  const filter = useDeliverableFilter(numeric, context);
  const [mode, setMode] = useState<Mode>("delivery");
  const [show, setShow] = useState<Status | "all">("all");
  const [direction, setDirection] = useState<"down" | "up">("down");
  const [shown, setShown] = useState(firstPage);
  const [open, setOpen] = useState<Line | null>(null);

  const lines = useMemo(
    () => buildLines(filter.matches, mode),
    [filter.matches, mode],
  );
  const counts = useMemo(() => countStatuses(lines), [lines]);
  const typeSelected =
    filter.state.type !== null &&
    filter.state.type.includes("|") &&
    new Set(filter.matches.map(quantityKey)).size === 1;
  const sort: SortKey = `${direction}-${typeSelected ? "units" : "share"}`;
  const listed = useMemo(
    () =>
      lines
        .filter((line) => show === "all" || line.status === show)
        .sort(compareLines(sort)),
    [lines, show, sort],
  );
  if (!data) return <Loading failed={failed} retry={retry} />;

  const share = shares(counts, statusOrder[mode]);
  const good =
    mode === "delivery" ? share.equal + share.more : share.same + share.up;
  const reset = () => setShown(firstPage);
  return (
    <section aria-label="Delivery check" className="pt-8 pb-16">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Eyebrow>Delivery check · counted outputs</Eyebrow>
        <PillToggle
          label="Compare"
          value={mode}
          onChange={(next) => {
            setMode(next);
            setShow("all");
            reset();
          }}
          options={[
            { value: "delivery", label: "2025: plan vs delivered" },
            { value: "ahead", label: "2027 plan vs 2025" },
          ]}
        />
      </div>

      <div className="mt-8 grid gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="flex min-w-0 flex-col gap-8">
          <DisplayTitle lead={`${good}%`} size="page" data-page-title="own">
            {" "}
            of {plural(lines.length, "counted output")}{" "}
            {mode === "delivery"
              ? "delivered as planned or more in 2025"
              : "plan the same or more for 2027 than they delivered in 2025"}
          </DisplayTitle>
          <StatusBar
            mode={mode}
            counts={counts}
            total={lines.length}
            show={show}
            onShow={(next) => {
              setShow(next);
              reset();
            }}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          {mode === "delivery" && lines.length > 0 && (
            <Histogram lines={lines} />
          )}
          <p className="text-sm text-muted-foreground">
            {!filter.active
              ? `${formatCount(data.records.length)} outputs planned for 2025: ${countsLine(data.records)}. `
              : `Here: ${countsLine(filter.matches)}. `}
            Only outputs that report both values are compared. Notes in the
            source may explain differences.
          </p>
        </div>
      </div>

      <DeliverableSentence
        variant="compact"
        className="mt-14"
        filter={filter}
        blanks={["type", "office", "area"]}
        lead="Outputs of"
        count={listed.length}
        noun={["output", "outputs"]}
        aside={
          <SortMenu
            label="Order of the outputs"
            align="end"
            value={direction}
            onChange={(next) => {
              setDirection(next);
              reset();
            }}
            options={[
              {
                value: "down",
                label:
                  mode === "delivery" ? "largest shortfall" : "largest cut",
              },
              {
                value: "up",
                label:
                  mode === "delivery" ? "largest excess" : "largest increase",
              },
            ]}
          />
        }
      />
      <p className="mt-4 text-sm text-muted-foreground">
        {typeSelected
          ? "One output type: ordered by the difference in units."
          : "Ordered by the difference as a share of the plan; choose one output type to order by units."}{" "}
        <span className="inline-flex items-center gap-1.5 align-middle">
          <span
            aria-hidden
            className="inline-block size-3 rounded-full border-2 border-foreground bg-white"
          />
          plan
          <span
            aria-hidden
            className="ms-2 inline-block size-3 rounded-full"
            style={{
              background: `linear-gradient(90deg, ${statusColor.less} 50%, ${statusColor.equal} 50%)`,
            }}
          />
          {mode === "delivery" ? "delivered" : "2025 delivered"}, in its status
          colour
        </span>
      </p>

      <ul className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {listed.slice(0, shown).map((line) => (
          <li key={line.item.id} className="min-w-0">
            <LineCard
              line={line}
              mode={mode}
              context={context}
              onOpen={() => setOpen(line)}
            />
          </li>
        ))}
      </ul>
      <MoreButton
        className="mt-8"
        shown={shown}
        total={listed.length}
        page={page}
        noun="outputs"
        onMore={() => setShown(shown + page)}
      />
      {!listed.length && (
        <p className="py-16 text-2xl font-light text-muted-foreground">
          No line matches. Try another office or type.
        </p>
      )}
      <LinePanel
        item={open?.item ?? null}
        context={context}
        onClose={() => setOpen(null)}
      />
    </section>
  );
}
