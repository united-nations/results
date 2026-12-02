"use client";

import { ArrowRight } from "lucide-react";
import { areaShortName } from "@/components/look";
import type { SecretariatBudget } from "@/lib/secretariat-budget";
import type { SecretariatContext } from "@/lib/secretariat-context";
import { formatQuantity, observed } from "../shared/data";
import {
  DeliverablePanel,
  LineRows,
  PanelBlock,
  PlanMeter,
  YearBars,
  formatCount,
  plural,
} from "../shared/kit";
import { OfficeBody } from "../shared/OfficeBody";
import type { Cell, Office, OutputType } from "./model";

/** "rate over 12 of 33 outputs" — the outputs that report both plan and
 * result. */
export function rateCoverage(agg: Cell["agg"]) {
  if (agg.lines === 1) return "the one output reports plan and result";
  if (agg.rateLines === agg.lines) return `rate over all ${agg.lines} outputs`;
  return `rate over ${agg.rateLines} of ${agg.lines} outputs`;
}

export type Selection =
  | { kind: "cell"; office: string; type: string }
  | { kind: "office"; office: string }
  | null;

/** The panel of a cell (one office, one output type) or of one office. */
export function MatrixPanel({
  office,
  type,
  cell,
  budget,
  context,
  onSelect,
}: {
  office: Office | undefined;
  type: OutputType | undefined;
  cell: Cell | undefined;
  budget: SecretariatBudget;
  context: SecretariatContext;
  onSelect: (selection: Selection) => void;
}) {
  const rows = office
    ? [
        ...[...office.cells.values()].flatMap((entry) => entry.lines),
        ...office.unsummed,
        ...office.narrative,
      ]
    : [];
  const sorted = cell
    ? [...cell.lines].sort(
        (a, b) =>
          (observed(b, 2025, "actual") ?? -1) -
          (observed(a, 2025, "actual") ?? -1),
      )
    : [];
  return (
    <DeliverablePanel
      open={Boolean(office)}
      onOpenChange={(open) => !open && onSelect(null)}
      priority={office?.priority}
      context={context}
      eyebrow={
        office &&
        (office.office
          ? `${office.label} · ${areaShortName(office.priority, context)}`
          : "Other work · budget line")
      }
      title={type && cell ? type.name : office?.shortName}
      meta={
        office &&
        (type && cell ? (
          <button
            type="button"
            onClick={() => onSelect({ kind: "office", office: office.id })}
            className="inline-flex items-center gap-1 font-medium text-(--area-ink) underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-un-blue"
          >
            All outputs of {office.office ? office.label : "this unit"}
            <ArrowRight aria-hidden className="size-4" />
          </button>
        ) : (
          office.name !== office.shortName && office.name
        ))
      }
    >
      {office && type && cell && (
        <>
          <PanelBlock heading="Delivered in 2025">
            <p className="flex flex-wrap items-baseline gap-x-2">
              <span className="text-[3.5rem] leading-none font-light tracking-[-0.02em] tabular-nums">
                {cell.agg.actualLines ? formatQuantity(cell.agg.actual) : "–"}
              </span>
              <span className="text-lg text-muted-foreground">{type.unit}</span>
            </p>
            {cell.agg.actualLines < cell.agg.lines && (
              <p className="text-sm text-muted-foreground">
                Sum of the {formatCount(cell.agg.actualLines)} of{" "}
                {plural(cell.agg.lines, "output")} that report a 2025 result.
              </p>
            )}
            <PlanMeter agg={cell.agg} />
            <YearBars rows={cell.lines} />
          </PanelBlock>
          <PanelBlock heading="Outputs" aside="delivered of planned, 2025">
            <LineRows rows={sorted} showOffice={false} />
          </PanelBlock>
        </>
      )}
      {office && !(type && cell) && (
        <OfficeBody
          key={office.id}
          rows={rows}
          context={context}
          budget={budget}
          onType={(key) =>
            onSelect({ kind: "cell", office: office.id, type: key })
          }
        />
      )}
    </DeliverablePanel>
  );
}
