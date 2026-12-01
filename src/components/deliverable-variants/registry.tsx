"use client";

import dynamic from "next/dynamic";
import type { DeliverableVariant, DeliverableViewProps } from "./types";

function loading() {
  return (
    <p role="status" className="py-12 text-sm text-muted-foreground">
      Loading view…
    </p>
  );
}

const view = (
  load: () => Promise<{ default: React.ComponentType<DeliverableViewProps> }>,
) => dynamic(load, { loading });

export const deliverableVariants: DeliverableVariant[] = [
  {
    id: "current",
    group: "current",
    label: "Categories",
    date: "24 Nov",
    description:
      "Categories and subcategories as expanders, with planned and achieved totals and programme groups of cards.",
    Component: view(() => import("./current/View")),
  },
  {
    id: "d1-numbers",
    group: "new",
    label: "In numbers",
    description:
      "What the Secretariat produces, in plain words and large figures: one figure per output type, each with its offices and lines.",
    Component: view(() => import("./d1-numbers/View")),
  },
  {
    id: "d2-matrix",
    group: "new",
    label: "Output matrix",
    description:
      "Offices against output types in one table: who produces what, and how much of the 2025 plan was delivered.",
    Component: view(() => import("./d2-matrix/View")),
  },
  {
    id: "d3-offices",
    group: "new",
    label: "Office profiles",
    description:
      "One short profile per office: what it delivered in 2025, in a sentence, with its lines, results and money one click away.",
    Component: view(() => import("./d3-offices/View")),
  },
  {
    id: "d4-delivery",
    group: "new",
    label: "Delivery check",
    description:
      "Planned against delivered for every numerical line in 2025, with the largest differences first.",
    Component: view(() => import("./d4-delivery/View")),
  },
];

export const defaultDeliverableVariant = "current";
