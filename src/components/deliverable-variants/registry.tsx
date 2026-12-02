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
      "Five category tabs; each output type with its 2025 total, plan bar and its outputs as cards.",
    Component: view(() => import("./current/View")),
  },
  {
    id: "d1-numbers",
    group: "new",
    label: "In numbers",
    description:
      "Output count as the headline, three large 2025 figures, then one tile per output type with its plan bar.",
    Component: view(() => import("./d1-numbers/View")),
  },
  {
    id: "d2-matrix",
    group: "new",
    label: "Output matrix",
    description:
      "Offices against output types as a heat map: delivered, or share of plan. On phones, one type at a time.",
    Component: view(() => import("./d2-matrix/View")),
  },
  {
    id: "d3-offices",
    group: "new",
    label: "Office profiles",
    description:
      "Office count as the headline; per area (or by money or outputs) the largest as cards, the rest as rows.",
    Component: view(() => import("./d3-offices/View")),
  },
  {
    id: "d4-delivery",
    group: "new",
    label: "Delivery check",
    description:
      "How many outputs met their 2025 plan, then the largest shortfalls or excesses as cards.",
    Component: view(() => import("./d4-delivery/View")),
  },
];

export const defaultDeliverableVariant = "d1-numbers";
