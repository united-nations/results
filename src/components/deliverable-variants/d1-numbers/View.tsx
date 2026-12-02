"use client";

import { useMemo, useState, type CSSProperties } from "react";
import { ArrowRight } from "lucide-react";
import {
  areaShortName,
  DisplayTitle,
  Eyebrow,
  SectionTitle,
} from "@/components/look";
import type { SecretariatContext } from "@/lib/secretariat-context";
import type { DeliverableViewProps } from "../types";
import { useDeliverables } from "../shared/data";
import {
  categoryBlurbs,
  categoryTitles,
  useDeliverableFilter,
} from "../shared/filter";
import {
  countsLine,
  formatCount,
  kit,
  Loading,
  PlanMeter,
  formatDisplay,
  plural,
} from "../shared/kit";
import { DeliverableSentence } from "../shared/Sentence";
import {
  buildSections,
  leadParts,
  reporters,
  tileThreshold,
  type LeadPart,
  type NumericType,
  type OutputType,
  type Section,
} from "./model";
import { OutputPanel, type PanelSubject } from "./Panel";

/** Short name of the area with the most lines of a type. */
function mostly(type: OutputType, context: SecretariatContext) {
  const top = [...Map.groupBy(type.rows, (row) => row.priority)].sort(
    (a, b) => b[1].length - a[1].length,
  )[0];
  return top ? areaShortName(top[0], context) : "";
}

/** Noun of a lead figure without its number: "three-hour meetings". */
function leadLabel(part: LeadPart) {
  return `${part.figure.replace(/^[\d,.]+\s/, "")}${part.rest}`;
}

function HeroFigures({
  parts,
  onOpen,
}: {
  parts: LeadPart[];
  onOpen: (type: NumericType) => void;
}) {
  return (
    <ul className="grid gap-4 md:grid-cols-3">
      {parts.map((part) => (
        <li key={part.type.key} className="min-w-0">
          <button
            type="button"
            onClick={() => onOpen(part.type)}
            className="group flex h-full w-full flex-col gap-4 rounded-2xl bg-[#f7f5f1] p-6 text-start transition-[transform,box-shadow] duration-200 ease-out hover:-translate-y-0.5 hover:shadow-[0_12px_28px_-12px_rgb(0_0_0/0.2)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-un-blue motion-reduce:transition-none motion-reduce:hover:translate-y-0"
          >
            <span className="text-[clamp(3rem,2rem+3vw,4.5rem)] leading-[0.95] font-light tracking-[-0.03em] tabular-nums">
              {formatDisplay(part.type.agg.actual)}
            </span>
            <span className="text-lg leading-snug">
              <b className="font-semibold">{leadLabel(part)}</b>{" "}
              <span className="text-muted-foreground">{part.verb}</span>
            </span>
            <PlanMeter agg={part.type.agg} short className="mt-auto" />
          </button>
        </li>
      ))}
    </ul>
  );
}

function NumericTile({
  type,
  context,
  onOpen,
}: {
  type: NumericType;
  context: SecretariatContext;
  onOpen: () => void;
}) {
  const { agg } = type;
  return (
    <button
      type="button"
      onClick={onOpen}
      className={kit.card}
      style={{ "--area": "transparent" } as CSSProperties}
    >
      <span className="flex items-start justify-between gap-3">
        <span className="text-[17px] leading-snug font-semibold text-pretty">
          {type.name}
        </span>
        <ArrowRight
          aria-hidden
          className="mt-1 size-4 shrink-0 text-muted-foreground"
        />
      </span>
      {type.note && (
        <span className="-mt-2 text-[13px] text-muted-foreground">
          in {type.note}
        </span>
      )}
      <span className="flex flex-wrap items-baseline gap-x-2">
        <span className="text-[2.75rem] leading-none font-light tracking-[-0.02em] tabular-nums">
          {agg.actualLines ? formatDisplay(agg.actual) : "–"}
        </span>
        <span className="text-[15px] text-muted-foreground">{type.unit}</span>
      </span>
      <PlanMeter agg={agg} short />
      <span className="mt-auto flex flex-col gap-1.5 pt-1">
        <span className="text-[13px] text-muted-foreground">
          {plural(reporters(type), "office")} · mostly {mostly(type, context)}
        </span>
      </span>
    </button>
  );
}

/** One output type as a row: name left, figure right. */
function TypeRow({ type, onOpen }: { type: OutputType; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 border-t border-un-black/8 px-1 py-2.5 text-start text-[15px] transition-colors hover:bg-[var(--surface-warm,#f7f5f1)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-un-blue"
    >
      <span className="min-w-0">
        <span className="block font-medium">{type.name}</span>
        {type.kind === "numeric" &&
          type.agg.actualLines > 0 &&
          !type.name.toLowerCase().includes(type.unit.toLowerCase()) && (
            <span className="block text-[13px] text-muted-foreground">
              {type.unit}
            </span>
          )}
      </span>
      <span className="text-end font-light whitespace-nowrap text-muted-foreground tabular-nums">
        {type.kind === "numeric" && type.agg.actualLines
          ? formatDisplay(type.agg.actual)
          : plural(reporters(type), "office")}
      </span>
    </button>
  );
}

function SectionBlock({
  section,
  context,
  onOpen,
}: {
  section: Section;
  context: SecretariatContext;
  onOpen: (subject: PanelSubject) => void;
}) {
  const big = section.types.filter(
    (type): type is NumericType =>
      type.kind === "numeric" && reporters(type) >= tileThreshold,
  );
  const words = section.types.filter((type) => type.kind === "narrative");
  const small = section.types.filter(
    (type) => type.kind === "numeric" && reporters(type) < tileThreshold,
  );
  const open = (type: OutputType) => onOpen({ kind: "type", type, section });
  return (
    <section className="grid gap-x-12 gap-y-8 border-t border-un-black/8 pt-12 lg:grid-cols-[18rem_minmax(0,1fr)]">
      <header className="lg:sticky lg:top-[calc(var(--site-header-height,0px)+2rem)] lg:self-start">
        <Eyebrow>
          {section.code} · {section.official}
        </Eyebrow>
        <SectionTitle className="mt-3">
          {categoryTitles[section.code] ?? section.title}
        </SectionTitle>
        <p className="mt-3 text-[17px] leading-relaxed font-light text-muted-foreground">
          {categoryBlurbs[section.code]}
        </p>
      </header>
      <div className="flex min-w-0 flex-col gap-8">
        {big.length > 0 && (
          <ul className="grid gap-4 sm:grid-cols-2 sm:[&>li:last-child:nth-child(odd)]:col-span-2">
            {big.map((type) => (
              <li key={type.key} className="min-w-0">
                <NumericTile
                  type={type}
                  context={context}
                  onOpen={() => open(type)}
                />
              </li>
            ))}
          </ul>
        )}
        {words.length > 0 && (
          <div>
            <h3 className="mb-3 text-[15px] font-semibold">
              Described in words
            </h3>
            <ul className="grid gap-x-8 md:grid-cols-2">
              {words.map((type) => (
                <li key={type.key} className="min-w-0">
                  <TypeRow type={type} onOpen={() => open(type)} />
                </li>
              ))}
            </ul>
          </div>
        )}
        {(small.length > 0 || section.unsummed.length > 0) && (
          <div>
            <h3 className="mb-3 text-[15px] font-semibold">
              Counted by one or two offices
            </h3>
            <ul className="grid gap-x-8 md:grid-cols-2">
              {small.map((type) => (
                <li key={type.key} className="min-w-0">
                  <TypeRow type={type} onOpen={() => open(type)} />
                </li>
              ))}
              {section.unsummed.length > 0 && (
                <li className="min-w-0">
                  <button
                    type="button"
                    onClick={() => onOpen({ kind: "unsummed", section })}
                    className="flex min-h-10 w-full items-center justify-start gap-2 border-t border-un-black/8 px-1 py-2.5 text-start text-[15px] font-medium text-un-blue-text hover:underline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-un-blue"
                  >
                    {plural(section.unsummed.length, "other output")} with no
                    standard type, not added up
                    <ArrowRight aria-hidden className="size-4" />
                  </button>
                </li>
              )}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}

/** True when the lead shows both kinds of serviced meetings. */
function meetingTypes(parts: LeadPart[]) {
  return parts.some((part) =>
    /conference and secretariat services/i.test(part.type.official),
  );
}

export default function View({ context }: DeliverableViewProps) {
  const { data, failed, retry } = useDeliverables();
  const filter = useDeliverableFilter(data?.records, context);
  const [subject, setSubject] = useState<PanelSubject | null>(null);
  const sections = useMemo(
    () => buildSections(filter.matches),
    [filter.matches],
  );
  const parts = useMemo(
    () => leadParts(sections, filter.state.office !== null),
    [sections, filter.state.office],
  );
  if (!data) return <Loading failed={failed} retry={retry} />;

  const findSection = (type: NumericType) =>
    sections.find((section) => section.types.includes(type))!;
  return (
    <section
      aria-label="Secretariat deliverables in numbers"
      className="pt-8 pb-16"
    >
      <DisplayTitle
        as="h2"
        lead={`${formatCount(filter.matches.length)} ${filter.matches.length === 1 ? "output" : "outputs"}`}
      >
        {" "}
        planned for 2025: meetings, documents, training, publications
      </DisplayTitle>
      <p className="mt-3 text-[15px] text-muted-foreground">
        {countsLine(filter.matches)}.
      </p>
      <DeliverableSentence
        className="mt-8"
        variant="compact"
        filter={filter}
        blanks={["area", "office"]}
        lead="Outputs about"
        count={filter.matches.length}
        noun={["output", "outputs"]}
      />

      {parts.length > 0 && (
        <div className="mt-12">
          <Eyebrow className="mb-4">2025 in numbers</Eyebrow>
          <HeroFigures
            parts={parts}
            onOpen={(type) =>
              setSubject({ kind: "type", type, section: findSection(type) })
            }
          />
          <p className="mt-4 text-sm text-muted-foreground">
            Each figure adds up all outputs that report a 2025 result. The share
            of plan compares only outputs that report both the plan and the
            result.
            {meetingTypes(parts) &&
              " One meeting can be counted twice: once for substantive support and once for conference services."}
          </p>
        </div>
      )}

      <div className="mt-16 flex flex-col gap-16">
        {sections.map((section) => (
          <SectionBlock
            key={section.code}
            section={section}
            context={context}
            onOpen={setSubject}
          />
        ))}
      </div>
      {!sections.length && (
        <p className="py-16 text-2xl font-light text-muted-foreground">
          Nothing matches. Try another office or topic.
        </p>
      )}

      <OutputPanel
        subject={subject}
        context={context}
        onClose={() => setSubject(null)}
      />
    </section>
  );
}
