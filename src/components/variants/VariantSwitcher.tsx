"use client";

import { Suspense } from "react";
import {
  PrototypeBar,
  useVariantSelection,
} from "@/components/prototype/PrototypeBar";
import { defaultVariant, variants } from "./registry";
import type { VariantProps } from "./types";

const groups = [
  { id: "past", label: "Earlier versions" },
  { id: "new", label: "Concepts · 1 Dec" },
  { id: "next", label: "Concepts · 2 Dec" },
] as const;

const options = variants.map(({ id, group, label, date, description }) => ({
  id,
  group,
  label,
  date,
  description,
}));

/** The view switcher, rendered above the site header. */
export function ResultsPrototypeBar() {
  return (
    <PrototypeBar
      options={options}
      groups={groups}
      defaultId={defaultVariant}
    />
  );
}

type ContentProps = Omit<VariantProps, "data"> & {
  data: Record<string, unknown>;
};

function Content(props: ContentProps) {
  const { active } = useVariantSelection(variants, defaultVariant);
  const { Component } = active;
  return <Component {...props} data={props.data[active.id]} />;
}

/** The selected view inside the page. */
export function VariantSwitcher(props: ContentProps) {
  const fallback = variants.find((variant) => variant.id === defaultVariant)!;
  return (
    <Suspense
      fallback={
        <fallback.Component {...props} data={props.data[fallback.id]} />
      }
    >
      <Content {...props} />
    </Suspense>
  );
}
