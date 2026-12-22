"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PillToggle } from "@/components/look";
import { BudgetOverviewSidebar } from "@/components/BudgetOverviewSidebar";
import {
  formatMoneyOn,
  moneySplit,
  officeTotal,
} from "@/components/variants/shared/money";
import type { SecretariatBudget } from "@/lib/secretariat-budget";
import type { SecretariatContext } from "@/lib/secretariat-context";
import {
  aggregate2025,
  isOffice,
  narrativeBody,
  observed,
  outputName,
  quantityKey,
  subcategoryName,
  unitLabel,
  type Deliverable,
} from "./data";
import {
  LineRows,
  PanelBlock,
  PlanMeter,
  capitalize,
  formatCount,
  formatDisplay,
  kit,
  plural,
} from "./kit";

export type OutputGroup = {
  key: string;
  name: string;
  unit: string;
  rows: Deliverable[];
  agg: ReturnType<typeof aggregate2025>;
};

/** Output types of some lines that add up (one subcategory AND unit), most
 * lines first. */
export function outputGroups(rows: Deliverable[]): OutputGroup[] {
  return [
    ...Map.groupBy(
      rows.filter((row) => quantityKey(row)),
      (row) => quantityKey(row)!,
    ),
  ]
    .map(([key, items]) => ({
      key,
      name: outputName(items[0]).replace(/\s*\([^)]*\)$/, ""),
      unit: unitLabel(items[0].unit),
      rows: items,
      agg: aggregate2025(items),
    }))
    .sort(
      (a, b) =>
        Number(!a.agg.actualLines) - Number(!b.agg.actualLines) ||
        b.rows.length - a.rows.length ||
        a.name.localeCompare(b.name),
    );
}

function MoneyLine({
  budget,
  first,
}: {
  budget: SecretariatBudget;
  first: Deliverable;
}) {
  if (!isOffice(first.entity)) return null;
  const money = officeTotal(budget, first.entity.id);
  const text = formatMoneyOn(money);
  if (!money || !text) return null;
  const split = moneySplit(money);
  return (
    <PanelBlock heading="Money">
      <p className="flex flex-wrap items-baseline gap-x-2">
        <span className="text-[2.25rem] leading-none font-light tracking-[-0.02em] tabular-nums">
          {text}
        </span>
        <span className="text-[15px] text-muted-foreground">
          expenditure in 2025
        </span>
      </p>
      <p className="text-sm text-muted-foreground">
        Whole entity: all its budget lines and funding sources.
        {split && ` ${split}.`} The Results views count only the programmes with
        results, so they can show less for the same entity.
      </p>
    </PanelBlock>
  );
}

function TypeTile({
  group,
  onOpen,
}: {
  group: OutputGroup;
  onOpen?: () => void;
}) {
  const content = (
    <>
      <span className="text-[15px] leading-snug font-semibold text-pretty">
        {group.name}
      </span>
      <span className="flex flex-wrap items-baseline gap-x-1.5">
        <span className="text-[2rem] leading-none font-light tracking-[-0.02em] tabular-nums">
          {group.agg.actualLines ? formatDisplay(group.agg.actual) : "–"}
        </span>
        <span className="text-sm text-muted-foreground">{group.unit}</span>
      </span>
      <PlanMeter agg={group.agg} short className="mt-auto" />
    </>
  );
  const className =
    "flex h-full w-full flex-col gap-3 rounded-xl bg-[#f7f5f1] p-4 text-start";
  return onOpen ? (
    <button
      type="button"
      onClick={onOpen}
      className={`${className} transition-colors hover:bg-(--area-tint) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-un-blue`}
    >
      {content}
    </button>
  ) : (
    <div className={className}>{content}</div>
  );
}

/** Deliverables described in words, one block per type. Each text under
 * the name of its subprogramme, when there are more than one. */
export function WordsBlocks({ rows }: { rows: Deliverable[] }) {
  const several = new Set(rows.map((row) => row.subprogramme?.id)).size > 1;
  return [
    ...Map.groupBy(
      rows,
      (row) => `${row.categoryCode}|${row.standardizedSubcategory ?? ""}`,
    ),
  ].map(([key, items]) => (
    <PanelBlock
      key={key}
      heading={
        items[0].standardizedSubcategory
          ? subcategoryName(items[0].standardizedSubcategory)
          : "Other"
      }
    >
      <ul className="flex flex-col gap-3 text-[15px] leading-relaxed font-light">
        {items.map((item) => (
          <li key={item.id}>
            {several && (
              <span className="block text-[13px] leading-snug font-normal text-muted-foreground">
                {item.subprogramme?.name ?? "The whole entity"}
              </span>
            )}
            {capitalize(narrativeBody(item))}
          </li>
        ))}
      </ul>
    </PanelBlock>
  ));
}

/** What one office (or budget unit) delivered: money, counted outputs as
 * tiles, its lines, and its services in words. */
export function OfficeBody({
  rows,
  context,
  budget,
  onType,
  note,
}: {
  rows: Deliverable[];
  context: SecretariatContext;
  budget: SecretariatBudget;
  /** Open one output type of this office (the matrix cell). */
  onType?: (key: string) => void;
  note?: ReactNode;
}) {
  const numeric = rows.filter((row) => row.kind === "numeric");
  const words = rows.filter((row) => row.kind === "narrative");
  const [tab, setTab] = useState<"numbers" | "words">(
    numeric.length ? "numbers" : "words",
  );
  const groups = outputGroups(rows);
  const first = rows[0];
  const ordered = [...numeric].sort(
    (a, b) =>
      Number(!quantityKey(a)) - Number(!quantityKey(b)) ||
      (quantityKey(a) ?? "").localeCompare(quantityKey(b) ?? "") ||
      (observed(b, 2025, "actual") ?? -1) - (observed(a, 2025, "actual") ?? -1),
  );
  const known = context.entities[first.entity.id] && isOffice(first.entity);
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[15px]">
        {known && (
          <BudgetOverviewSidebar
            entityId={first.entity.id}
            title={first.entity.name}
            trigger={
              <button
                type="button"
                className="inline-flex items-center gap-1 font-medium text-un-blue-text underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-un-blue"
              >
                About this entity
                <ArrowRight aria-hidden className="size-4" />
              </button>
            }
          />
        )}
        <Link
          href={
            known
              ? `/secretariat/results/?by=entity:${encodeURIComponent(first.entity.id.toLowerCase())}`
              : "/secretariat/results/"
          }
          className="inline-flex items-center gap-1 font-medium text-un-blue-text underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-un-blue"
        >
          Results
          <ArrowRight aria-hidden className="size-4" />
        </Link>
      </div>
      {note}
      <MoneyLine budget={budget} first={first} />
      {numeric.length > 0 && words.length > 0 && (
        <PillToggle
          label="Show"
          value={tab}
          onChange={setTab}
          className="self-start"
          options={[
            {
              value: "numbers",
              label: `Counted · ${formatCount(numeric.length)}`,
            },
            {
              value: "words",
              label: `In words · ${formatCount(words.length)}`,
            },
          ]}
        />
      )}
      {tab === "numbers" && numeric.length > 0 && (
        <>
          {groups.length > 0 && (
            <PanelBlock heading="Delivered in 2025">
              <ul className="grid gap-3 sm:grid-cols-2">
                {groups.map((group) => (
                  <li key={group.key} className="min-w-0">
                    <TypeTile
                      group={group}
                      onOpen={onType && (() => onType(group.key))}
                    />
                  </li>
                ))}
              </ul>
            </PanelBlock>
          )}
          <PanelBlock
            heading="Deliverables"
            aside={`${plural(numeric.length, "deliverable")} · delivered of planned`}
          >
            <LineRows rows={ordered} showOffice={false} showUnit />
          </PanelBlock>
        </>
      )}
      {tab === "words" && <WordsBlocks rows={words} />}
      <p className={`${kit.meterText}`}>
        Shares of plan compare only deliverables that report both the 2025 plan
        and the result.
      </p>
    </>
  );
}
