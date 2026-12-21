"use client";

import { SourceMark } from "@/components/look/PanelKit";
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
  kit,
} from "../shared/kit";
import type { NarrativeType, NumericType, Section } from "./model";

export type PanelSubject =
  | { kind: "type"; type: NumericType | NarrativeType; section: Section }
  | { kind: "unsummed"; section: Section };

/** How offices count (owner, 16 Dec 2026): a publication only by the
 * office that leads it; any other deliverable by every office that works
 * on it, so its sum can count one deliverable more than once. */
function CountingNote({ type }: { type: NumericType }) {
  return (
    <SourceMark label="About this sum">
      {/^publications\b/i.test(type.official)
        ? "Each publication is counted once: only the entity that leads it reports it."
        : "Each entity reports the deliverables that it works on. When several entities work on the same deliverable, for example the same meeting, each of them can report it. Thus this sum can count one deliverable more than once."}
    </SourceMark>
  );
}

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
      <PanelBlock
        heading="How much was delivered in 2025?"
        source={<CountingNote type={type} />}
      >
        <p className={kit.panelFigure}>
          <span>{agg.actualLines ? formatQuantity(agg.actual) : "–"}</span>
          <span>{type.unit}</span>
        </p>
        <p className={kit.panelNote}>
          Sum of the {formatCount(agg.actualLines)} of{" "}
          {plural(agg.lines, "deliverable")} that report a 2025 result.
        </p>
        <PlanMeter agg={agg} />
        <YearBars rows={type.rows} />
      </PanelBlock>
      <PanelBlock
        heading="Which entities deliver it?"
        aside={plural(type.offices + type.units, "entity", "entities")}
      >
        <OfficeBars rows={type.rows} context={context} />
      </PanelBlock>
      <PanelBlock
        heading="Which deliverables add up to this?"
        aside="delivered of planned, 2025"
      >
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
      title={type ? type.name : "Other counted deliverables"}
      meta={
        type
          ? type.official !== type.name && type.official
          : "Deliverables without a standard type or unit. They are listed, never added up."
      }
    >
      {type?.kind === "numeric" && (
        <NumericBody type={type} context={context} />
      )}
      {type?.kind === "narrative" && (
        <PanelBlock
          heading="What do entities list?"
          aside={plural(type.offices + type.units, "entity", "entities")}
        >
          <NarrativeRows rows={type.rows} context={context} />
        </PanelBlock>
      )}
      {subject?.kind === "unsummed" && (
        <PanelBlock
          heading="Which deliverables are these?"
          aside="delivered of planned, 2025"
        >
          <LineRows rows={subject.section.unsummed} showUnit />
        </PanelBlock>
      )}
    </DeliverablePanel>
  );
}
