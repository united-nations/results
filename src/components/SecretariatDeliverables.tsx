"use client";

import {
  type ReactNode,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Info, SlidersHorizontal } from "lucide-react";
import { Button } from "@un-eosg/ui/components/button";
import { ExternalLink } from "@un-eosg/ui/components/external-link";
import * as Popover from "@radix-ui/react-popover";
import { Tooltip } from "@un-eosg/ui/components/tooltip";
import { SearchInput } from "@un-eosg/ui/components/search-input";
import { SegmentedControl } from "@un-eosg/ui/components/segmented-control";
import { FilterPopover } from "@un-eosg/ui/components/filter-popover";
import { typography } from "@un-eosg/ui/typography";
import { HierarchyCategoryLabel } from "@/components/HierarchyCategoryLabel";
import { usePublicJson } from "@/hooks/usePublicJson";
import { normalizeSearchText, searchTerms } from "@/lib/search-text";
import {
  ResultsAccordion,
  ResultsHierarchySection,
  SecretariatCardGrid,
} from "@/components/SecretariatDisplay";
import type { SecretariatBudget } from "@/lib/secretariat-budget";
import type { SecretariatMandates } from "@/lib/secretariat-mandates";
import styles from "./ResultsExplorerControls.module.css";
import cardStyles from "./ResultCard.module.css";

type Observation = {
  year: number;
  measure: string;
  value: number | null;
  raw: string;
  note: string;
};
type Deliverable = {
  id: string;
  kind: "numeric" | "narrative";
  title: string;
  description: string;
  unit: string;
  entity: { id: string; name: string; code: string | null };
  priority: string;
  programme: string;
  budgetSection: {
    id: string;
    number: string;
    name: string;
    programme?: { number: number; title: string } | null;
  };
  subprogramme?: { id: string; name: string };
  component?: string | null;
  detailsAvailable?: boolean;
  category: string;
  categoryCode: string;
  standardizedSubcategory: string | null;
  hierarchy: string;
  table: string;
  symbol: string;
  observations: Observation[];
  source: string;
  attribution: string;
};
type Snapshot = { edition: number; records: Deliverable[] };
const number = new Intl.NumberFormat("en", { maximumFractionDigits: 2 });

function narrativeParts(item: Deliverable) {
  const text = item.description.trim() || item.title.trim();
  const separator = text.indexOf(":");
  const label = separator > 0 ? text.slice(0, separator).trim() : "";
  return { label, body: label ? text.slice(separator + 1).trim() : text };
}

// Preserve list markers and source spellings such as eTrade and iSeek.
function capitalizeNarrativeStart(text: string) {
  return text.replace(
    /^((?:\([a-z]\)\s+)?[“"'‘]*)(\p{Ll}[\p{L}\p{N}]*)/u,
    (original, prefix: string, word: string) =>
      /\p{Lu}/u.test(word) ||
      /^(?:https?|www)[.:]/i.test(text.slice(prefix.length))
        ? original
        : prefix + word[0].toUpperCase() + word.slice(1),
  );
}

function NarrativeText({ item }: { item: Deliverable }) {
  const { body } = narrativeParts(item);
  const parts = body
    .split(";")
    .map((part) => capitalizeNarrativeStart(part.trim()))
    .filter(Boolean);
  if (parts.length < 2)
    return (
      <p className={typography.body}>
        {parts[0] ?? "No further detail reported."}
      </p>
    );
  return (
    <ul
      className={`${typography.body} list-disc space-y-2 ps-4 marker:text-muted-foreground`}
    >
      {parts.map((part, index) => (
        <li key={index}>{part}</li>
      ))}
    </ul>
  );
}

function sourceHeading(item: Deliverable) {
  return (
    item.standardizedSubcategory ??
    (item.kind === "narrative" ? "No explicit subcategory" : "Unit unspecified")
  );
}

function reportedQuantity(rows: Deliverable[], year: number, measure: string) {
  let total = 0;
  let count = 0;
  for (const row of rows) {
    const value = row.observations.find(
      (entry) => entry.year === year && entry.measure === measure,
    )?.value;
    if (value != null) {
      total += value;
      count++;
    }
  }
  return { total, count };
}

const periods = [
  { year: 2025, measure: "planned" },
  { year: 2025, measure: "actual" },
  { year: 2026, measure: "planned" },
  { year: 2027, measure: "planned" },
] as const;

function QuantityChart({ rows }: { rows: Deliverable[] }) {
  const bars = periods.map((period) => ({
    ...period,
    ...reportedQuantity(rows, period.year, period.measure),
  }));
  const maximum = Math.max(1, ...bars.map((bar) => bar.total));
  const labels = bars.map(
    ({ year, measure, total, count }) =>
      `${year} ${measure}: ${count ? number.format(total) : "Not reported"}${rows.length > 1 ? ` (${count}/${rows.length} lines)` : ""}`,
  );
  return (
    <Tooltip
      content={
        <span className="block tabular-nums">
          {labels.map((label) => (
            <span key={label} className="block">
              {label}
            </span>
          ))}
        </span>
      }
    >
      <span
        tabIndex={0}
        aria-label="Reported quantities"
        role="group"
        className="ms-auto inline-flex h-6 shrink-0 items-end rounded-sm focus-visible:outline-2 focus-visible:outline-un-blue"
      >
        {bars.map(({ year, measure, total }, index) => (
          <span
            key={year + measure}
            role="img"
            aria-label={labels[index]}
            className={`flex h-full w-2 items-end ${index > 1 ? "ms-1.5" : ""}`}
          >
            <span
              aria-hidden="true"
              className={`w-full rounded-t-[1px] ${measure === "actual" ? "bg-un-blue" : "bg-neutral-control"}`}
              style={{ height: `${(100 * total) / maximum}%` }}
            />
          </span>
        ))}
      </span>
    </Tooltip>
  );
}

function AchievementPair({ rows }: { rows: Deliverable[] }) {
  const actual = reportedQuantity(rows, 2025, "actual");
  const planned = reportedQuantity(rows, 2025, "planned");
  const achieved = actual.count ? number.format(actual.total) : "—";
  const target = planned.count ? number.format(planned.total) : "—";
  const unit = rows[0].unit.replace(/^number of /i, "") || "unit unspecified";
  const description = `${unit}, 2025 achieved: ${actual.count ? achieved : "Not reported"} (${actual.count}/${rows.length} lines). Targeted: ${planned.count ? target : "Not reported"} (${planned.count}/${rows.length} lines).`;
  return (
    <Tooltip content={description}>
      <span
        tabIndex={0}
        role="img"
        aria-label={description}
        className={`min-w-0 font-normal text-muted-foreground ${typography.numeric}`}
      >
        <span className="whitespace-nowrap">
          <span className="font-semibold text-un-blue-text">{achieved}</span> /{" "}
          {target}
        </span>
        <span className={typography.caption}> {unit}</span>
      </span>
    </Tooltip>
  );
}

function Subcategory({
  heading,
  rows,
  children,
}: {
  heading: string;
  rows: Deliverable[];
  children: ReactNode;
}) {
  const unit = rows[0].unit;
  const comparable =
    unit && rows.every((row) => row.kind === "numeric" && row.unit === unit);
  const suffix = ` (${unit})`;
  const title =
    comparable && heading.endsWith(suffix)
      ? heading.slice(0, -suffix.length)
      : heading;
  return (
    <ResultsHierarchySection
      title={title}
      toggleLabel={comparable ? heading : undefined}
      kind="section"
      category="Deliverable subcategory"
      level={3}
      expandable
      actions={
        comparable && (
          <>
            <AchievementPair rows={rows} />
            <QuantityChart rows={rows} />
          </>
        )
      }
    >
      <div className="space-y-6">{children}</div>
    </ResultsHierarchySection>
  );
}

function DeliverableCard({ item }: { item: Deliverable }) {
  return (
    <article
      tabIndex={-1}
      className="h-full min-w-0 rounded-[5px] border border-border bg-background text-foreground"
    >
      <div className={cardStyles.content}>
        {item.kind === "narrative" ? (
          <NarrativeText item={item} />
        ) : (
          <h6
            className={`${typography.body} font-normal break-words text-foreground`}
          >
            {item.title}
            <HierarchyCategoryLabel category="Deliverable" />
          </h6>
        )}
        <div className={cardStyles.footer}>
          {item.kind === "numeric" && (
            <div className="flex items-end justify-between gap-2">
              <AchievementPair rows={[item]} />
              <QuantityChart rows={[item]} />
            </div>
          )}
          <div
            className={`${typography.caption} flex items-center justify-between gap-2`}
          >
            <p className={cardStyles.metadata} title={item.entity.name}>
              {item.entity.code || item.entity.name}
            </p>
            <Popover.Root>
              <Popover.Trigger asChild>
                <button
                  type="button"
                  aria-label="Source information"
                  className="inline-flex size-8 shrink-0 items-center justify-center rounded-md hover:bg-muted"
                >
                  <Info aria-hidden="true" className="size-4" />
                </button>
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Content
                  aria-label="Source information"
                  side="top"
                  align="end"
                  sideOffset={4}
                  collisionPadding={12}
                  className={`z-50 max-w-[min(20rem,90vw)] rounded-md border bg-background p-3 shadow-md ${typography.caption}`}
                >
                  <ExternalLink
                    href={item.source}
                    className="mt-1 inline-block underline underline-offset-2"
                  >
                    {item.symbol}
                    {item.table ? ` · Table ${item.table}` : ""}
                  </ExternalLink>
                  {(item.observations.some((entry) => entry.note) ||
                    item.attribution === "source-unit") && (
                    <div className="mt-2">
                      {item.attribution === "source-unit" && (
                        <p className="mt-1">
                          Shown under the budget unit as printed in the source.
                        </p>
                      )}
                      {[
                        ...new Set(
                          item.observations
                            .map((entry) => entry.note)
                            .filter(Boolean),
                        ),
                      ].map((note) => (
                        <p key={note} className="mt-1">
                          {note}
                        </p>
                      ))}
                    </div>
                  )}
                </Popover.Content>
              </Popover.Portal>
            </Popover.Root>
          </div>
        </div>
      </div>
    </article>
  );
}

export function SecretariatDeliverables({
  budget,
  mandates,
}: {
  budget?: SecretariatBudget;
  mandates?: SecretariatMandates;
}) {
  const { data, failed, retry } = usePublicJson<Snapshot>(
    "/data/secretariat-deliverables-2027.json",
  );
  const [query, setQuery] = useState("");
  const [type, setType] = useState("all");
  const [categories, setCategories] = useState<string[]>([]);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filtersId = useId();
  const controlsRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const [pointerLeft, setPointerLeft] = useState(24);
  const selectedCount = categories.length + (type === "all" ? 0 : 1);
  useLayoutEffect(() => {
    if (!filtersOpen) return;
    const controls = controlsRef.current;
    const toggle = toggleRef.current;
    if (!controls || !toggle) return;
    const measure = () => {
      const box = controls.getBoundingClientRect();
      const button = toggle.getBoundingClientRect();
      setPointerLeft(
        Math.max(
          12,
          Math.min(box.width - 12, button.left + button.width / 2 - box.left),
        ),
      );
    };
    const observer = new ResizeObserver(measure);
    observer.observe(controls);
    observer.observe(toggle);
    measure();
    return () => observer.disconnect();
  }, [filtersOpen, selectedCount]);
  if (!data)
    return (
      <div className="py-8">
        <p className={typography.body} role={failed ? "alert" : "status"}>
          {failed
            ? "Deliverables could not be loaded."
            : "Loading deliverables…"}
        </p>
        {failed && <Button onClick={retry}>Try again</Button>}
      </div>
    );
  const terms = searchTerms(query);
  const records = data.records.map((item) => ({
    ...item,
    heading: sourceHeading(item),
    scopeAvailable: item.attribution !== "source-unit",
    detailsAvailable:
      item.attribution !== "source-unit" && item.detailsAvailable !== false,
    reference: {
      entity: item.entity.id,
      context: { entity: item.entity, subprogramme: item.subprogramme },
    },
  }));
  const matching = records.filter(
    (item) =>
      (type === "all" || item.kind === type) &&
      terms.every((term) =>
        normalizeSearchText(
          `${item.kind === "narrative" ? item.description || item.title : item.title} ${item.entity.name} ${item.entity.code} ${item.programme} ${item.component ?? ""} ${item.budgetSection.name} ${item.budgetSection.programme ? `Programme ${item.budgetSection.programme.number} ${item.budgetSection.programme.title}` : "No numbered programme"} ${item.priority} ${item.category} ${item.heading} ${item.unit}`,
        ).includes(term),
      ),
  );
  const items = matching.filter(
    (item) => !categories.length || categories.includes(item.categoryCode),
  );
  const categoryOptions = [
    ...new Map(
      data.records.map((item) => [item.categoryCode, item.category]),
    ).entries(),
  ]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([value, label]) => ({
      value,
      label: `${value}. ${label}`,
      count: matching.filter((item) => item.categoryCode === value).length,
    }));
  const display = (rows: typeof items) => (
    <SecretariatCardGrid
      key={JSON.stringify([query, type, categories])}
      records={rows}
      allRecords={records}
      label="Deliverables"
      budget={budget}
      mandates={mandates}
      focusItemSelector="article"
      renderItem={(item) => (
        <li key={item.id} className="min-w-0">
          <DeliverableCard item={item} />
        </li>
      )}
    />
  );
  return (
    <section aria-label="Secretariat deliverables">
      <div ref={controlsRef} className="my-5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-full min-w-0 sm:w-auto sm:min-w-[min(100%,16rem)] sm:flex-1">
            <SearchInput
              variant="border-bottom"
              aria-label="Search deliverables"
              placeholder="Search deliverables or entities…"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
              }}
              showClear
              onClear={() => {
                setQuery("");
              }}
            />
          </div>
          <Button
            ref={toggleRef}
            variant="secondary"
            aria-expanded={filtersOpen}
            aria-controls={filtersId}
            className={`h-9 border border-border text-foreground max-sm:has-[>svg]:px-2.5 any-pointer-coarse:min-h-11 ${filtersOpen ? "bg-muted" : ""}`}
            onClick={() => setFiltersOpen((open) => !open)}
          >
            <SlidersHorizontal className="size-4" aria-hidden="true" />
            Filters{selectedCount ? ` (${selectedCount})` : ""}
          </Button>
        </div>
        <div
          id={filtersId}
          className={styles.filterDisclosure}
          data-open={filtersOpen}
          aria-hidden={!filtersOpen}
          inert={!filtersOpen}
        >
          <div className={styles.filterClip}>
            <div className="relative mt-1.5 rounded-md border border-border bg-background p-3">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -top-[5px] size-2.5 -translate-x-1/2 rotate-45 border-s border-t border-border bg-background"
                style={{ left: pointerLeft }}
              />
              <div className="flex flex-wrap items-center gap-2">
                <FilterPopover
                  label="Deliverable category"
                  options={categoryOptions}
                  selected={categories}
                  onChange={setCategories}
                  className={`border-border bg-secondary text-foreground hover:bg-secondary/80 any-pointer-coarse:min-h-11 ${categories.length ? "bg-muted" : ""}`}
                />
                <SegmentedControl
                  label="Deliverable type"
                  value={type}
                  onValueChange={setType}
                  options={[
                    { value: "all", label: "All deliverables" },
                    { value: "numeric", label: "Numerical" },
                    { value: "narrative", label: "Narrative" },
                  ]}
                />
                {(selectedCount > 0 || query.trim()) && (
                  <Button
                    variant="link"
                    size="sm"
                    className="text-foreground"
                    onClick={() => {
                      setCategories([]);
                      setType("all");
                      setQuery("");
                    }}
                  >
                    Clear all
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
      <p
        className={`${typography.caption} mb-4 text-muted-foreground`}
        role="status"
      >
        {items.length} deliverables
      </p>
      <ResultsAccordion
        key={JSON.stringify([query, type, categories])}
        level={2}
        category="Deliverable category"
        defaultOpen={false}
        items={[...Map.groupBy(items, (row) => row.categoryCode)]
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([code, rows]) => ({
            id: code,
            title: `${code}. ${rows[0].category}`,
            content: (
              <div className="space-y-6">
                {[...Map.groupBy(rows, (row) => row.heading)].map(
                  ([heading, subrows]) => (
                    <Subcategory key={heading} heading={heading} rows={subrows}>
                      {[
                        ...Map.groupBy(
                          subrows,
                          (row) => row.budgetSection.programme?.number ?? null,
                        ),
                      ]
                        .sort(([a], [b]) => (a ?? Infinity) - (b ?? Infinity))
                        .map(([number, entries]) => {
                          const programme = entries[0].budgetSection.programme;
                          return (
                            <ResultsHierarchySection
                              key={number ?? "unnumbered"}
                              title={
                                programme
                                  ? programme.title
                                  : "No numbered programme"
                              }
                              level={4}
                              kind="category"
                              category={
                                programme ? "Programme" : "Unnumbered sections"
                              }
                              actions={
                                entries[0].kind === "numeric" &&
                                entries[0].unit &&
                                entries.every(
                                  (row) => row.unit === entries[0].unit,
                                ) && <AchievementPair rows={entries} />
                              }
                            >
                              <div className="space-y-6">
                                {[
                                  ...Map.groupBy(
                                    entries,
                                    (row) =>
                                      row.subprogramme?.id ?? row.programme,
                                  ),
                                ].map(([id, lines]) => (
                                  <ResultsHierarchySection
                                    key={id}
                                    title={
                                      lines[0].subprogramme?.name ??
                                      lines[0].programme
                                    }
                                    level={5}
                                    kind="subprogramme"
                                    category={
                                      lines[0].subprogramme
                                        ? "Subprogramme"
                                        : lines[0].programme ===
                                            "Programme-wide deliverables"
                                          ? "Programme-wide scope"
                                          : "Entity-wide scope"
                                    }
                                    leaf
                                    actions={
                                      lines[0].kind === "numeric" &&
                                      lines[0].unit &&
                                      lines.every(
                                        (row) => row.unit === lines[0].unit,
                                      ) && <AchievementPair rows={lines} />
                                    }
                                  >
                                    {display(lines)}
                                  </ResultsHierarchySection>
                                ))}
                              </div>
                            </ResultsHierarchySection>
                          );
                        })}
                    </Subcategory>
                  ),
                )}
              </div>
            ),
          }))}
      />
      {!items.length && (
        <p className={`${typography.body} py-8`}>
          No deliverables match these filters.
        </p>
      )}
    </section>
  );
}
