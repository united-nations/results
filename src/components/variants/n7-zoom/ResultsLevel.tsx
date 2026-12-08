"use client";

import { useMemo, useState, type CSSProperties } from "react";
import { ArrowUpRight, Info } from "lucide-react";
import { ExternalLink } from "@un-eosg/ui/components/external-link";
import { BudgetOverviewSidebar } from "@/components/BudgetOverviewSidebar";
import { openBudgetLink } from "@/lib/secretariat-budget";
import { sectionMandatesHref } from "@/lib/secretariat-mandates";
import { cn } from "@/lib/utils";
import type { VariantProps } from "../types";
import { entityLabel, unitFunding } from "../shared/units";
import {
  formatMoney,
  moneySplit,
  officeOnlyText,
  officeTotal,
  sectionOnlyText,
} from "../shared/money";
import { nodeLabels, type LabelMode, type ZoomNode } from "./model";
import { FigureText } from "./Tiles";
import { ResultCard } from "../shared/card";
import { ActionPill } from "@/components/look";
import styles from "./zoom.module.css";

type Shared = Pick<VariantProps, "edition" | "budget" | "mandates" | "context">;

/** Money and mandates of a programme unit, with their source links. */
function useFunding(node: ZoomNode, { budget, mandates }: Shared) {
  return useMemo(() => {
    const unit = node.unit!;
    const funding = unitFunding(budget, mandates, unit.results);
    const link = openBudgetLink(budget, funding.money.nodeIds);
    const section = unit.section?.number;
    const { scopes, unmatched } = funding.mandates;
    const single = scopes.length === 1 && !unmatched ? scopes[0] : null;
    return {
      money: funding.money,
      link,
      mandateHref:
        single?.href ??
        (section ? sectionMandatesHref(mandates, section) : null),
      mandateCount: single && single.count > 0 ? single.count : null,
    };
  }, [node, budget, mandates]);
}

function Stat({
  href,
  title,
  figure,
  words,
}: {
  href: string | null;
  title?: string;
  figure: string | null;
  words: string;
}) {
  const body = (
    <>
      {figure && (
        <span className={styles.statFigure}>
          <FigureText text={figure} />
        </span>
      )}
      <span className={styles.statWords}>
        {words}
        {href && <ArrowUpRight aria-hidden="true" className="size-3" />}
      </span>
    </>
  );
  return href ? (
    <ExternalLink href={href} title={title} className={styles.stat}>
      {body}
    </ExternalLink>
  ) : (
    <span className={styles.stat}>{body}</span>
  );
}

/** Level 2: one programme, its key facts on a strip, its results as cards. */
export function ResultsLevel({
  node,
  match,
  labels,
  list,
  grow,
  office,
  ...shared
}: Shared & {
  node: ZoomNode;
  match: Set<string> | null;
  labels: LabelMode;
  list: boolean;
  /** Grow with the page instead of fitting the map frame. */
  grow: boolean;
  /** The office, for money reported only for the office as a whole. */
  office?: ZoomNode;
}) {
  const unit = node.unit!;
  const { edition } = shared;
  const funding = useFunding(node, shared);
  const [showAll, setShowAll] = useState(false);
  const [main, secondary] = nodeLabels(node, labels);
  const matching = match
    ? node.results.filter((result) => match.has(result.id))
    : node.results;
  const hidden = node.results.length - matching.length;
  const results = showAll ? node.results : matching;
  const achieved = results.filter((r) => r.kind === "performance").length;
  const money = node.money;
  // E5: a programme without money of its own shows the WHOLE office (or
  // the whole budget section), never the unallocated rest.
  const wholeOffice =
    !money && node.officeOnly
      ? officeTotal(shared.budget, unit.entityId)
      : null;
  const columns =
    results.length <= 2 ? results.length : results.length <= 4 ? 2 : 3;
  const fullName = unit.subprogrammeId ? unit.entity.name : null;
  return (
    <div
      className={cn(
        styles.results,
        list && styles.resultsList,
        grow && styles.resultsGrow,
      )}
      style={node.area?.style}
    >
      <header className={styles.strip}>
        <div className={styles.stripMain}>
          <p className={styles.stripEyebrow}>
            {node.area?.title}
            {secondary && (
              <>
                <span aria-hidden="true"> · </span>
                <span>{secondary}</span>
              </>
            )}
          </p>
          <h2 tabIndex={-1} data-level-heading className={styles.stripTitle}>
            {main}
          </h2>
          {fullName && <p className={styles.stripFullName}>{fullName}</p>}
          {unit.objective && (
            <p className={styles.stripObjective} title={unit.objective}>
              {unit.objective}
            </p>
          )}
          <BudgetOverviewSidebar
            entityId={unit.entityId}
            subprogrammeId={unit.subprogrammeId}
            title={unit.name}
            trigger={
              <ActionPill icon={Info} className={styles.stripMore}>
                About this programme
              </ActionPill>
            }
          />
        </div>
        <div className={styles.stats}>
          <Stat
            href={null}
            figure={String(matching.length)}
            words={`${match ? "matching " : ""}${matching.length === 1 ? "result" : "results"}`}
          />
          {money && money.usd + money.chf > 0 && (
            <Stat
              href={funding.link.href}
              title={`${edition - 2} expenditure, all sources. Open UN: ${funding.link.label}`}
              figure={formatMoney(money.usd, money.chf)}
              words={`expenditure in ${edition - 2}, all sources`}
            />
          )}
          {funding.mandateHref && (
            <Stat
              href={funding.mandateHref}
              figure={funding.mandateCount?.toLocaleString("en") ?? null}
              words={
                funding.mandateCount === null
                  ? "Mandates"
                  : funding.mandateCount === 1
                    ? "mandate"
                    : "mandates"
              }
            />
          )}
        </div>
        {money && money.usd + money.chf > 0 && (
          <p className={styles.stripSplit}>{moneySplit(money)}</p>
        )}
        {wholeOffice && (
          <p className={styles.stripSplit}>
            {officeOnlyText(
              office?.entity
                ? entityLabel(office.entity)
                : entityLabel(unit.entity),
              wholeOffice,
            )}
            , {edition - 2}, all funding sources ({moneySplit(wholeOffice)}).
          </p>
        )}
        {!money && node.section && (
          <p className={styles.stripSplit}>
            {sectionOnlyText(node.section)}, {edition - 2}, all funding sources
            ({moneySplit(node.section.money)}).
          </p>
        )}
      </header>
      <div className={styles.cardsScroll}>
        <p className={styles.cardsCaption}>
          {achieved > 0 && `${achieved} achieved in ${edition - 2}`}
          {achieved > 0 && achieved < results.length && " · "}
          {achieved < results.length &&
            `${results.length - achieved} planned for ${edition}`}
          {hidden > 0 && (
            <ActionPill
              className={styles.cardsMore}
              onClick={() => setShowAll(!showAll)}
            >
              {showAll
                ? "Show only matching results"
                : `Show ${hidden} more that do not match`}
            </ActionPill>
          )}
        </p>
        <div
          className={styles.cards}
          style={{ "--columns": columns } as CSSProperties}
        >
          {results.map((result) => (
            <div
              key={result.id}
              className={cn(
                styles.cardCell,
                showAll &&
                  match !== null &&
                  !match.has(result.id) &&
                  styles.dim,
              )}
            >
              <ResultCard
                result={result}
                context={shared.context}
                edition={edition}
                size={results.length <= 2 && !list ? "lg" : "md"}
                showProgramme={false}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
