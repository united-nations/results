"use client";

import { useLayoutEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  ChevronDown,
  CircleCheck,
  CircleDashed,
  Globe,
  MapPin,
  X,
} from "lucide-react";
import { ExternalLink } from "@un-eosg/ui/components/external-link";
import { BudgetResultDetails } from "@/components/BudgetResultDetails";
import { usePublicJson } from "@/hooks/usePublicJson";
import {
  overviewResultEntries,
  type BudgetOverviewData,
} from "@/lib/budget-overview";
import { formatBudgetHeading } from "@/lib/budget-text";
import type { ExplorerResult } from "@/lib/result-explorer";
import type { SecretariatContext } from "@/lib/secretariat-context";
import { areaShortName, areaStyle } from "../look/area";
import { beneficiaryIcon, beneficiaryLabel } from "../look/beneficiary";
import { Eyebrow, Pill } from "../look/primitives";
import { resultProgramme, resultStatus, statementLead } from "./describe";
import {
  FigureChart,
  FigureSummary,
  figureHasShape,
  figureMode,
} from "./FigureChart";
import { WorldDots } from "./WorldDots";
import { resultWhere } from "./world";
import styles from "./card.module.css";

/** The budget text of the result (narrative, measures, figures), loaded
 * from the entity file on demand like the site's other result panels. */
function BudgetText({
  result,
  edition,
}: {
  result: ExplorerResult;
  edition: number;
}) {
  const { data, failed, retry } = usePublicJson<BudgetOverviewData>(
    `/data/entities/${result.reference.entity}/overview.json`,
  );
  const full = data
    ? overviewResultEntries(data.entity).find(
        (entry) => entry.summary.id === result.id,
      )?.result
    : undefined;
  if (full) return <BudgetResultDetails result={full} edition={edition} />;
  return (
    <p role="status" className="text-sm text-muted-foreground">
      {failed ? (
        <>
          The budget text could not be loaded.{" "}
          <button
            type="button"
            className="underline underline-offset-4"
            onClick={retry}
          >
            Try again
          </button>
        </>
      ) : data ? (
        "The budget text of this result was not found."
      ) : (
        "Loading the budget text…"
      )}
    </p>
  );
}

/** Side panel with the full result: a tinted header with area, title and
 * status; the figure or statement; programme, office, places (large map
 * zoomed to the places) and groups served; the programme objective; the
 * budget text and its source. Controlled: pass `open` and `onOpenChange`.
 * On close, focus returns to the element that had it when the panel opened
 * (pass `onCloseAutoFocus` to change that). */
export function ResultDetailPanel({
  result,
  context,
  edition,
  open,
  onOpenChange,
  onCloseAutoFocus,
}: {
  result: ExplorerResult;
  context: SecretariatContext;
  edition: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCloseAutoFocus?: (event: Event) => void;
}) {
  const opener = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (open && document.activeElement instanceof HTMLElement)
      opener.current = document.activeElement;
  }, [open]);
  const status = resultStatus(result, edition);
  const programme = resultProgramme(result, context);
  const where = resultWhere(result.locations, context);
  const highlight = result.highlight;
  const subprogramme = result.reference.context.subprogramme;
  const [fullText, setFullText] = useState(false);
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] motion-safe:data-[state=open]:animate-in motion-safe:data-[state=open]:fade-in-0" />
        <Dialog.Content
          aria-describedby={undefined}
          className={styles.panelShell}
          style={areaStyle(result.priority, context)}
          onCloseAutoFocus={(event) => {
            if (onCloseAutoFocus) return onCloseAutoFocus(event);
            if (opener.current?.isConnected) {
              event.preventDefault();
              opener.current.focus();
            }
          }}
        >
          <header className={styles.panelHeader}>
            <p className={styles.panelEyebrow}>
              <span aria-hidden className={styles.panelDot} />
              {areaShortName(result.priority, context)}
            </p>
            <Dialog.Title className={styles.panelTitle}>
              {formatBudgetHeading(result.title)}
            </Dialog.Title>
            <div className={styles.panelHeaderMeta}>
              <Pill
                tone={status.achieved ? "solid" : "tint"}
                icon={status.achieved ? CircleCheck : CircleDashed}
                className={status.achieved ? undefined : styles.pillOnTint}
              >
                {status.label}
              </Pill>
              <span>
                {programme.name}
                {programme.acronym && ` · ${programme.acronym}`}
              </span>
            </div>
            <Dialog.Close
              aria-label="Close result"
              className={styles.panelClose}
            >
              <X aria-hidden className="size-5" />
            </Dialog.Close>
          </header>

          <div className={styles.panel}>
            {highlight?.kind === "figure" && (
              <section className={styles.panelFact} aria-label="Key figure">
                <FigureSummary figure={highlight} edition={edition} size="lg" />
                {figureMode(highlight) === "progress" &&
                  figureHasShape(highlight) &&
                  highlight.actual.length + highlight.planned.length > 2 && (
                    <FigureChart
                      figure={highlight}
                      edition={edition}
                      size="lg"
                    />
                  )}
                {highlight.fullLabel.toLowerCase() !==
                  highlight.label.toLowerCase() && (
                  <p className="text-xs text-muted-foreground">
                    Measure as published: {highlight.fullLabel}
                  </p>
                )}
              </section>
            )}
            {highlight?.kind === "statement" && (
              <section className={styles.panelFact} aria-label="Key statement">
                <Eyebrow>{statementLead(highlight)}</Eyebrow>
                <ul className={styles.panelStatement}>
                  {highlight.text.split("\n").map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </section>
            )}

            <dl className={styles.facts}>
              <div>
                <dt>Programme</dt>
                <dd>
                  {programme.name}
                  {subprogramme && (
                    <span className="block text-muted-foreground">
                      Subprogramme {subprogramme.number}
                    </span>
                  )}
                </dd>
              </div>
              <div>
                <dt>Office</dt>
                <dd>
                  {programme.entityName}
                  {programme.acronym && (
                    <span className="text-muted-foreground">
                      {" "}
                      ({programme.acronym})
                    </span>
                  )}
                </dd>
              </div>
              {result.beneficiaries.length > 0 && (
                <div>
                  <dt>For whom</dt>
                  <dd>
                    <ul className={styles.panelWho}>
                      {result.beneficiaries.map((group) => {
                        const Icon = beneficiaryIcon(group);
                        return (
                          <li key={group} title={group}>
                            <Icon aria-hidden />
                            {beneficiaryLabel(group)}
                          </li>
                        );
                      })}
                    </ul>
                  </dd>
                </div>
              )}
              {where && (
                <div className={styles.factWide}>
                  <dt>Where</dt>
                  <dd>
                    {where.kind === "global" ? (
                      // A world map with every dot lit says nothing.
                      <span className={styles.globalBadge}>
                        <span aria-hidden className={styles.globalIcon}>
                          <Globe />
                        </span>
                        <span>
                          <span className="block font-medium">Global</span>
                          <span className="block text-sm text-muted-foreground">
                            Tagged as global coverage
                          </span>
                        </span>
                      </span>
                    ) : (
                      <>
                        <span className="flex items-center gap-1.5 font-medium">
                          <MapPin
                            aria-hidden
                            className="size-4 flex-none text-[var(--area-ink)]"
                          />
                          {where.label}
                        </span>
                        <WorldDots
                          where={where}
                          crop
                          className={styles.panelMap}
                        />
                        {where.codes.length > 2 && (
                          <p className="text-sm text-muted-foreground">
                            {where.names.join(", ")}
                          </p>
                        )}
                      </>
                    )}
                  </dd>
                </div>
              )}
            </dl>

            {programme.unit?.objective && (
              <section>
                <Eyebrow>What the programme works towards</Eyebrow>
                <p className={styles.panelObjective}>
                  {programme.unit.objective}
                </p>
              </section>
            )}

            <section className="space-y-4 border-t border-black/10 pt-6">
              <Eyebrow>In the budget document</Eyebrow>
              <div
                id={`${result.id}-budget-text`}
                className={styles.panelBudget}
                data-open={fullText}
              >
                <BudgetText result={result} edition={edition} />
              </div>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                <button
                  type="button"
                  className={styles.readMore}
                  aria-expanded={fullText}
                  aria-controls={`${result.id}-budget-text`}
                  onClick={() => setFullText((value) => !value)}
                >
                  {fullText ? "Show less" : "Read the full text"}
                  <ChevronDown
                    aria-hidden
                    className={fullText ? "size-4 rotate-180" : "size-4"}
                  />
                </button>
                <ExternalLink
                  href={result.reference.source}
                  className="inline-block text-sm font-medium text-[var(--color-un-blue-text)] underline underline-offset-4"
                >
                  Open the budget document
                </ExternalLink>
              </div>
            </section>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
