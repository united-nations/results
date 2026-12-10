"use client";

import { Suspense } from "react";
import {
  PrototypeBar,
  useVariantSelection,
} from "@/components/prototype/PrototypeBar";
import { defaultDeliverableVariant, deliverableVariants } from "./registry";
import { filterParamKeys } from "./shared/filter";
import type { DeliverableViewProps } from "./types";

const groups = [
  { id: "current", label: "Current version" },
  { id: "new", label: "New concepts" },
] as const;

const options = deliverableVariants.map(
  ({ id, group, label, date, description }) => ({
    id,
    group,
    label,
    date,
    description,
  }),
);

export function DeliverablesPrototypeBar() {
  return (
    <PrototypeBar
      options={options}
      groups={groups}
      defaultId={defaultDeliverableVariant}
      carry={filterParamKeys}
      switches={["header", "panel"]}
    />
  );
}

function Content(props: DeliverableViewProps) {
  const { active } = useVariantSelection(
    deliverableVariants,
    defaultDeliverableVariant,
  );
  return <active.Component {...props} />;
}

export function DeliverablesSwitcher(props: DeliverableViewProps) {
  const fallback = deliverableVariants.find(
    (variant) => variant.id === defaultDeliverableVariant,
  )!;
  return (
    <Suspense fallback={<fallback.Component {...props} />}>
      <Content {...props} />
    </Suspense>
  );
}
