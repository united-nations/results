"use client";

import { useMemo } from "react";
import type { VariantProps } from "../types";
import type { ZoomViewData } from "./data";
import { priorityAreaColors } from "./priority-area-colors";
import { ResultsOverview } from "./ResultsOverview";

/** Stage 3 (19–20 Nov, commit b623225): all results as zoomable tiles. */
export default function View(props: VariantProps) {
  const data = props.data as ZoomViewData | undefined;
  if (!data) throw new Error("v3-zoom: server data (objectives) is missing");
  // The old stage used its own priority-area order for groups and filters.
  const { results, filterOptions } = useMemo(() => {
    const priorities = Object.keys(priorityAreaColors);
    const rank = (priority: string) => {
      const index = priorities.indexOf(priority);
      return index < 0 ? priorities.length : index;
    };
    return {
      results: [...props.results].sort(
        (a, b) => rank(a.priority) - rank(b.priority),
      ),
      filterOptions: {
        ...props.filterOptions,
        priority: [...props.filterOptions.priority].sort(
          (a, b) => rank(a.value) - rank(b.value),
        ),
      },
    };
  }, [props.results, props.filterOptions]);
  return (
    <ResultsOverview
      results={results}
      filterOptions={filterOptions}
      edition={props.edition}
      entityObjectives={data.entityObjectives}
      subprogrammeObjectives={data.subprogrammeObjectives}
    />
  );
}
