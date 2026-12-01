"use client";

import type { VariantProps } from "../types";
import type { AccordionData } from "./data";
import { ResultsOverview } from "./ResultsOverview";

/** Stage 4 (24 Nov, commit 93e4d4b): priority areas as a flat accordion,
 * with a priority area / beneficiary toggle. */
export default function View(props: VariantProps) {
  const data = props.data as AccordionData | undefined;
  return (
    <ResultsOverview
      results={props.results}
      filterOptions={props.filterOptions}
      edition={props.edition}
      budget={props.budget}
      mandates={props.mandates}
      entityObjectives={data?.entityObjectives ?? {}}
      subprogrammeObjectives={data?.subprogrammeObjectives ?? {}}
    />
  );
}
