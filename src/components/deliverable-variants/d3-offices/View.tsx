"use client";

import { useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import { Button } from "@un-eosg/ui/components/button";
import { FilterPopover } from "@un-eosg/ui/components/filter-popover";
import { SearchInput } from "@un-eosg/ui/components/search-input";
import { typography } from "@un-eosg/ui/typography";
import { formatExpenditure } from "@/lib/secretariat-budget";
import { searchTerms } from "@/lib/search-text";
import type { DeliverableViewProps } from "../types";
import {
  aggregate2025,
  formatQuantity,
  useDeliverables,
  type Deliverable,
} from "../shared/data";
import {
  alsoTypes,
  buildOffices,
  commonNarrativeTypes,
  narrativeText,
  otherPriority,
  outputPhrase,
  outputSearchText,
  type Office,
} from "./offices";
import { focusRing, OfficePanel, type PanelTab } from "./OfficePanel";

const firstShown = 8;
const pageSize = 20;

const stickyTop = "var(--site-header-height, 0px)";

type Match = { office: Office; matchIds: Set<string> | null };

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The search terms in bold, nothing louder. */
function Highlight({ text, terms }: { text: string; terms: string[] }) {
  if (!terms.length) return text;
  const pattern = new RegExp(`(${terms.map(escape).join("|")})`, "gi");
  return text.split(pattern).map((part, index) =>
    index % 2 ? (
      <mark
        key={index}
        className="bg-transparent font-semibold text-foreground"
      >
        {part}
      </mark>
    ) : (
      part
    ),
  );
}

const lineText = (row: Deliverable) =>
  row.kind === "narrative" ? narrativeText(row) : row.title;

/** "Delivered in 2025: …" with up to three figures. Output types the search
 * names come first, each with its share of plan; otherwise only the first
 * figure carries a share, and only with enough coverage. */
function sentenceParts(office: Office, focusKeys: Set<string> | null) {
  const lead = focusKeys
    ? office.headline.filter((group) => focusKeys.has(group.key))
    : [];
  const groups = [
    ...lead,
    ...office.headline.filter((group) => !lead.includes(group)),
  ].slice(0, 3);
  const parts = groups.map((group, index) => {
    const phrase = outputPhrase(group);
    const withShare = lead.length
      ? lead.includes(group)
      : index === 0 && !phrase.low;
    return {
      key: group.key,
      ...phrase,
      share: withShare ? phrase.share : null,
    };
  });
  const text = parts.length
    ? `Delivered in 2025: ${parts
        .map((part) => part.figure + (part.share ? ` (${part.share})` : ""))
        .join(" · ")}`
    : "No numbers reported for 2025";
  return { parts, text };
}

function Sentence({
  parts,
}: {
  parts: ReturnType<typeof sentenceParts>["parts"];
}) {
  return (
    <>
      Delivered in 2025:{" "}
      {parts.map((part, index) => (
        <span key={part.key}>
          {index > 0 && " · "}
          {part.figure}
          {part.share &&
            (part.low ? (
              <span className="text-muted-foreground italic">
                {" "}
                ({part.share}, low coverage)
              </span>
            ) : (
              ` (${part.share})`
            ))}
        </span>
      ))}
    </>
  );
}

function OfficeRow({
  match,
  also: alsoNames,
  terms,
  focusKeys,
  onOpen,
}: {
  match: Match;
  also: string[];
  terms: string[];
  focusKeys: Set<string> | null;
  onOpen: () => void;
}) {
  const { office, matchIds } = match;
  const matched = matchIds
    ? office.records.filter((row) => matchIds.has(row.id)).slice(0, 3)
    : [];
  const lines = office.records.length;
  const meta = [
    office.money &&
      `${formatExpenditure(office.money.amount, office.money.chf)} in 2025`,
    matchIds
      ? `${matchIds.size} of ${lines} lines match`
      : `${lines} ${lines === 1 ? "line" : "lines"}`,
  ]
    .filter(Boolean)
    .join(" · ");
  const sentence = sentenceParts(office, focusKeys);
  const also = alsoNames.length
    ? `${office.headline.length ? "Also" : "Services"}: ${alsoNames.join(" · ")}`
    : null;
  const showCode = office.code && office.code !== office.shortName;
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className={`group flex w-full items-center gap-3 rounded-sm py-3 text-start ${focusRing}`}
      >
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-4">
            <span
              title={office.name}
              className={`${typography.subTitle} line-clamp-2 min-w-0 flex-1 group-hover:underline group-hover:underline-offset-4 sm:line-clamp-1`}
            >
              {showCode && <>{office.code} </>}
              <span className={showCode ? "font-normal" : undefined}>
                {office.shortName}
              </span>
            </span>
            <span
              className={`${typography.meta} hidden shrink-0 tabular-nums sm:inline`}
            >
              {meta}
            </span>
          </span>
          <span
            title={sentence.text}
            className={`${typography.body} mt-0.5 line-clamp-2 text-foreground sm:line-clamp-1 ${office.headline.length ? "" : "text-muted-foreground"}`}
          >
            {sentence.parts.length ? (
              <Sentence parts={sentence.parts} />
            ) : (
              sentence.text
            )}
          </span>
          {also && (
            <span
              title={also}
              className={`${typography.caption} line-clamp-2 sm:line-clamp-1`}
            >
              {also}
            </span>
          )}
          {matched.length > 0 && (
            <span className="mt-1 block ps-3">
              {matched.map((row) => (
                <span
                  key={row.id}
                  title={lineText(row)}
                  className={`${typography.caption} block truncate`}
                >
                  <Highlight text={lineText(row)} terms={terms} />
                </span>
              ))}
            </span>
          )}
          <span
            className={`${typography.caption} mt-0.5 block tabular-nums sm:hidden`}
          >
            {meta}
          </span>
        </span>
        <ChevronRight
          aria-hidden="true"
          className="size-4 shrink-0 text-muted-foreground group-hover:text-foreground"
        />
      </button>
    </li>
  );
}

function AreaSection({
  title,
  matches,
  common,
  terms,
  focusKeys,
  onOpen,
}: {
  title: string;
  matches: Match[];
  common: Set<string>;
  focusKeys: Set<string> | null;
  terms: string[];
  onOpen: (match: Match) => void;
}) {
  const units = matches.some((match) => !match.office.isOffice);
  const [shown, setShown] = useState(firstShown);
  const rest = matches.length - shown;
  return (
    <section aria-label={title}>
      <h2
        className="sticky z-10 flex items-baseline gap-2 border-b bg-background py-2"
        style={{ top: stickyTop }}
      >
        <span className={typography.sectionTitle}>{title}</span>
        <span className={typography.meta}>
          {matches.length}{" "}
          {units
            ? matches.length === 1
              ? "budget unit"
              : "budget units"
            : matches.length === 1
              ? "office"
              : "offices"}
        </span>
      </h2>
      <ul className="divide-y">
        {matches.slice(0, shown).map((match) => (
          <OfficeRow
            key={match.office.id}
            match={match}
            also={alsoTypes(match.office, common)}
            terms={terms}
            focusKeys={focusKeys}
            onOpen={() => onOpen(match)}
          />
        ))}
      </ul>
      {rest > 0 && (
        <button
          type="button"
          onClick={() => setShown(shown + pageSize)}
          className={`${typography.meta} mt-1 rounded-sm py-2 text-foreground underline underline-offset-4 hover:decoration-2 ${focusRing}`}
        >
          {rest <= pageSize
            ? `Show all ${matches.length}`
            : `Show ${pageSize} more of ${matches.length}`}
        </button>
      )}
    </section>
  );
}

const overviewTypes = [
  [
    "Conference and secretariat services for meetings (number of three-hour meetings)",
    "three-hour meetings with conference services",
  ],
  ["Seminars, workshops and training events (number of days)", "training days"],
  ["Publications (number of publications)", "publications"],
] as const;

/** "In numbers" sentence over the offices shown (the shared totals when
 * nothing is filtered); null when none of them reports these outputs. */
function overviewSentence(offices: Office[], filtered: boolean) {
  const rows = offices.flatMap((office) => office.records);
  const parts = overviewTypes.flatMap(([subcategory, noun]) => {
    const total = aggregate2025(
      rows.filter(
        (row) =>
          row.kind === "numeric" && row.standardizedSubcategory === subcategory,
      ),
    );
    return total.actualLines ? [`${formatQuantity(total.actual)} ${noun}`] : [];
  });
  if (!parts.length) return null;
  const list =
    parts.length > 1
      ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`
      : parts[0];
  const who = filtered
    ? offices.length === 1
      ? "the office shown"
      : "the offices shown"
    : "the offices and budget units below";
  return `In 2025 ${who} delivered ${list}.`;
}

export default function View({ budget, context }: DeliverableViewProps) {
  const { data, failed, retry } = useDeliverables();
  const [query, setQuery] = useState("");
  const [topics, setTopics] = useState<string[]>([]);
  const [selected, setSelected] = useState<Match | null>(null);
  const [tab, setTab] = useState<PanelTab>("numbers");

  const offices = useMemo(
    () => (data ? buildOffices(data.records, budget) : []),
    [data, budget],
  );

  const common = useMemo(
    () => commonNarrativeTypes(offices.filter((office) => office.isOffice)),
    [offices],
  );

  /** Output types the search names ("training", "publications"). */
  const focusKeys = useMemo(() => {
    const terms = searchTerms(query);
    if (!terms.length) return null;
    const keys = new Set<string>();
    for (const office of offices)
      for (const group of office.groups)
        if (
          !keys.has(group.key) &&
          terms.every((term) => outputSearchText(group).includes(term))
        )
          keys.add(group.key);
    return keys.size ? keys : null;
  }, [offices, query]);

  const areaOrder = useMemo(
    () => [
      ...context.priorities.map((priority) => ({
        name: priority.name,
        shortName: priority.shortName,
      })),
      { name: otherPriority, shortName: otherPriority },
    ],
    [context.priorities],
  );

  const matches = useMemo(() => {
    const terms = searchTerms(query);
    if (!terms.length)
      return offices.map((office): Match => ({ office, matchIds: null }));
    return offices.flatMap((office): Match[] => {
      if (terms.every((term) => office.nameText.includes(term)))
        return [{ office, matchIds: null }];
      const ids = office.records
        .filter((row) => {
          const text = `${office.recordText.get(row.id)} ${office.nameText}`;
          return terms.every((term) => text.includes(term));
        })
        .map((row) => row.id);
      return ids.length ? [{ office, matchIds: new Set(ids) }] : [];
    });
  }, [offices, query]);

  if (!data)
    return (
      <div className="py-8">
        <p className={typography.body} role={failed ? "alert" : "status"}>
          {failed
            ? "Deliverables could not be loaded."
            : "Loading deliverables…"}
        </p>
        {failed && (
          <Button className="focus-visible:outline-solid" onClick={retry}>
            Try again
          </Button>
        )}
      </div>
    );

  const topicOptions = areaOrder
    .map((area) => ({
      value: area.name,
      label: area.shortName,
      count: matches.filter((match) => match.office.priority === area.name)
        .length,
    }))
    .filter(
      (option) =>
        option.count > 0 ||
        topics.includes(option.value) ||
        offices.some((office) => office.priority === option.value),
    );
  const visible = matches.filter(
    (match) => !topics.length || topics.includes(match.office.priority),
  );
  const areas = areaOrder
    .map((area) => ({
      ...area,
      matches: visible.filter((match) => match.office.priority === area.name),
    }))
    .filter((area) => area.matches.length);
  const terms = searchTerms(query);
  const filtered = terms.length > 0 || topics.length > 0;
  const overview = overviewSentence(
    visible.map((match) => match.office),
    filtered,
  );
  const officeCount = visible.filter((match) => match.office.isOffice).length;
  const unitCount = visible.length - officeCount;
  const lineCount = visible.reduce(
    (sum, match) => sum + (match.matchIds?.size ?? match.office.records.length),
    0,
  );
  const filterKey = JSON.stringify([query, topics]);

  return (
    <section aria-label="Office profiles" className="pb-16">
      {overview && (
        <p className={`${typography.prose} mt-6 max-w-[70ch]`}>{overview}</p>
      )}
      <div className="my-5 flex flex-wrap items-center gap-2">
        <div className="w-full min-w-0 sm:w-auto sm:min-w-[min(100%,16rem)] sm:flex-1">
          <SearchInput
            variant="border-bottom"
            aria-label="Search offices and deliverables"
            placeholder="Search offices or deliverables…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            showClear
            onClear={() => setQuery("")}
          />
        </div>
        <FilterPopover
          label="Topic"
          options={topicOptions}
          selected={topics}
          onChange={setTopics}
          className={`border-border bg-secondary text-foreground hover:bg-secondary/80 any-pointer-coarse:min-h-11 ${topics.length ? "bg-muted" : ""}`}
        />
      </div>
      <p className={`${typography.meta} mb-4`} role="status">
        {officeCount} {officeCount === 1 ? "office" : "offices"}
        {unitCount > 0 &&
          ` · ${unitCount} other budget ${unitCount === 1 ? "unit" : "units"}`}{" "}
        · {lineCount.toLocaleString("en")} lines
      </p>
      <div className="space-y-10">
        {areas.map((area) => (
          <AreaSection
            key={`${area.name}-${filterKey}`}
            title={area.shortName}
            matches={area.matches}
            common={common}
            terms={terms}
            focusKeys={focusKeys}
            onOpen={(match) => {
              const rows = match.office.records.filter(
                (row) => !match.matchIds || match.matchIds.has(row.id),
              );
              const numeric = rows.filter(
                (row) => row.kind === "numeric",
              ).length;
              setTab(numeric >= rows.length - numeric ? "numbers" : "services");
              setSelected(match);
            }}
          />
        ))}
      </div>
      {!areas.length && (
        <p className={`${typography.body} py-8`}>
          No offices or deliverables match.{" "}
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setTopics([]);
            }}
            className={`rounded-sm underline underline-offset-4 hover:decoration-2 ${focusRing}`}
          >
            Clear search and filters
          </button>
        </p>
      )}
      <OfficePanel
        office={selected?.office ?? null}
        matchIds={selected?.matchIds ?? null}
        query={query}
        tab={tab}
        onTab={setTab}
        onClose={() => setSelected(null)}
        budget={budget}
        context={context}
      />
    </section>
  );
}
