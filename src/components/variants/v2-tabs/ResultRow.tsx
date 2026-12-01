"use client";

import type { ComponentPropsWithRef } from "react";
import { ChevronRight } from "lucide-react";
import { typography } from "@un-eosg/ui/typography";
import { BudgetResultPreview } from "@/components/BudgetResultPreview";
import { formatBudgetHeading } from "@/lib/budget-text";
import type { BudgetResultReference } from "@/lib/budget-result-index";

/** The list row of the old ResultSidecar trigger (commit cdb8b01). It opens
 * the current result sidebar. */
function RowButton({
  title,
  supportingText,
  ...props
}: ComponentPropsWithRef<"button"> & {
  title: string;
  supportingText?: string;
}) {
  return (
    <button
      type="button"
      {...props}
      className="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
    >
      <span className={`${typography.body} min-w-0 flex-1 font-normal`}>
        {formatBudgetHeading(title)}
        {supportingText && (
          <span className={`${typography.caption} mt-0.5 block`}>
            {supportingText}
          </span>
        )}
      </span>
      <ChevronRight
        className="size-4 shrink-0 text-muted-foreground"
        aria-hidden
      />
    </button>
  );
}

export function ResultRow({
  summary,
  edition,
  eyebrow,
  supportingText,
}: {
  summary: BudgetResultReference;
  edition: number;
  eyebrow?: string;
  supportingText?: string;
}) {
  return (
    <BudgetResultPreview
      summary={summary}
      edition={edition}
      eyebrow={eyebrow}
      trigger={
        <RowButton title={summary.title} supportingText={supportingText} />
      }
    />
  );
}
