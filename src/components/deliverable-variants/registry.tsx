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
 * version; Output matrix stays for the extended profile. Removed:
 * Categories, Office profiles (owner, 15 Dec 2026), Delivery check
 * (owner, 21 Dec 2026). */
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
      "Entities against types of deliverables in five categories; a click on a category zooms in. On phones, one type at a time.",
    Component: view(() => import("./d2-matrix/View")),
  },
];

export const defaultDeliverableVariant = "d1-numbers";
