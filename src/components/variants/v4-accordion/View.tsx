"use client";

import type { VariantProps } from "../types";

export default function View(props: VariantProps) {
  return (
    <p className="py-12 text-sm text-muted-foreground">
      This view is not built yet ({props.results.length} results available).
    </p>
  );
}
