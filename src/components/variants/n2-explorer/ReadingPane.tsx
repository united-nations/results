"use client";

import { useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import { Button } from "@un-eosg/ui/components/button";
import { SegmentedControl } from "@un-eosg/ui/components/segmented-control";
import { typography } from "@un-eosg/ui/typography";
import { BudgetResultPreview } from "@/components/BudgetResultPreview";
import { ResultThumbnail } from "@/components/ResultThumbnail";
import { displayLocationCodes } from "@/lib/result-location-coverage";
import { SecretariatBudgetAmount } from "@/components/SecretariatBudgetAmount";
import { SecretariatMandateCount } from "@/components/SecretariatMandateCount";
import {
  SecretariatDetailsSidebar,
  secretariatDetailsTargets,
} from "@/components/SecretariatDetailsSidebar";
import type { ExplorerResult } from "@/lib/result-explorer";
import type { SecretariatContext } from "@/lib/secretariat-context";
import {
  openBudgetLink,
  type SecretariatBudget,
} from "@/lib/secretariat-budget";
import {
  sectionMandatesHref,
  type SecretariatMandates,
} from "@/lib/secretariat-mandates";
import {
  entityLabel,
  headlineOrder,
  unitFunding,
  type ProgrammeUnit,
} from "../shared/units";
import { readingOptions } from "./Navigator";
import {
  ancestors,
  locationCount,
  unitLabel,
  type KindFilter,
  type Reading,
  type TreeNode,
} from "./tree";

const unitPage = 12;

type Shared = {
  edition: number;
  budget: SecretariatBudget;
  mandates: SecretariatMandates;
  context: SecretariatContext;
  kind: KindFilter;
  onKindChange: (kind: KindFilter) => void;
  onSelect: (path: string | null) => void;
};

const matchesKind = (kind: KindFilter) => (result: ExplorerResult) =>
  kind === "all" || result.kind === kind;

function KindControl({
  kind,
  onKindChange,
  edition,
}: Pick<Shared, "kind" | "onKindChange" | "edition">) {
  return (
    <SegmentedControl
      label="Show results"
      value={kind}
      onValueChange={(value) => onKindChange(value as KindFilter)}
      options={[
        { value: "all", label: "All" },
        { value: "performance", label: `Achieved (${edition - 2})` },
        { value: "planned", label: `Planned (${edition})` },
      ]}
    />
  );
}

function Funding({
  results,
  title,
  budget,
  mandates,
  details,
  includeSubprogrammes = true,
  entityLevel = false,
}: {
  results: ExplorerResult[];
  title: string;
  budget: SecretariatBudget;
  mandates: SecretariatMandates;
  details: boolean;
  includeSubprogrammes?: boolean;
  /** An entity with several subprogramme scopes: show no mandates box. */
  entityLevel?: boolean;
}) {
  const { money, mandates: found } = unitFunding(budget, mandates, results);
  const section = results[0]?.budgetSection?.number;
  // Subprogramme scopes can share mandates, so their counts cannot be added.
  // At entity level the subprogramme headers below carry the exact counts.
  const scopes: typeof found | null =
    entityLevel && found.scopes.length > 1 ? null : found;
  const link = openBudgetLink(budget, money.nodeIds);
  // A single scope with no counted mandates still links, as "Mandates".
  const empty =
    scopes?.scopes.length === 1 && !scopes.unmatched && !scopes.scopes[0].count;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {money.amount === null ? (
        <span className={`${typography.caption} px-2`}>
          Expenditure not reported
        </span>
      ) : (
        <SecretariatBudgetAmount
          amount={money.amount}
          partial={money.partial}
          values={money.values}
          chf={money.chf}
          href={link.href}
          destination={link.label}
          fluid
        />
      )}
      {section && scopes && (
        <SecretariatMandateCount
          scopes={scopes.scopes}
          unmatched={scopes.unmatched || empty}
          fallbackHref={
            empty
              ? scopes.scopes[0].href
              : sectionMandatesHref(mandates, section)
          }
          fluid
        />
      )}
      {details && (
        <SecretariatDetailsSidebar
          title={title}
          targets={secretariatDetailsTargets(results, includeSubprogrammes)}
        />
      )}
    </div>
  );
}

function locationLabel(result: ExplorerResult) {
  if (result.locations === "global") return "Global reach";
  const count = Array.isArray(result.locations)
    ? new Set(displayLocationCodes(result.locations)).size
    : 0;
  return count ? `${count} ${count === 1 ? "location" : "locations"}` : "";
}

/** A card on wide screens, a compact two-line row on narrow ones. */
function ResultItem({
  result,
  edition,
}: {
  result: ExplorerResult;
  edition: number;
}) {
  const where = locationLabel(result);
  return (
    <BudgetResultPreview
      summary={result.reference}
      edition={edition}
      focusGroup={result.priority}
      trigger={
        <button
          type="button"
          title={result.title}
          aria-label={`${result.organization}: ${result.title}`}
          className="flex h-full w-full flex-col gap-2 border-b border-border py-2.5 text-start transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-un-blue md:rounded md:border md:p-3 md:hover:border-muted-foreground md:focus-visible:outline-offset-2"
        >
          <span className={`${typography.body} line-clamp-2 text-foreground`}>
            {result.title}
          </span>
          {(result.thumbnail || where) && (
            <span className="mt-auto hidden items-end justify-between gap-3 md:flex">
              <span className={`${typography.caption} shrink-0`}>{where}</span>
              {result.thumbnail && (
                <span
                  aria-hidden
                  className="block h-8 w-28 min-w-0 shrink [--tile-color:var(--muted-foreground)] [&_svg]:m-0 [&_svg]:block [&_svg]:h-8 [&_svg]:w-full"
                >
                  <ResultThumbnail data={result.thumbnail} />
                </span>
              )}
            </span>
          )}
        </button>
      }
    />
  );
}

function ResultGrid({
  results,
  edition,
}: {
  results: ExplorerResult[];
  edition: number;
}) {
  return (
    <ul className="border-t border-border md:grid md:grid-cols-2 md:gap-2 md:border-0 xl:grid-cols-3">
      {results.map((result) => (
        <li key={result.id} className="min-w-0">
          <ResultItem result={result} edition={edition} />
        </li>
      ))}
    </ul>
  );
}

function unitMeta(unit: ProgrammeUnit) {
  const code = entityLabel(unit.entity);
  return [
    code !== unitLabel(unit) ? code : null,
    unit.subprogrammeId && unit.number ? `Subprogramme ${unit.number}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

function UnitGroups({
  node,
  restrict,
  shared,
  findUnitPath,
}: {
  node: TreeNode;
  restrict: ((result: ExplorerResult) => boolean) | null;
  shared: Shared;
  findUnitPath: (unit: ProgrammeUnit) => string | null;
}) {
  const [shown, setShown] = useState(unitPage);
  const byPlace = node.kind === "place" || node.parent?.kind === "place";
  const groups = useMemo(() => {
    const kindMatch = matchesKind(shared.kind);
    return node.units.flatMap((unit) => {
      const results = unit.results.filter(
        (result) =>
          (!node.filter || node.filter(result)) &&
          kindMatch(result) &&
          (!restrict || restrict(result)),
      );
      if (!results.length) return [];
      // In a place, results about fewer places come first.
      if (byPlace) results.sort((a, b) => locationCount(a) - locationCount(b));
      return [{ unit, results }];
    });
  }, [node, restrict, shared.kind, byPlace]);

  if (!groups.length)
    return (
      <p className={`${typography.meta} py-6`}>
        No results here
        {shared.kind !== "all" ? " with this filter" : ""}.{" "}
        {shared.kind !== "all" && (
          <button
            type="button"
            className="rounded-sm text-un-blue-text underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-un-blue"
            onClick={() => shared.onKindChange("all")}
          >
            Show all results
          </button>
        )}
      </p>
    );

  if (node.kind === "unit")
    return (
      <div className="pt-2">
        <ResultGrid results={groups[0].results} edition={shared.edition} />
      </div>
    );

  const visible = groups.slice(0, shown);
  const remaining = groups.length - visible.length;
  return (
    <div>
      {visible.map(({ unit, results }) => {
        const path = findUnitPath(unit);
        return (
          <section key={unit.key} aria-label={unit.name} className="pb-4">
            <div
              className="sticky z-10 flex flex-wrap items-center gap-x-4 gap-y-1 bg-background pt-2 pb-1.5"
              style={{ top: "var(--site-header-height, 0px)" }}
            >
              <h3 className="flex min-w-48 flex-1 items-baseline gap-2">
                {path ? (
                  <button
                    type="button"
                    onClick={() => shared.onSelect(path)}
                    title={unit.name}
                    className={`${typography.body} min-w-0 truncate text-start font-medium text-foreground hover:text-un-blue-text hover:underline hover:underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-un-blue`}
                  >
                    {unitLabel(unit)}
                  </button>
                ) : (
                  <span
                    title={unit.name}
                    className={`${typography.body} min-w-0 truncate font-medium`}
                  >
                    {unitLabel(unit)}
                  </span>
                )}
                <span className={`${typography.caption} shrink-0`}>
                  {unitMeta(unit)}
                </span>
              </h3>
              <Funding
                results={unit.results}
                title={unit.name}
                budget={shared.budget}
                mandates={shared.mandates}
                details={false}
              />
            </div>
            <div>
              <ResultGrid results={results} edition={shared.edition} />
            </div>
          </section>
        );
      })}
      {remaining > 0 && (
        <div className="flex justify-center pb-6">
          <Button
            variant="outline"
            onClick={() => setShown((count) => count + unitPage)}
          >
            Show {Math.min(unitPage, remaining)} more programmes
            <span className={typography.caption}>{remaining} not shown</span>
          </Button>
        </div>
      )}
    </div>
  );
}

function nodeContext(node: TreeNode, context: SecretariatContext) {
  switch (node.kind) {
    case "priority":
      return (
        context.priorities.find((entry) => entry.name === node.priority)
          ?.goals[0] ?? null
      );
    case "unit":
      return node.units[0].objective;
    case "entity":
      return node.entityId
        ? (context.units[`${node.entityId}:entity`]?.objective ?? null)
        : null;
    default:
      return null;
  }
}

function nodeMeta(node: TreeNode) {
  switch (node.kind) {
    case "unit": {
      const unit = node.units[0];
      return [
        unitMeta(unit),
        unit.section ? `Section ${unit.section.number}` : null,
      ]
        .filter(Boolean)
        .join(" · ");
    }
    case "entity":
      return [
        node.label !== node.title ? node.label : null,
        node.sectionNumber ? `Section ${node.sectionNumber}` : null,
      ]
        .filter(Boolean)
        .join(" · ");
    case "priority":
      return node.title !== node.label ? node.title : null;
    case "section":
      return node.parent?.title ?? null;
    case "beneficiary":
      return node.parent ? node.title : null;
    case "search": {
      const units = node.units.length;
      return `${node.results.length} ${node.results.length === 1 ? "result" : "results"} in ${units} ${units === 1 ? "programme" : "programmes"}`;
    }
    default:
      return null;
  }
}

export function NodePane({
  node,
  restrict,
  query,
  shared,
  findUnitPath,
  onClearQuery,
}: {
  node: TreeNode;
  restrict: ((result: ExplorerResult) => boolean) | null;
  query: string;
  shared: Shared;
  findUnitPath: (unit: ProgrammeUnit) => string | null;
  onClearQuery: () => void;
}) {
  const paragraph = nodeContext(node, shared.context);
  const meta = nodeMeta(node);
  const funded =
    node.kind === "unit" || node.kind === "entity" || node.kind === "section";
  const title =
    node.kind === "unit"
      ? node.units[0].name
      : node.kind === "priority"
        ? node.label
        : node.title;
  const totalCount = node.counts[shared.kind];
  const shownCount = node.results.filter(
    (result) =>
      matchesKind(shared.kind)(result) && (!restrict || restrict(result)),
  ).length;
  return (
    <article aria-label={title}>
      <header className="space-y-3 pb-4">
        {node.kind === "search" ? (
          <button
            type="button"
            onClick={onClearQuery}
            className={`${typography.caption} rounded-sm text-un-blue-text hover:underline hover:underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-un-blue`}
          >
            Clear search
          </button>
        ) : (
          <nav aria-label="Breadcrumb">
            <ol
              className={`${typography.caption} flex flex-wrap items-center gap-x-1`}
            >
              <li>
                <button
                  type="button"
                  onClick={() => shared.onSelect(null)}
                  className="rounded-sm text-un-blue-text hover:underline hover:underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-un-blue"
                >
                  Overview
                </button>
              </li>
              {ancestors(node).map((ancestor) => (
                <li
                  key={ancestor.path}
                  className="flex min-w-0 items-center gap-x-1"
                >
                  <ChevronRight
                    aria-hidden
                    className="size-3 shrink-0 rtl:-scale-x-100"
                  />
                  <button
                    type="button"
                    onClick={() => shared.onSelect(ancestor.path)}
                    title={ancestor.title}
                    className="max-w-64 truncate rounded-sm text-un-blue-text hover:underline hover:underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-un-blue"
                  >
                    {ancestor.label}
                  </button>
                </li>
              ))}
            </ol>
          </nav>
        )}
        <div>
          <h2 className={typography.sectionTitle}>{title}</h2>
          {meta && <p className={`${typography.meta} mt-1`}>{meta}</p>}
        </div>
        {paragraph && (
          <p className={`${typography.body} max-w-3xl text-foreground`}>
            {paragraph}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          {funded ? (
            <Funding
              results={node.results}
              title={title}
              budget={shared.budget}
              mandates={shared.mandates}
              details
              includeSubprogrammes={node.kind !== "section"}
              entityLevel={node.kind === "entity"}
            />
          ) : (
            <span />
          )}
          <KindControl
            kind={shared.kind}
            onKindChange={shared.onKindChange}
            edition={shared.edition}
          />
        </div>
        {restrict && shownCount < totalCount && (
          <p className={typography.meta}>
            {shownCount} {shownCount === 1 ? "result matches" : "results match"}{" "}
            “{query}”
          </p>
        )}
      </header>
      <UnitGroups
        key={`${node.path}|${shared.kind}|${query}`}
        node={node}
        restrict={restrict}
        shared={shared}
        findUnitPath={findUnitPath}
      />
    </article>
  );
}

export function NoMatches({
  query,
  onClear,
}: {
  query: string;
  onClear: () => void;
}) {
  return (
    <div className="space-y-3 py-6">
      <p className={typography.body}>No results match “{query}”.</p>
      <Button variant="outline" size="sm" onClick={onClear}>
        Clear
      </Button>
    </div>
  );
}

const overviewTitles: Record<Reading, string> = {
  topic: "Priority areas",
  beneficiary: "Beneficiaries",
  place: "Places",
  budget: "Parts of the programme budget",
  entity: "Entities",
};

export function OverviewPane({
  reading,
  nodes,
  restrictFor,
  shared,
}: {
  reading: Reading;
  nodes: TreeNode[];
  restrictFor: (node: TreeNode) => ((result: ExplorerResult) => boolean) | null;
  shared: Shared;
}) {
  const rows = useMemo(() => {
    const kindMatch = matchesKind(shared.kind);
    return nodes.map((node) => {
      const only = restrictFor(node);
      const results = node.results.filter(
        (result) => kindMatch(result) && (!only || only(result)),
      );
      const units = new Set(
        results.map(
          (result) =>
            result.reference.entity +
            ":" +
            (result.reference.context.subprogramme?.id ?? "entity"),
        ),
      );
      const examples: ExplorerResult[] = [];
      const seen = new Set<string>();
      for (const result of headlineOrder(results)) {
        const key = `${result.reference.entity}:${result.reference.context.subprogramme?.id ?? "entity"}`;
        if (seen.has(key)) continue;
        seen.add(key);
        examples.push(result);
        if (examples.length === 2) break;
      }
      return { node, results, units: units.size, examples };
    });
  }, [nodes, restrictFor, shared.kind]);
  return (
    <section aria-label="Overview">
      <header className="flex flex-wrap items-center justify-between gap-3 pb-3">
        <h2 className={typography.sectionTitle}>{overviewTitles[reading]}</h2>
        <KindControl
          kind={shared.kind}
          onKindChange={shared.onKindChange}
          edition={shared.edition}
        />
      </header>
      <ul className="divide-y divide-border border-y border-border">
        {rows.map(({ node, results, units, examples }) => (
          <li key={node.path}>
            <div className="grid gap-x-6 gap-y-1 px-2 py-3 lg:grid-cols-[minmax(0,17rem)_minmax(0,1fr)]">
              <button
                type="button"
                onClick={() => shared.onSelect(node.path)}
                disabled={!results.length}
                className="group min-w-0 rounded-sm text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-un-blue disabled:cursor-default disabled:opacity-60"
              >
                <span
                  className={`${typography.body} block truncate font-medium text-foreground group-hover:text-un-blue-text group-hover:underline group-hover:underline-offset-4`}
                >
                  {node.label}
                </span>
                {(node.caption ??
                  (node.title !== node.label ? node.title : null)) && (
                  <span
                    className={`${typography.caption} block truncate`}
                    title={node.caption ?? node.title}
                  >
                    {node.caption ?? node.title}
                  </span>
                )}
                <span className={`${typography.caption} block tabular-nums`}>
                  {units} {units === 1 ? "programme" : "programmes"} ·{" "}
                  {results.length} {results.length === 1 ? "result" : "results"}
                </span>
              </button>
              <ul className="min-w-0 space-y-1 pt-0.5">
                {examples.map((result) => (
                  <li key={result.id} className="min-w-0">
                    <BudgetResultPreview
                      summary={result.reference}
                      edition={shared.edition}
                      focusGroup={result.priority}
                      trigger={
                        <button
                          type="button"
                          title={result.title}
                          className={`${typography.body} line-clamp-2 w-full rounded-sm text-start text-foreground hover:text-un-blue-text hover:underline hover:underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-un-blue md:line-clamp-1`}
                        >
                          {result.title}
                        </button>
                      }
                    />
                  </li>
                ))}
              </ul>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function readingLabel(reading: Reading) {
  return readingOptions.find((option) => option.value === reading)!.label;
}

export type { Shared as PaneShared };
