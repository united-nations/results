"use client";

import { useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import { SearchInput } from "@un-eosg/ui/components/search-input";
import { typography } from "@un-eosg/ui/typography";
import { shortEntityName } from "@/components/variants/shared/units";
import { normalizeSearchText, searchTerms } from "@/lib/search-text";
import type { DeliverableViewProps } from "../types";
import {
  formatQuantity,
  isOffice,
  useDeliverables,
  type Deliverable,
} from "../shared/data";
import {
  buildSections,
  leadParts,
  narrativeText,
  officeName,
  reporters,
  shareOfPlan,
  typeScore,
  matchScore,
  type NarrativeType,
  type NumericType,
  type Office,
  type OutputType,
  type Section,
  tileThreshold,
} from "./model";
import { focusRing, OutputPanel, type PanelSubject } from "./Panel";

const tileClass = `group relative flex h-full w-full min-w-0 flex-col rounded-[5px] border border-border bg-background p-4 text-start hover:border-neutral-control hover:bg-muted/30 ${focusRing}`;

function TileHeader({ name, note }: { name: string; note?: string }) {
  return (
    <span className="flex items-start gap-2">
      <span className="min-w-0 flex-1">
        <span className={`${typography.subTitle} line-clamp-2`} title={name}>
          {name}
        </span>
        {note && (
          <span className={`${typography.caption} block`}>in {note}</span>
        )}
      </span>
      <ChevronRight
        aria-hidden="true"
        className="mt-0.5 size-4 shrink-0 text-muted-foreground group-hover:text-foreground"
      />
    </span>
  );
}

const barClass = (actual: boolean) =>
  actual ? "bg-foreground" : "bg-neutral-control/40";

/** Four bars, each over all lines that report its period: 2025 plan, 2025
 * actual (black), 2026 plan, 2027 plan. */
function Sparkline({ type }: { type: NumericType }) {
  const maximum = Math.max(1, ...type.bars.map((bar) => bar.total));
  return (
    <span
      aria-hidden="true"
      className="inline-flex h-8 shrink-0 items-end gap-1"
    >
      {type.bars.map((bar) => (
        <span key={bar.label} className="flex h-full w-1.5 items-end">
          <span
            className={`w-full rounded-t-[1px] ${barClass(bar.actual)}`}
            style={{
              height: bar.lines
                ? `${Math.max(4, (100 * bar.total) / maximum)}%`
                : 0,
            }}
          />
        </span>
      ))}
    </span>
  );
}

/** The key of the small bars, shown once under the lead. */
function SparklineKey() {
  const labels = ["2025 plan", "2025 actual", "2026 plan", "2027 plan"];
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2">
      Small bars:
      {labels.map((label, index) => (
        <span key={label} className="inline-flex items-center gap-1">
          <span
            aria-hidden="true"
            className={`inline-block h-2.5 w-1.5 rounded-t-[1px] ${barClass(index === 1)}`}
          />
          {label}
        </span>
      ))}
    </span>
  );
}

function ShareLine({ type }: { type: NumericType }) {
  const share = shareOfPlan(type.agg);
  return (
    <span
      className={`${typography.caption} block truncate ${share.low ? "italic opacity-80" : ""}`}
      title={
        share.low
          ? `${share.text}. Fewer than half of the lines report both plan and actual.`
          : `${share.text}, on lines that report both plan and actual`
      }
    >
      {share.text}
    </span>
  );
}

function NumericTile({
  type,
  onOpen,
}: {
  type: NumericType;
  onOpen: () => void;
}) {
  const { agg } = type;
  const figure = agg.actualLines ? formatQuantity(agg.actual) : "–";
  const share = shareOfPlan(agg).text;
  const bars = type.bars
    .map(
      (bar) => `${bar.label}: ${bar.lines ? formatQuantity(bar.total) : "–"}`,
    )
    .join(", ");
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${type.name}: ${figure} ${type.unit} in 2025, ${share}. ${bars}.`}
      className={tileClass}
    >
      <TileHeader name={type.name} note={type.note} />
      <span className="mt-auto flex items-end gap-3 pt-4">
        <span className="min-w-0 flex-1">
          <span className="block">
            <span className={`${typography.chartTotal} tabular-nums`}>
              {figure}
            </span>{" "}
            <span className={typography.meta}>{type.unit}</span>
          </span>
          <ShareLine type={type} />
        </span>
        <Sparkline type={type} />
      </span>
    </button>
  );
}

function NarrativeTile({
  type,
  onOpen,
}: {
  type: NarrativeType;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${type.name}: listed by ${type.offices} offices`}
      className={tileClass}
    >
      <TileHeader name={type.name} note={type.note} />
      <span className="mt-auto block pt-4">
        <span className="block">
          <span className={`${typography.chartTotal} tabular-nums`}>
            {type.offices}
          </span>{" "}
          <span className={typography.meta}>
            {type.offices === 1 ? "office lists it" : "offices list it"}
          </span>
        </span>
        {type.examples.map((item) => {
          const text = narrativeText(item);
          const office = item.entity.code;
          return (
            <span
              key={item.id}
              className={`${typography.caption} mt-1 block truncate`}
              title={`${officeName(item.entity)} · ${text}`}
            >
              {office && `${office} · `}
              <span className="text-foreground">{text}</span>
            </span>
          );
        })}
      </span>
    </button>
  );
}

/** One line for an output type reported by one or two offices or units. */
function SmallRow({ type, onOpen }: { type: OutputType; onOpen: () => void }) {
  const entities = [
    ...new Map(type.rows.map((row) => [row.entity.id, row.entity])).values(),
  ].map((entity) => entity.code || shortEntityName(entity.name));
  const name =
    entities.length === 1 ? `${type.name} · ${entities[0]}` : type.name;
  const parts: string[] = [];
  if (type.note) parts.push(`in ${type.note}`);
  if (type.kind === "numeric") {
    const { agg } = type;
    parts.push(
      agg.actualLines
        ? `${formatQuantity(agg.actual)} ${type.unit} in 2025`
        : `${type.unit} · no 2025 actual`,
    );
    if (agg.actualLines) parts.push(shareOfPlan(agg).text);
  } else
    parts.push(
      `${type.rows.length} ${type.rows.length === 1 ? "text" : "texts"}`,
    );
  if (entities.length > 1) parts.push(entities.join(", "));
  const caption = parts.join(" · ");
  return (
    <button
      type="button"
      onClick={onOpen}
      className={`group flex w-full items-center gap-3 border-b border-border py-2 text-start hover:bg-muted/30 ${focusRing}`}
    >
      <span className="min-w-0 flex-1 sm:flex sm:items-baseline sm:gap-3">
        <span
          className={`${typography.body} line-clamp-2 sm:line-clamp-none sm:block sm:min-w-0 sm:flex-1 sm:truncate`}
          title={name}
        >
          {name}
        </span>
        <span
          className={`${typography.caption} line-clamp-2 sm:line-clamp-none sm:block sm:max-w-[55%] sm:shrink-0 sm:truncate`}
          title={caption}
        >
          {caption}
        </span>
      </span>
      <ChevronRight
        aria-hidden="true"
        className="size-4 shrink-0 text-muted-foreground group-hover:text-foreground"
      />
    </button>
  );
}

function SectionBlock({
  section,
  types,
  showUnsummed,
  officeMode,
  onOpen,
}: {
  section: Section;
  types: OutputType[];
  showUnsummed: boolean;
  officeMode: boolean;
  onOpen: (subject: PanelSubject) => void;
}) {
  const tiles = officeMode
    ? types
    : types.filter((type) => reporters(type) >= tileThreshold);
  const small = officeMode
    ? []
    : types.filter((type) => reporters(type) < tileThreshold);
  return (
    <section aria-labelledby={`d1-${section.code}`} className="mt-10">
      <h2 id={`d1-${section.code}`} className={typography.sectionTitle}>
        {section.title}
      </h2>
      <p className={`${typography.caption} mt-0.5`}>
        {section.code} · {section.official}
      </p>
      <ul className="mt-4 grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-3">
        {tiles.map((type) => (
          <li key={type.key} className="min-w-0">
            {type.kind === "numeric" ? (
              <NumericTile
                type={type}
                onOpen={() => onOpen({ kind: "type", type })}
              />
            ) : (
              <NarrativeTile
                type={type}
                onOpen={() => onOpen({ kind: "type", type })}
              />
            )}
          </li>
        ))}
      </ul>
      {small.length > 0 && (
        <div className="mt-5">
          <h3 className={`${typography.caption} border-b border-border pb-1`}>
            Reported by one or two offices or budget units
          </h3>
          <ul>
            {small.map((type) => (
              <li key={type.key}>
                <SmallRow
                  type={type}
                  onOpen={() => onOpen({ kind: "type", type })}
                />
              </li>
            ))}
          </ul>
        </div>
      )}
      {showUnsummed && section.unsummed.length > 0 && (
        <p className={`${typography.caption} mt-3`}>
          {section.unsummed.length} more{" "}
          {section.unsummed.length === 1 ? "line has" : "lines have"} no
          standard output type or unit and{" "}
          {section.unsummed.length === 1 ? "is" : "are"} not added up ·{" "}
          <button
            type="button"
            onClick={() => onOpen({ kind: "unsummed", section })}
            className={`rounded-sm font-medium text-un-blue-text underline-offset-2 hover:underline ${focusRing}`}
          >
            See {section.unsummed.length === 1 ? "it" : "them"}
          </button>
        </p>
      )}
    </section>
  );
}

function Lead({
  sections,
  office,
  onOpen,
}: {
  sections: Section[];
  office: Office | null;
  onOpen: (subject: PanelSubject) => void;
}) {
  const parts = leadParts(sections, office !== null);
  const subject = office
    ? office.code || shortEntityName(office.name)
    : "the Secretariat";
  if (!parts.length)
    return (
      <p className={`${typography.lead} max-w-3xl`}>
        {office ? `${subject} reports` : "There are"} no numerical outputs for
        2025.
      </p>
    );
  return (
    <p className={`${typography.lead} max-w-3xl text-balance`}>
      In 2025 {subject}{" "}
      {parts.map((part, index) => {
        const separator =
          index === parts.length - 1
            ? "."
            : index === parts.length - 2
              ? " and"
              : ",";
        // Keep the figure with the punctuation that follows it, so a line
        // never starts with "," or ".".
        const tail = part.rest + separator;
        const glued = /^[^\s]*/.exec(tail)?.[0] ?? "";
        return (
          <span key={part.type.key}>
            {index > 0 && " "}
            {part.verb}{" "}
            <span className="whitespace-nowrap">
              <button
                type="button"
                onClick={() => onOpen({ kind: "type", type: part.type })}
                className={`rounded-sm font-semibold underline decoration-border decoration-1 underline-offset-4 hover:decoration-un-blue ${focusRing}`}
              >
                {part.figure}
              </button>
              {glued}
            </span>
            {tail.slice(glued.length)}
          </span>
        );
      })}
    </p>
  );
}

function officesOf(records: Deliverable[]) {
  return [
    ...new Map(records.map((row) => [row.entity.id, row.entity])).values(),
  ].filter(isOffice);
}

export default function View(props: DeliverableViewProps) {
  void props;
  const { data, failed, retry } = useDeliverables();
  const [query, setQuery] = useState("");
  const [subject, setSubject] = useState<PanelSubject | null>(null);

  const records = data?.records;
  const offices = useMemo(() => (records ? officesOf(records) : []), [records]);
  const normalized = normalizeSearchText(query).trim();
  const office = useMemo(() => {
    if (!normalized) return null;
    const exact = offices.filter(
      (entry) =>
        normalizeSearchText(entry.code ?? "") === normalized ||
        normalizeSearchText(entry.name) === normalized,
    );
    return exact.length === 1 ? exact[0] : null;
  }, [offices, normalized]);
  const terms = useMemo(() => searchTerms(query), [query]);
  const allSections = useMemo(
    () => (records ? buildSections(records) : []),
    [records],
  );
  const officeSections = useMemo(
    () =>
      records && office
        ? buildSections(records.filter((row) => row.entity.id === office.id))
        : null,
    [records, office],
  );
  const sections = officeSections ?? allSections;
  // Whole-word matches first, then word starts and matches inside words.
  const { suggestions, visible } = useMemo(() => {
    const ranked = <T,>(items: T[], score: (item: T) => number) =>
      items
        .map((item, index) => ({ item, index, score: score(item) }))
        .filter((entry) => entry.score > 0)
        .sort((a, b) => b.score - a.score || a.index - b.index)
        .map((entry) => entry.item);
    return {
      suggestions:
        office || normalized.length < 2
          ? []
          : ranked(
              [...offices].sort((a, b) =>
                officeName(a).localeCompare(officeName(b)),
              ),
              (entry) => matchScore(`${entry.code ?? ""} ${entry.name}`, terms),
            ),
      visible: sections
        .map((section) => ({
          section,
          types: office
            ? section.types
            : ranked(section.types, (type) => typeScore(type, terms)),
        }))
        .filter(
          ({ section, types }) =>
            types.length > 0 ||
            (office !== null && section.unsummed.length > 0),
        ),
    };
  }, [sections, offices, office, normalized, terms]);

  if (!data)
    return (
      <div className="py-8">
        <p className={typography.body} role={failed ? "alert" : "status"}>
          {failed
            ? "Deliverables could not be loaded."
            : "Loading deliverables…"}
        </p>
        {failed && (
          <button
            type="button"
            onClick={retry}
            className={`mt-2 rounded-md border border-border px-3 py-1.5 text-sm ${focusRing}`}
          >
            Try again
          </button>
        )}
      </div>
    );

  const filtering = terms.length > 0 && !office;
  const typeCount = visible.reduce((sum, entry) => sum + entry.types.length, 0);

  return (
    <section aria-label="Secretariat deliverables in numbers" className="pb-12">
      <div className="mt-6">
        <Lead sections={sections} office={office} onOpen={setSubject} />
        <p className={`${typography.caption} mt-2`}>
          2025 actuals summed over all lines that report one · <SparklineKey />
        </p>
      </div>

      <div className="mt-6 max-w-xl">
        <SearchInput
          variant="border-bottom"
          aria-label="Search output types or offices"
          placeholder="Search output types or offices"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          showClear
          onClear={() => setQuery("")}
          className="scroll-mt-40"
        />
      </div>
      <div role="status" className={`${typography.caption} mt-2 min-h-5`}>
        {office ? (
          <>
            Showing {officeName(office)} ·{" "}
            <button
              type="button"
              onClick={() => setQuery("")}
              className={`rounded-sm font-medium text-un-blue-text underline-offset-2 hover:underline ${focusRing}`}
            >
              Clear
            </button>
          </>
        ) : filtering ? (
          <>
            {typeCount === 0
              ? suggestions.length > 0
                ? "No output type matches"
                : null
              : `${typeCount} ${typeCount === 1 ? "output type" : "output types"}`}
            {suggestions.length > 0 && (
              <>
                {" · "}
                {suggestions.length === 1 ? "Office" : "Offices"}:{" "}
                {suggestions.slice(0, 12).map((entry, index) => (
                  <span key={entry.id}>
                    {index > 0 && ", "}
                    <button
                      type="button"
                      onClick={() => setQuery(entry.code || entry.name)}
                      title={entry.name}
                      className={`rounded-sm font-medium text-un-blue-text underline-offset-2 hover:underline ${focusRing}`}
                    >
                      {entry.code || shortEntityName(entry.name)}
                    </button>
                  </span>
                ))}
                {suggestions.length > 12 &&
                  ` and ${suggestions.length - 12} more`}
              </>
            )}
          </>
        ) : null}
      </div>

      {visible.map(({ section, types }) => (
        <SectionBlock
          key={section.code}
          section={section}
          types={types}
          showUnsummed={!filtering}
          officeMode={office !== null}
          onOpen={setSubject}
        />
      ))}
      {!visible.length && !suggestions.length && (
        <p className={`${typography.body} py-8`}>
          Nothing matches “{query.trim()}” ·{" "}
          <button
            type="button"
            onClick={() => setQuery("")}
            className={`rounded-sm font-medium text-un-blue-text underline-offset-2 hover:underline ${focusRing}`}
          >
            Clear search
          </button>
        </p>
      )}

      <OutputPanel subject={subject} onClose={() => setSubject(null)} />
    </section>
  );
}
