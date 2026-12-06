"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { ExternalLink } from "@un-eosg/ui/components/external-link";
import { SidePanel } from "@/components/look";
import {
  highlightsNote,
  type ExtractedResult,
  type Highlight,
} from "@/lib/system-results";
import {
  categoryLabel,
  entityTitle,
  plainName,
  toneStyle,
  year,
} from "../system-orgs/model";
import orgs from "../system-orgs/orgs.module.css";
import { HighlightText } from "./HighlightText";
import { ReportLink } from "./ReportLink";
import { cardColor, type Card } from "./model";
import styles from "./system-results.module.css";

/** Cards whose highlights come from Secretariat departments: link to the
 * Secretariat results of this site. */
const secretariatCards = new Set(["UN Secretariat", "Peacekeeping Operations"]);

/** Side panel of one organization (?org=): its annual report, its reviewed
 * 2025 results once extracted, and its 2024 highlights. */
export function EntityResultPanel({
  card,
  attribution,
  onOpenChange,
}: {
  card: Card | null;
  attribution: { text: string; site: string };
  onOpenChange: (open: boolean) => void;
}) {
  /* Keep the last organization rendered while the panel closes. */
  const [last, setLast] = useState(card);
  if (card && card !== last) setLast(card);
  const shown = card ?? last;
  if (!shown) return null;
  const { entity } = shown;
  const name = plainName(entity);
  const color = cardColor(entity);
  return (
    <SidePanel
      open={card !== null}
      onOpenChange={onOpenChange}
      color={color}
      eyebrow={categoryLabel(entity.category)}
      title={
        <>
          {entityTitle(entity)}
          {name !== entityTitle(entity) && (
            <span className={orgs.panelPlain}>{name}</span>
          )}
        </>
      }
      meta={entity.name !== name ? entity.name : undefined}
      style={toneStyle(color)}
    >
      <PanelBody card={shown} attribution={attribution} />
    </SidePanel>
  );
}

function PanelBody({
  card,
  attribution,
}: {
  card: Card;
  attribution: { text: string; site: string };
}) {
  const { entity, results } = card;
  const byDepartment = new Map<string, Highlight[]>();
  for (const record of results.highlights2024) {
    const key = record.department ?? "";
    byDepartment.set(key, [...(byDepartment.get(key) ?? []), record]);
  }
  return (
    <div className={orgs.panelStack}>
      <section aria-labelledby="results-panel-report">
        <h3 id="results-panel-report" className={orgs.panelHeading}>
          Annual report
        </h3>
        <div className={styles.panelReport}>
          <ReportLink report={results.report} plain />
        </div>
        {results.departmentReports.map((report) => (
          <div key={report.acronym} className={styles.panelReport}>
            <p className={styles.panelReportWho}>
              {report.acronym}: {report.name}
            </p>
            <ReportLink report={report} plain />
          </div>
        ))}
      </section>

      {results.results2025.length > 0 && (
        <Results2025 results={results.results2025} />
      )}

      <section aria-labelledby="results-panel-highlights">
        <h3 id="results-panel-highlights" className={orgs.panelHeading}>
          2024 highlights
        </h3>
        {results.highlights2024.length ? (
          <>
            {[...byDepartment].map(([department, records]) => (
              <ul key={department} className={`${styles.panelQuotes} mb-4`}>
                {records.map((record) => (
                  <li key={record.id}>
                    {department && (
                      <span className={styles.department}>{department}</span>
                    )}
                    <HighlightText record={record} />
                  </li>
                ))}
              </ul>
            ))}
            <p className={orgs.panelSource}>
              {highlightsNote}{" "}
              <ExternalLink href={attribution.site} className="underline">
                {attribution.text}
              </ExternalLink>
              .
            </p>
          </>
        ) : (
          <p className={orgs.panelNote}>
            No 2024 highlights for {entityTitle(entity)}.
          </p>
        )}
      </section>

      <div className={styles.panelLinks}>
        {secretariatCards.has(entity.code) && (
          <Link href="/secretariat/results/" className={orgs.docPill}>
            Secretariat results {year}, by priority area
            <ArrowRight aria-hidden className={orgs.docArrow} />
          </Link>
        )}
        <Link
          href={`/system/organizations/?org=${encodeURIComponent(entity.code)}`}
          className={orgs.docPill}
        >
          Spending and plans on the Organizations page
          <ArrowRight aria-hidden className={orgs.docArrow} />
        </Link>
      </div>
    </div>
  );
}

/** Reviewed results from the 2025 annual report, each with its page. */
function Results2025({ results }: { results: ExtractedResult[] }) {
  return (
    <section aria-labelledby="results-panel-2025">
      <h3 id="results-panel-2025" className={orgs.panelHeading}>
        Results from the report for 2025
      </h3>
      <ul className="flex flex-col gap-2.5">
        {results.map((result) => (
          <li key={result.id} className={styles.result}>
            <p>{result.text}</p>
            <blockquote>“{result.quote}”</blockquote>
            <ExternalLink
              href={`${result.reportUrl}#page=${result.page}`}
              className={styles.otherLink}
            >
              p. {result.page}
              <ArrowUpRight aria-hidden className="inline size-3.5" />
            </ExternalLink>
          </li>
        ))}
      </ul>
    </section>
  );
}
