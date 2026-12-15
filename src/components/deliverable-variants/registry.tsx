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

/** The versions of the Deliverables page. In Numbers is the public
 * version; Output matrix and Delivery check stay for the extended
 * profile. Removed (owner, 15 Dec 2026): Categories, Office profiles. */
export const deliverableVariants: DeliverableVariant[] = [
  {
    id: "d1-numbers",
    group: "versions",
    label: "In numbers",
    description:
      "Output count as the headline, three large 2025 figures, then one tile per output type with its plan bar.",
    Component: view(() => import("./d1-numbers/View")),
  },
  {
    id: "d2-matrix",
    group: "versions",
    label: "Output matrix",
    description:
      "Offices against output types as a heat map: delivered, or share of plan. On phones, one type at a time.",
    Component: view(() => import("./d2-matrix/View")),
  },
  {
    id: "d4-delivery",
    group: "versions",
    label: "Delivery check",
    description:
      "How many outputs met their 2025 plan, then the largest shortfalls or excesses as cards.",
    Component: view(() => import("./d4-delivery/View")),
  },
];

export const defaultDeliverableVariant = "d1-numbers";
