"use client";

import { useState } from "react";
import { MapPin, Globe } from "lucide-react";
import { formatBudgetHeading } from "@/lib/budget-text";
import type { ExplorerResult } from "@/lib/result-explorer";
import type { SecretariatContext } from "@/lib/secretariat-context";
import { cn } from "@/lib/utils";
import {
  FigureSummary,
  ResultDetailPanel,
  resultProgramme,
  resultStatus,
  resultWhere,
  statementLead,
} from "../shared/card";
import { Pill } from "@/components/look";
import styles from "./stories.module.css";

/** The lead result of a chapter as a feature: a tinted block with a large
 * title and, when the result has one, its figure large at the right. Opens
 * the shared result panel. */
export function LeadFeature({
  result,
  context,
  edition,
}: {
  result: ExplorerResult;
  context: SecretariatContext;
  edition: number;
}) {
  const [open, setOpen] = useState(false);
  const title = formatBudgetHeading(result.title);
  const status = resultStatus(result, edition);
  const programme = resultProgramme(result, context);
  const where = resultWhere(result.locations, context);
  const highlight = result.highlight;
  const figure = highlight?.kind === "figure" ? highlight : null;
  const statement = highlight?.kind === "statement" ? highlight : null;
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className={cn(
          styles.lift,
          styles.feature,
          "grid w-full grid-cols-1 gap-x-10 gap-y-6 rounded-2xl p-6 text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:p-8",
          figure && "lg:grid-cols-12",
        )}
      >
        <span className={cn("flex flex-col", figure && "lg:col-span-7")}>
          <Pill tone="solid" className="w-fit">
            {status.label}
          </Pill>
          <span className="mt-4 line-clamp-4 text-2xl leading-tight font-semibold text-foreground sm:text-[1.75rem]">
            {title}
          </span>
          {statement && (
            <span className="mt-4 line-clamp-4 border-s-2 [border-color:var(--area)] ps-4 text-[1.0625rem] leading-relaxed text-foreground/80">
              <span className="font-semibold text-[color:var(--area-ink)]">
                {statementLead(statement)}:
              </span>{" "}
              {statement.text.replace(/\n+/g, " · ")}
            </span>
          )}
          <span className="mt-auto pt-6 text-sm">
            <span className="block font-medium text-[color:var(--area-ink)]">
              {programme.name}
            </span>
            <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-foreground/65">
              {programme.acronym && <span>{programme.acronym}</span>}
              {where && (
                <span className="inline-flex items-center gap-1">
                  {where.kind === "global" ? (
                    <Globe aria-hidden="true" className="size-3.5" />
                  ) : (
                    <MapPin aria-hidden="true" className="size-3.5" />
                  )}
                  {where.label}
                </span>
              )}
            </span>
          </span>
        </span>
        {figure && (
          <span className={cn(styles.featureFigure, "lg:col-span-5")}>
            <FigureSummary
              figure={figure}
              edition={edition}
              size="lg"
              numberSize="lg"
            />
          </span>
        )}
      </button>
      <ResultDetailPanel
        result={result}
        context={context}
        edition={edition}
        open={open}
        onOpenChange={setOpen}
      />
    </>
  );
}
