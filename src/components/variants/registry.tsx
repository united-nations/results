"use client";

import dynamic from "next/dynamic";
import type { VariantDefinition, VariantProps } from "./types";

function loading() {
  return (
    <p role="status" className="py-12 text-sm text-muted-foreground">
      Loading view…
    </p>
  );
}

const view = (
  load: () => Promise<{ default: React.ComponentType<VariantProps> }>,
) => dynamic(load, { loading });

/** Order in the switcher. "current" is the default view. */
export const variants: VariantDefinition[] = [
  {
    id: "v1-directory",
    group: "past",
    label: "Directory",
    date: "16 Nov",
    description:
      "Priority areas as collapsed headings; each lists its entities with a one-line description. Results open per entity.",
    Component: view(() => import("./v1-directory/View")),
  },
  {
    id: "v2-tabs",
    group: "past",
    label: "Lens tabs",
    date: "17 Nov",
    description:
      "Separate tabs for entities and priority areas, beneficiaries and locations, with result search and a budget-structure filter.",
    Component: view(() => import("./v2-tabs/View")),
  },
  {
    id: "v3-zoom",
    group: "past",
    label: "Zoomable tiles",
    date: "20 Nov",
    description:
      "All results as small tiles coloured by priority area. Zoom into a priority area, then an entity, then a subprogramme.",
    Component: view(() => import("./v3-zoom/View")),
  },
  {
    id: "current",
    group: "past",
    label: "All sections open",
    date: "1 Dec",
    description:
      "Overview lists and a minimap filter one long hierarchy of budget sections, entities and subprogrammes.",
    Component: view(() => import("./current/CurrentView")),
  },
  {
    id: "n3-chapters",
    group: "new",
    label: "Chapters",
    description:
      "One chapter per priority area, like an annual report: the goal, the people it serves, featured results and the programmes behind them.",
    Component: view(() => import("./n3-chapters/View")),
  },
  {
    id: "n4-index",
    group: "new",
    label: "Results index",
    description:
      "A question that you complete (what, for whom, where) above a dense, one-line list of all results with an outline that shows where you are.",
    Component: view(() => import("./n4-index/View")),
  },
  {
    id: "n5-finder",
    group: "next",
    label: "Results finder",
    description:
      "Complete one sentence (what, about which topic, for whom, where, by which office or budget line) and browse the matching results as visual cards.",
    Component: view(() => import("./n5-finder/View")),
  },
  {
    id: "n6-stories",
    group: "next",
    label: "Stories",
    description:
      "Nine photo chapters, one per priority area: what was achieved, for whom, and the programmes behind it, with details on demand.",
    Component: view(() => import("./n6-stories/View")),
  },
  {
    id: "n7-zoom",
    group: "next",
    label: "Zoom map",
    description:
      "The whole Secretariat as one map of tiles sized by money or by results. Zoom from priority areas to programmes to the results themselves.",
    Component: view(() => import("./n7-zoom/View")),
  },
];

export const defaultVariant = "current";
