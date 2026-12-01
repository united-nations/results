"use client";

import { ResultsOverview } from "@/components/ResultsOverview";
import type { VariantProps } from "../types";

/** Stage 5 (1 Dec): the view on main before this prototype round. */
export default function CurrentView(props: VariantProps) {
  return (
    <ResultsOverview
      results={props.results}
      filterOptions={props.filterOptions}
      edition={props.edition}
      budget={props.budget}
      mandates={props.mandates}
    />
  );
}
