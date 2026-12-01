"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { Expand, ChevronRight } from "lucide-react";
import { Button } from "@un-eosg/ui/components/button";
import { SegmentedControl } from "@un-eosg/ui/components/segmented-control";
import { priorityAreaColors } from "@/lib/priority-area-colors";
import { beneficiaryColors } from "@/lib/beneficiary-colors";
import { Modal } from "@un-eosg/ui/components/modal";
import { Tooltip } from "@un-eosg/ui/components/tooltip";
import { typography } from "@un-eosg/ui/typography";
import { coverageByLocation } from "@/lib/result-location-coverage";
import {
  unclassified,
  resultFacetValues,
  type ExplorerFilters,
  type ExplorerResult,
} from "@/lib/result-explorer";
import locationData from "../../data/result-locations.json";

const LocationsMap = dynamic(
  () =>
    import("@/components/LocationChoropleth").then(
      (module) => module.LocationChoropleth,
    ),
  {
    ssr: false,
    loading: () => (
      <p className={`${typography.meta} py-8 text-center`}>Loading map…</p>
    ),
  },
);
const locations: Record<string, { name: string }> = locationData;
const areaName = (code: string) => locations[code]?.name ?? code;
type Dimension = "priority" | "beneficiary" | "location";
const isMemberState = (value: string) =>
  value.startsWith("Member States") || value.startsWith("LDCs,");

function scopeCounts(
  results: ExplorerResult[],
  dimension: "priority" | "beneficiary",
) {
  const groups = new Map<string, Set<string>>();
  for (const result of results)
    for (const value of resultFacetValues(result, dimension)) {
      const ids = groups.get(value) ?? new Set<string>();
      ids.add(result.id);
      groups.set(value, ids);
    }
  return [...groups]
    .map(([value, ids]) => ({ value, count: ids.size }))
    .filter(
      ({ value }) =>
        value !== unclassified &&
        !["other", "unclassified"].includes(value.toLowerCase()),
    )
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
}

function ScopeList({
  results,
  dimension,
  selected,
  onSelect,
}: {
  results: ExplorerResult[];
  dimension: "priority" | "beneficiary";
  selected: string[];
  onSelect: (dimension: Dimension, value: string) => void;
}) {
  const counts = useMemo(
    () => scopeCounts(results, dimension),
    [results, dimension],
  );
  const memberStates =
    dimension === "beneficiary"
      ? counts.filter((group) => isMemberState(group.value))
      : [];
  const renderItem = ({ value }: (typeof counts)[number]) => {
    const label = value === unclassified ? "Unclassified" : value;
    const active = selected.includes(value);
    return (
      <li key={value} className="min-w-0">
        <Tooltip
          content={
            active ? `Remove filter: ${label}` : `Filter results by ${label}`
          }
          width={340}
        >
          <Button
            variant="ghost"
            aria-label={label}
            aria-pressed={active}
            onClick={() => onSelect(dimension, value)}
            className={`h-6 w-full min-w-0 cursor-pointer justify-start rounded-none px-0 py-0 text-start hover:bg-transparent hover:underline any-pointer-coarse:min-h-8 ${active ? "text-un-blue-text" : "text-foreground"}`}
          >
            <span
              className={`${typography.body} min-w-0 flex-1 truncate ${active ? "font-semibold" : "font-normal"}`}
            >
              {label}
            </span>
          </Button>
        </Tooltip>
      </li>
    );
  };
  return (
    <ul
      className="space-y-0"
      aria-label={
        dimension === "priority"
          ? "Results by priority area"
          : "Results by beneficiary"
      }
    >
      {counts.filter((group) => !memberStates.includes(group)).map(renderItem)}
      {memberStates.length > 0 && (
        <li className="min-w-0">
          <details
            className="group/member-states"
            open={selected.some(isMemberState) || undefined}
          >
            <summary
              className={`${typography.body} flex h-6 cursor-pointer list-none items-center gap-2 hover:underline focus-visible:outline-2 focus-visible:outline-un-blue any-pointer-coarse:min-h-8 [&::-webkit-details-marker]:hidden`}
            >
              <ChevronRight
                aria-hidden="true"
                className="size-3 shrink-0 group-open/member-states:rotate-90"
              />
              <span className="min-w-0 flex-1 truncate">Member States</span>
            </summary>
            <ul
              className="mt-0.5 space-y-0 pl-4"
              aria-label="Member State beneficiary groups"
            >
              {memberStates.map(renderItem)}
            </ul>
          </details>
        </li>
      )}
    </ul>
  );
}

function ScopeStackedBar({
  results,
  dimension,
  selected,
  onSelect,
}: {
  results: ExplorerResult[];
  dimension: "priority" | "beneficiary";
  selected: string[];
  onSelect: (dimension: Dimension, value: string) => void;
}) {
  const [membersExpanded, setMembersExpanded] = useState(false);
  const counts = useMemo(
    () => scopeCounts(results, dimension),
    [results, dimension],
  );
  const members =
    dimension === "beneficiary"
      ? counts.filter((group) => isMemberState(group.value))
      : [];
  const groups = membersExpanded
    ? members
    : members.length
      ? [
          ...counts.filter((group) => !isMemberState(group.value)),
          {
            value: "Member States",
            count: members.reduce((sum, group) => sum + group.count, 0),
          },
        ]
      : counts;
  const total = groups.reduce((sum, group) => sum + group.count, 0);
  const palette =
    dimension === "priority" ? priorityAreaColors : beneficiaryColors;
  return (
    <div className="max-w-full min-w-0">
      <div
        className="flex h-14 w-full max-w-full min-w-0 overflow-hidden rounded-sm"
        role="group"
        aria-label={
          dimension === "priority"
            ? "Results by priority area"
            : "Results by beneficiary"
        }
      >
        {groups.map(({ value, count }) => {
          const memberGroup = value === "Member States";
          const active = memberGroup
            ? selected.some(isMemberState)
            : selected.includes(value);
          const fraction = count / total;
          return (
            <Tooltip
              key={value}
              content={
                memberGroup
                  ? "Expand Member State groups"
                  : `${selected.includes(value) ? "Remove filter:" : "Filter results by"} ${value}`
              }
              width={340}
            >
              <button
                type="button"
                aria-label={memberGroup ? "Expand Member State groups" : value}
                aria-pressed={memberGroup ? undefined : active}
                aria-expanded={memberGroup ? membersExpanded : undefined}
                onClick={() =>
                  memberGroup
                    ? setMembersExpanded(true)
                    : onSelect(dimension, value)
                }
                className="relative min-w-0 cursor-pointer overflow-hidden border-r border-background/50 px-1 text-start text-white last:border-0 hover:brightness-90 focus-visible:z-10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground"
                style={{
                  flex: `${count} 1 0%`,
                  backgroundColor:
                    palette[value] ?? "var(--color-un-blue-shade)",
                  opacity: selected.length && !active ? 0.4 : 1,
                  boxShadow: active
                    ? "inset 0 0 0 2px var(--foreground)"
                    : undefined,
                }}
              >
                {fraction >= 0.11 && (
                  <span className={`${typography.label} block truncate`}>
                    {value}
                  </span>
                )}
              </button>
            </Tooltip>
          );
        })}
      </div>
      {membersExpanded && (
        <Button
          variant="link"
          size="xs"
          className="mt-1 h-5 px-0 text-foreground"
          onClick={() => setMembersExpanded(false)}
        >
          Back to beneficiary groups
        </Button>
      )}
    </div>
  );
}

export function ResultsScopeOverview({
  results,
  filters,
  onSelect,
}: {
  results: ExplorerResult[];
  filters: ExplorerFilters;
  onSelect: (dimension: Dimension, value: string) => void;
}) {
  const [mapOpen, setMapOpen] = useState(false);
  const [view, setView] = useState("lists");
  const ScopeChart = view === "bars" ? ScopeStackedBar : ScopeList;
  const mapFrame = useRef<HTMLDivElement>(null);
  const [previewHeight, setPreviewHeight] = useState(160);
  useEffect(() => {
    if (view !== "bars" || !mapFrame.current) return;
    const frame = mapFrame.current;
    const measure = () => setPreviewHeight(Math.max(1, frame.clientHeight));
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    measure();
    return () => observer.disconnect();
  }, [view]);
  const coverage = useMemo(
    () =>
      coverageByLocation(
        results.map((result) => ({ locations: result.locations ?? [] })),
      ),
    [results],
  );
  return (
    <div className="mb-5" data-results-overview>
      <div className="mb-2 flex justify-end">
        <SegmentedControl
          label="Overview layout"
          value={view}
          onValueChange={setView}
          options={[
            { value: "lists", label: "Lists" },
            { value: "bars", label: "Stacked bars" },
          ]}
        />
      </div>
      <div
        className={
          view === "bars"
            ? "grid min-w-0 gap-4 lg:grid-cols-3 lg:gap-x-4 lg:gap-y-2"
            : "grid min-w-0 items-start gap-4 lg:grid-cols-3"
        }
      >
        <div className="contents">
          <section
            aria-labelledby="results-what"
            className={
              view === "bars"
                ? "min-w-0 lg:col-span-2 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:grid lg:grid-cols-1 lg:grid-rows-subgrid"
                : "min-w-0"
            }
          >
            <h2
              id="results-what"
              className={`${typography.sectionTitle} mb-2 ${view === "bars" ? "lg:mb-0" : ""}`}
            >
              What we do
            </h2>
            <ScopeChart
              results={results}
              dimension="priority"
              selected={filters.priority}
              onSelect={onSelect}
            />
          </section>
          <section
            aria-labelledby="results-who"
            className={
              view === "bars"
                ? "min-w-0 lg:col-span-2 lg:col-start-1 lg:row-span-2 lg:row-start-3 lg:grid lg:grid-cols-1 lg:grid-rows-subgrid"
                : "min-w-0"
            }
          >
            <h2
              id="results-who"
              className={`${typography.sectionTitle} mb-2 ${view === "bars" ? "lg:mb-0" : ""}`}
            >
              Who we do it for
            </h2>
            <ScopeChart
              results={results}
              dimension="beneficiary"
              selected={filters.beneficiary}
              onSelect={onSelect}
            />
          </section>
        </div>
        <section
          aria-labelledby="results-where"
          className={
            view === "bars"
              ? "min-w-0 lg:col-start-3 lg:row-span-4 lg:row-start-1 lg:grid lg:grid-cols-1 lg:grid-rows-subgrid"
              : "min-w-0"
          }
        >
          <h2
            id="results-where"
            className={`${typography.sectionTitle} mb-2 ${view === "bars" ? "lg:mb-0" : ""}`}
          >
            Where we do it
          </h2>
          <div
            ref={mapFrame}
            className={`relative min-h-0 overflow-hidden rounded-sm border bg-background ${view === "bars" ? "lg:row-span-3" : ""}`}
          >
            <div
              aria-hidden="true"
              inert
              className={`pointer-events-none ${view === "bars" ? "lg:absolute lg:inset-0" : ""}`}
            >
              <LocationsMap
                coverage={coverage}
                hasGlobal={false}
                getAreaName={areaName}
                onSelect={() => {}}
                selectedCodes={filters.location}
                preview
                previewHeight={view === "bars" ? previewHeight : undefined}
              />
            </div>
            <Modal
              open={mapOpen}
              onOpenChange={setMapOpen}
              title="Where we do it"
              description="Select a country or area to filter the achievements. Select it again to remove the filter."
              closeLabel="Close map"
              size="lg"
              className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-4xl"
              trigger={
                <button
                  type="button"
                  aria-label="Expand results map"
                  className="absolute inset-0 flex items-end justify-end p-3 hover:bg-accent/10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-un-blue"
                >
                  <span
                    className={`${typography.label} flex items-center gap-2 rounded-sm border bg-background px-2 py-1.5`}
                  >
                    <Expand aria-hidden="true" className="size-3" />
                    Expand map
                  </span>
                </button>
              }
              footer={
                <Button onClick={() => setMapOpen(false)}>Show results</Button>
              }
            >
              <LocationsMap
                coverage={coverage}
                hasGlobal={false}
                getAreaName={areaName}
                onSelect={(code) => onSelect("location", code)}
                compact
                selectedCodes={filters.location}
              />
              <p className={typography.caption}>
                Countries show explicitly tagged results; results tagged to
                several countries appear in each.
              </p>
              <p className={typography.caption}>
                The boundaries and names shown and the designations used on this
                map do not imply official endorsement or acceptance by the
                United Nations.
              </p>
            </Modal>
          </div>
          {view === "lists" && filters.location.length > 0 && (
            <p className={`${typography.caption} mt-2`}>
              Selected: {filters.location.map(areaName).join(", ")}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
