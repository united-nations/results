"use client";

import type { ReactNode } from "react";
import { usePublicJson } from "@/hooks/usePublicJson";
import { cn } from "@/lib/utils";
import type {
  EvaluationBlock,
  EvaluationItem,
  EvaluationText,
  EvaluationsFile,
} from "@/lib/evaluations";
import { SourceCitation } from "../shared/card/SourceCitation";

const path = "/data/evaluations.json";

function Heading({ children }: { children: ReactNode }) {
  return (
    <h3 className="text-xs font-semibold tracking-[0.14em] text-foreground/65 uppercase">
      {children}
    </h3>
  );
}

function Item({ item }: { item: EvaluationItem }) {
  return (
    <li className="space-y-1">
      <p>
        {item.evaluators.length > 0 && (
          <span className="text-sm text-foreground/70">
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
      <h4 className="text-sm font-semibold">{title}</h4>
      <ul className="space-y-3">{children}</ul>
    </div>
  );
}

function Block({ block, note }: { block: EvaluationBlock; note?: string }) {
  return (
    <div className="space-y-4">
      {(note || block.printedOffice) && (
        <p className="text-sm text-foreground/70">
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

/** "Evaluations" of one office, as the budget prints them in its
 * "Evaluation activities": completed in 2025, what changed, planned for
 * 2027. With `shared`, also the text printed for a whole fascicle of
 * several offices (e.g. A/81/6 (Sect. 24)). Nothing when the budget
 * prints none. */
export function OfficeEvaluations({
  entityId,
  shared = true,
  label = "Evaluations",
  className,
}: {
  entityId: string;
  shared?: boolean;
  label?: ReactNode;
  className?: string;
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
    <section className={cn("space-y-4", className)}>
      <Heading>{label}</Heading>
      {own.map((block) => (
        <Block key={block.id} block={block} />
      ))}
      {common.map((block) => (
        <Block
          key={block.id}
          block={block}
          note={`Printed for the whole of ${block.symbol}, not for this office alone.`}
        />
      ))}
    </section>
  );
}

/** "Evaluations" printed for a whole fascicle of a budget section with
 * several offices (A/81/6 (Sect. 24); the fascicles of special political
 * missions in Section 3). */
export function SectionEvaluations({ section }: { section: string }) {
  const { shared, failed, retry } = useBlocks((file) => ({
    own: [],
    shared: file.sections[section] ?? [],
  }));
  if (failed) return <Failed retry={retry} />;
  if (!shared.length) return null;
  return (
    <section className="space-y-4">
      <Heading>Evaluations of the whole section</Heading>
      {shared.map((block) => (
        <Block
          key={block.id}
          block={block}
          note={`Printed in ${block.symbol}.`}
        />
      ))}
    </section>
  );
}
