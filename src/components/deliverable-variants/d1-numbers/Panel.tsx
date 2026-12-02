"use client";

import { categoryTitles } from "../shared/filter";
import type { SecretariatContext } from "@/lib/secretariat-context";
import { formatQuantity, observed } from "../shared/data";
import {
  DeliverablePanel,
  LineRows,
  NarrativeRows,
  OfficeBars,
  PanelBlock,
  PlanMeter,
  YearBars,
  formatCount,
  plural,
} from "../shared/kit";
import type { NarrativeType, NumericType, Section } from "./model";

export type PanelSubject =
  | { kind: "type"; type: NumericType | NarrativeType; section: Section }
  | { kind: "unsummed"; section: Section };

function NumericBody({
  type,
  context,
}: {
  type: NumericType;
  context: SecretariatContext;
}) {
  const { agg } = type;
  const sorted = [...type.rows].sort(
    (a, b) =>
      (observed(b, 2025, "actual") ?? -1) - (observed(a, 2025, "actual") ?? -1),
  );
  return (
    <>
      <PanelBlock heading="Delivered in 2025">
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-[3.5rem] leading-none font-light tracking-[-0.02em] tabular-nums">
            {agg.actualLines ? formatQuantity(agg.actual) : "–"}
          </span>
          <span className="text-lg text-muted-foreground">{type.unit}</span>
        </p>
        <p className="text-sm text-muted-foreground">
          Sum of the {formatCount(agg.actualLines)} of{" "}
          {plural(agg.lines, "output")} that report a 2025 result.
        </p>
        <PlanMeter agg={agg} />
        <YearBars rows={type.rows} />
      </PanelBlock>
      <PanelBlock
        heading="Who delivers it"
        aside={plural(type.offices + type.units, "office")}
      >
        <OfficeBars rows={type.rows} context={context} />
      </PanelBlock>
      <PanelBlock heading="Outputs" aside="delivered of planned, 2025">
        <LineRows rows={sorted} />
      </PanelBlock>
    </>
  );
}

export function OutputPanel({
  subject,
  onClose,
  context,
}: {
  subject: PanelSubject | null;
  onClose: () => void;
  context: SecretariatContext;
}) {
  const type = subject?.kind === "type" ? subject.type : null;
  // One area colour when one area delivers all of it.
  const areas = new Set(
    (type?.rows ?? subject?.section.unsummed ?? []).map((row) => row.priority),
  );
  const priority = areas.size === 1 ? [...areas][0] : null;
  return (
    <DeliverablePanel
      open={subject !== null}
      onOpenChange={(open) => !open && onClose()}
      priority={priority}
      context={context}
      eyebrow={
        subject &&
        `${subject.section.code} · ${categoryTitles[subject.section.code] ?? subject.section.title}`
      }
      title={type ? type.name : "Other counted outputs"}
      meta={
        type
          ? type.official !== type.name && type.official
          : "Outputs without a standard type or unit. They are listed, never added up."
      }
    >
      {type?.kind === "numeric" && (
        <NumericBody type={type} context={context} />
      )}
      {type?.kind === "narrative" && (
        <PanelBlock
          heading="What offices list"
          aside={plural(type.offices + type.units, "office")}
        >
          <NarrativeRows rows={type.rows} context={context} />
        </PanelBlock>
      )}
      {subject?.kind === "unsummed" && (
        <PanelBlock heading="Outputs" aside="delivered of planned, 2025">
          <LineRows rows={subject.section.unsummed} showUnit />
        </PanelBlock>
      )}
    </DeliverablePanel>
  );
}
