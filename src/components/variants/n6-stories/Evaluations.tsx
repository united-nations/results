"use client";

import type { ReactNode } from "react";
import { usePublicJson } from "@/hooks/usePublicJson";
import {
  PanelDisclosure,
  PanelLink,
  PanelLinks,
  PanelSection,
  PanelSub,
  PanelText,
} from "@/components/look/PanelKit";
import type {
  EvaluationBlock,
  EvaluationItem,
  EvaluationText,
  EvaluationsFile,
} from "@/lib/evaluations";
import { SourceCitation } from "../shared/card/SourceCitation";

const path = "/data/evaluations.json";

/** The evaluation sections of the side panels are hidden for now (owner,
 * 21 Dec 2026: "too much; we have not really looked into that"). */
export const evaluationsShown = false;

function Item({ item }: { item: EvaluationItem }) {
  return (
    <li className="space-y-1">
      <p>
        {item.evaluators.length > 0 && (
          <span className="text-[length:var(--panel-meta)] text-muted-foreground">
            Evaluator as printed: {item.evaluators.join("; ")} ·{" "}
          </span>
        )}
        {item.text}
        <SourceCitation citation={item.citation} original={item.original} />
      </p>
      {item.items.length > 0 && (
        <ul className="ml-5 list-disc space-y-1">
          {item.items.map((child, index) => (
            <Item key={index} item={child} />
          ))}
        </ul>
      )}
    </li>
  );
}

function Text({ entry }: { entry: EvaluationText }) {
  return (
    <li className="space-y-1">
      <p>
        {entry.text}
        <SourceCitation citation={entry.citation} original={entry.original} />
      </p>
    </li>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <PanelSub>{title}</PanelSub>
      <ul className="space-y-3">{children}</ul>
    </div>
  );
}

function Block({ block, note }: { block: EvaluationBlock; note?: string }) {
  return (
    <div className="space-y-4">
      {(note || block.printedOffice) && (
        <p className="text-[length:var(--panel-meta)] text-muted-foreground">
          {note ?? block.printedOffice}
        </p>
      )}
      {block.completed.length > 0 && (
        <Part title="Completed in 2025">
          {block.completed.map((item, index) => (
            <Item key={index} item={item} />
          ))}
        </Part>
      )}
      {block.changed.length > 0 && (
        <Part title="What changed">
          {block.changed.map((entry, index) => (
            <Text key={index} entry={entry} />
          ))}
        </Part>
      )}
      {block.planned.length > 0 && (
        <Part title="Planned for 2027">
          {block.planned.map((item, index) => (
            <Item key={index} item={item} />
          ))}
        </Part>
      )}
      {block.other.length > 0 && (
        <Part title="Also printed">
          {block.other.map((entry, index) => (
            <Text key={index} entry={entry} />
          ))}
        </Part>
      )}
    </div>
  );
}

function useBlocks(
  pick: (file: EvaluationsFile) => {
    own: string[];
    shared: string[];
  },
) {
  const file = usePublicJson<EvaluationsFile>(path);
  if (!file.data) return { ...file, own: [], shared: [] };
  const { own, shared } = pick(file.data);
  const block = (id: string) => {
    const found = file.data!.blocks[id];
    if (!found) throw new Error(`Unknown evaluation block ${id}`);
    return found;
  };
  return { ...file, own: own.map(block), shared: shared.map(block) };
}

function Failed({ retry }: { retry: () => void }) {
  return (
    <p role="status" className="text-sm text-muted-foreground">
      The evaluation text could not be loaded.{" "}
      <button
        type="button"
        className="underline underline-offset-4"
        onClick={retry}
      >
        Try again
      </button>
    </p>
  );
}

/** "2 completed in 2025 · 1 planned for 2027": the count hint of an
 * evaluations section, counted from its blocks (top-level items). */
export function evaluationsHint(blocks: readonly EvaluationBlock[]) {
  const completed = blocks.reduce(
    (sum, block) => sum + block.completed.length,
    0,
  );
  const planned = blocks.reduce((sum, block) => sum + block.planned.length, 0);
  return [
    completed > 0 && `${completed} completed in 2025`,
    planned > 0 && `${planned} planned for 2027`,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** "Has it been evaluated?" for one office, as the budget prints its
 * "Evaluation activities": completed in 2025, what changed, planned for
 * 2027. A closed panel section (r10 kit), with the counts in its name.
 * With `shared`, also the text printed for a whole fascicle of several
 * offices (e.g. A/81/6 (Sect. 24)). Nothing when the budget prints
 * none. */
export function OfficeEvaluations({
  entityId,
  noun,
  shared = true,
  question = "Has it been evaluated?",
}: {
  entityId: string;
  /** What the entity is ("department", "mission"; entityNoun). */
  noun: string;
  shared?: boolean;
  question?: string;
}) {
  const {
    own,
    shared: common,
    failed,
    retry,
  } = useBlocks((file) => ({
    own: file.offices[entityId] ?? [],
    shared: shared ? (file.shared[entityId] ?? []) : [],
  }));
  if (failed) return <Failed retry={retry} />;
  if (!own.length && !common.length) return null;
  return (
    <PanelDisclosure
      question={question}
      hint={evaluationsHint([...own, ...common]) || undefined}
    >
      <div className="space-y-6">
        {own.map((block) => (
          <Block key={block.id} block={block} />
        ))}
        {common.map((block) => (
          <Block
            key={block.id}
            block={block}
            note={`Printed for the whole of ${block.symbol}, not for this ${noun} alone.`}
          />
        ))}
      </div>
    </PanelDisclosure>
  );
}

/** "Has it been evaluated?" on a subprogramme panel (r11): the budget
 * prints "Evaluation activities" per office (or per fascicle), never per
 * subprogramme, so the panel says so and links to the office panel. No
 * office list here, and no guess of which evaluation is about this
 * subprogramme. Nothing when the office has no evaluations. */
export function OfficeEvaluationsPointer({
  entityId,
  office,
  onOpenOffice,
}: {
  entityId: string;
  /** The office label ("DPPA"). */
  office: string;
  onOpenOffice: () => void;
}) {
  const { own, shared, failed, retry } = useBlocks((file) => ({
    own: file.offices[entityId] ?? [],
    shared: file.shared[entityId] ?? [],
  }));
  if (failed) return <Failed retry={retry} />;
  if (!own.length && !shared.length) return null;
  return (
    <PanelSection question="Has it been evaluated?">
      <PanelText>
        <p>
          {own.length
            ? `The budget reports evaluations for ${office} as a whole, not for each subprogramme.`
            : `The budget reports evaluations for the budget document of ${office}, not for each subprogramme.`}
        </p>
      </PanelText>
      <PanelLinks>
        <PanelLink onClick={onOpenOffice}>Evaluations of {office}</PanelLink>
      </PanelLinks>
    </PanelSection>
  );
}

/** Evaluations printed for a whole fascicle of a budget section with
 * several offices (A/81/6 (Sect. 24); the fascicles of special political
 * missions in Section 3): a closed panel section. */
export function SectionEvaluations({ section }: { section: string }) {
  const { shared, failed, retry } = useBlocks((file) => ({
    own: [],
    shared: file.sections[section] ?? [],
  }));
  if (failed) return <Failed retry={retry} />;
  if (!shared.length) return null;
  return (
    <PanelDisclosure
      question="Which evaluations does the budget print for groups of entities?"
      hint={evaluationsHint(shared) || undefined}
    >
      <div className="space-y-6">
        {shared.map((block) => (
          <Block
            key={block.id}
            block={block}
            note={`Printed in ${block.symbol} for the entities of that budget document, not for one entity.`}
          />
        ))}
      </div>
    </PanelDisclosure>
  );
}
