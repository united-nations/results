"use client";

import { Fragment, useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, BookOpen, Landmark } from "lucide-react";
import { SidePanel } from "@/components/look";
import { sisterSites, type SisterSiteId } from "@/components/look/sites";
import { Src, SrcAggregate } from "@/components/sources/Sourced";
import { srcAttrs } from "@/lib/sources/attrs";
import { partsId } from "@/lib/sources/parts";
import {
  mandatesSystemDirectoryUrl,
  openOrganizationUrl,
} from "@/lib/sister-sites";
import {
  moneyScope,
  separateOrganizationsNote,
} from "@/components/variants/shared/money";
import {
  alsoSecretariatSection,
  categoryLabel,
  entityColor,
  entityTitle,
  functionSplit,
  goalColors,
  goalShortNames,
  goalSplit,
  money,
  openUnPage,
  percent,
  placeholderText,
  plainName,
  secretariatLinks,
  secretariatScopeNote,
  snapshot,
  toneStyle,
  total,
  year,
  type Entity,
} from "./model";
import { SpendingBar, type BarPart } from "./SpendingBar";
import { ExternalLink } from "@un-eosg/ui/components/external-link";
import {
  highlightLabel,
  type ExtractedResult,
  type Highlight,
  type HighlightsSource,
  type OrgResults,
} from "@/lib/system-results";
import { documentLinks, EntityLogo } from "./EntityCard";
import { HighlightText } from "./HighlightText";
import { officialNameIfDifferent } from "./names";
import { SourceCitation } from "@/components/variants/shared/card/SourceCitation";
import { ResultItem, resultsCount } from "./ResultItem";
import styles from "./orgs.module.css";

/** 640px side panel of one organization (the site's SidePanel). Header:
 * logo, name, what the organization is (UN System Chart) and what it
 * spent in 2025 (CEB). Body: its 2025 results (one sentence each, details
 * on demand), its reports and plans, then its spending by Goal and by
 * function as two thin bars. */
export function EntityPanel({
  entity,
  results,
  highlightsSource,
  secretariatTotal,
  onOpenChange,
}: {
  entity: Entity | null;
  /** Results of the organization shown (by code). */
  results: ReadonlyMap<string, OrgResults>;
  highlightsSource: HighlightsSource;
  /** All Secretariat spending on the Secretariat pages, formatted. */
  secretariatTotal: string;
  onOpenChange: (open: boolean) => void;
}) {
  /* Keep the last organization rendered while the panel closes. */
  const [last, setLast] = useState(entity);
  if (entity && entity !== last) setLast(entity);
  const shown = entity ?? last;
  if (!shown) return null;
  return (
    <SidePanel
      open={entity !== null}
      onOpenChange={onOpenChange}
      color={entityColor(shown)}
      eyebrow={
        <Src kind="data" from={`${ENTITIES} → entities[].category`}>
          {categoryLabel(shown.category)}
        </Src>
      }
      title={
        <span className={styles.panelIdentity}>
          <EntityLogo entity={shown} />
          <Src
            kind="data"
            from={`${ENTITIES} → entities[].code, name`}
            note="Display names: entityTitle/plainName in system-orgs/model.ts."
          >
            <PanelTitle entity={shown} />
          </Src>
        </span>
      }
      meta={<PanelMeta entity={shown} />}
      style={toneStyle(entityColor(shown))}
    >
      <PanelBody
        entity={shown}
        results={results.get(shown.code)}
        highlightsSource={highlightsSource}
        secretariatTotal={secretariatTotal}
      />
    </SidePanel>
  );
}

const ENTITIES = "data/system-entities.json";
const PANEL = "system-orgs/EntityPanel.tsx (repo copy)";
const SISTERS =
  "system-orgs/EntityPanel.tsx sisterLinks, lib/sister-sites.ts (across-sites draft)";

/** "Across the sites": the organization on the sister sites (Mandates,
 * then Resources, the order of look/sites.ts). */
function sisterLinks(entity: Entity) {
  const links: {
    site: SisterSiteId;
    href: string;
    label: string;
  }[] = [
    {
      site: "mandates",
      href: mandatesSystemDirectoryUrl,
      label: "UN System directory",
    },
    {
      site: "open",
      href: openOrganizationUrl(entity.code, year),
      label: "Revenue, expenditure and staff",
    },
  ];
  return links.map((link) => ({
    ...link,
    siteName: sisterSites.find((site) => site.id === link.site)!.name,
  }));
}

/** Two names at most (review N1): the short name and the plain name.
 * The official name, when it says more, is behind an info icon after the
 * plain name (a button: keyboard and touch reach it too). */
function PanelTitle({ entity }: { entity: Entity }) {
  const name = plainName(entity);
  const official = officialNameIfDifferent(
    entity.name,
    name,
    entityTitle(entity),
  );
  return (
    <>
      {entityTitle(entity)}
      {name !== entityTitle(entity) && (
        <span className={styles.panelPlain}>
          {name}
          {official && <SourceCitation label="Official name" note={official} />}
        </span>
      )}
    </>
  );
}

/** Header meta: the key money figure first, then the UN System Chart
 * description. */
function PanelMeta({ entity }: { entity: Entity }) {
  return (
    <div className={styles.panelMeta}>
      <p className={styles.panelKeyMoney}>
        <strong
          {...srcAttrs(
            "data",
            `${ENTITIES} → entities[].spending`,
            "CEB expenditure via Open UN (scripts/prepare-system-entities.mjs).",
          )}
        >
          {money(entity.spending)}
        </strong>{" "}
        spent in {year} ·{" "}
        <span
          {...srcAttrs(
            "data",
            `${ENTITIES} → entities[].spending / totalSpending`,
            "Share computed in the browser from one dataset.",
          )}
        >
          {percent(entity.spending / total)}
        </span>{" "}
        of the UN system
      </p>
      {entity.description && (
        <p
          className={styles.panelDescription}
          {...srcAttrs(
            "data",
            `${ENTITIES} → entities[].description`,
            "Description from the UN System Chart (systemchart.un.org).",
          )}
        >
          {entity.description}
        </p>
      )}
    </div>
  );
}

/** The panel body, in the order of importance: results, reports and
 * plans, the spending breakdowns (compact), sources. Who the organization
 * is and what it spent are in the header. */
function PanelBody({
  entity,
  results,
  highlightsSource,
  secretariatTotal,
}: {
  entity: Entity;
  results: OrgResults | undefined;
  highlightsSource: HighlightsSource;
  secretariatTotal: string;
}) {
  return (
    <div className={styles.panelStack}>
      <PanelResults
        entity={entity}
        results={results}
        highlightsSource={highlightsSource}
      />
      <PanelDocuments entity={entity} results={results} />
      <PanelSpending entity={entity} secretariatTotal={secretariatTotal} />
      <p className={styles.panelSource} {...srcAttrs("repo", PANEL)}>
        Expenditure: {moneyScope.ceb}, published by{" "}
        <a href={openUnPage} target="_blank" rel="noreferrer">
          Open UN
        </a>{" "}
        (
        <a href={snapshot.source} target="_blank" rel="noreferrer">
          data
        </a>
        ). Description and logo:{" "}
        <a href="https://systemchart.un.org" target="_blank" rel="noreferrer">
          UN System Chart
        </a>
        .
      </p>
      <PanelElsewhere entity={entity} />
    </div>
  );
}

/** The organization on the sister sites (review N6): one quiet line at
 * the end of the panel, not under "Reports and plans". */
function PanelElsewhere({ entity }: { entity: Entity }) {
  return (
    <p className={styles.panelSource}>
      More on other sites:{" "}
      {sisterLinks(entity).map((link, index) => (
        <Fragment key={link.site}>
          {index > 0 && " · "}
          <a
            href={link.href}
            target="_blank"
            rel="noreferrer"
            {...srcAttrs("agent", SISTERS)}
          >
            {link.label}
            <span className="sr-only"> (opens in a new tab)</span>
          </a>{" "}
          ({link.siteName})
        </Fragment>
      ))}
    </p>
  );
}

/** Reports and plans: this site's Secretariat pages, the annual report,
 * strategic plan and results framework, then (Secretariat) the reports of
 * its departments and offices under their own titles. One compact row
 * each. */
function PanelDocuments({
  entity,
  results,
}: {
  entity: Entity;
  results: OrgResults | undefined;
}) {
  const docs = documentLinks(entity, results);
  const internal = secretariatLinks[entity.code] ?? [];
  const departments = results?.departmentReports ?? [];
  return (
    <section aria-labelledby="panel-docs">
      <h3
        id="panel-docs"
        className={styles.panelHeading}
        {...srcAttrs("repo", PANEL)}
      >
        Reports and plans
      </h3>
      {docs.length === 0 && internal.length === 0 && (
        <p className={`${styles.panelNote} mb-2`}>
          No annual report, strategic plan or results framework is linked for{" "}
          {entity.code} yet.
        </p>
      )}
      {internal.length + docs.length > 0 && (
        <ul className={styles.docList}>
          {internal.map((link) => (
            <li key={link.href}>
              <Link href={link.href} className={styles.docRow}>
                <Landmark aria-hidden className={styles.docIcon} />
                <span
                  className={styles.docTitle}
                  {...srcAttrs("repo", "system-orgs/model.ts secretariatLinks")}
                >
                  {link.label}
                </span>
                <span className={styles.docHost} {...srcAttrs("repo", PANEL)}>
                  On this site
                </span>
                <ArrowRight aria-hidden className={styles.docGo} />
              </Link>
            </li>
          ))}
          {docs.map((doc) => (
            <li key={doc.label}>
              <a
                href={doc.href}
                target="_blank"
                rel="noreferrer"
                className={styles.docRow}
              >
                <doc.icon aria-hidden className={styles.docIcon} />
                <span
                  className={styles.docTitle}
                  {...srcAttrs(
                    "repo",
                    "system-orgs/EntityCard.tsx documentLinks",
                  )}
                >
                  {doc.label}
                </span>
                <span
                  className={styles.docHost}
                  {...srcAttrs("data", doc.from)}
                >
                  {new URL(doc.href).hostname.replace(/^www\./, "")}
                </span>
                <ArrowUpRight aria-hidden className={styles.docGo} />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {departments.length > 0 && (
        <>
          <h4
            id="panel-department-docs"
            className={styles.docSubheading}
            {...srcAttrs("repo", PANEL)}
          >
            Departments and offices
          </h4>
          <ul
            className={styles.docList}
            aria-labelledby="panel-department-docs"
          >
            {departments.map((item) => (
              <li key={item.department}>
                <a
                  href={item.url}
                  target="_blank"
                  rel="noreferrer"
                  className={styles.docRow}
                >
                  <BookOpen aria-hidden className={styles.docIcon} />
                  <span
                    className={styles.docTitle}
                    {...srcAttrs(
                      "data",
                      `data/annual-reports-2025.json → reports[acronym="${item.acronym}"].title`,
                    )}
                  >
                    {item.title}
                  </span>
                  <span
                    className={styles.docHost}
                    {...srcAttrs(
                      "data",
                      `data/annual-reports-2025.json → reports[acronym="${item.acronym}"].url (checked by hand)`,
                    )}
                  >
                    {item.department} ·{" "}
                    {new URL(item.url).hostname.replace(/^www\./, "")}
                  </span>
                  <ArrowUpRight aria-hidden className={styles.docGo} />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

/** Spending in the year, low in the panel: one thin stacked bar by Goal
 * and one by CEB function, then what the money covers. */
function PanelSpending({
  entity,
  secretariatTotal,
}: {
  entity: Entity;
  secretariatTotal: string;
}) {
  const goals: BarPart[] = goalSplit(entity).map(({ goal, amount }) => ({
    key: `goal-${goal.number}`,
    label: goal.number
      ? `${goal.number} ${goalShortNames[goal.number]}`
      : goalShortNames[0],
    amount,
    color: goalColors[goal.number],
  }));
  const functions: BarPart[] = functionSplit(entity).map(
    ({ item, look, amount }) => {
      if (!look) throw new Error(`No look for CEB function ${item.key}`);
      return { key: item.key, label: item.label, amount, color: look.color };
    },
  );
  return (
    <section aria-labelledby="panel-spending">
      <h3
        id="panel-spending"
        className={styles.panelHeading}
        {...srcAttrs("repo", PANEL)}
      >
        Spending in {year}
      </h3>
      <div className={styles.spendList}>
        <SpendingBar
          title="By goal"
          label={`Spending by goal, ${year}`}
          parts={goals}
          from={`${ENTITIES} → entities[].sdgSpending`}
          note="Percent computed in the browser from the same organization's goal split."
        />
        <SpendingBar
          title="By function"
          label={`Spending by function, ${year}`}
          parts={functions}
          from="data/system-entity-functions-2025.json"
          note="Percent computed in the browser from the same organization's function split."
        />
      </div>
      <p
        className={`${styles.panelSource} mt-3`}
        {...srcAttrs(
          "repo",
          "system-orgs/model.ts moneyScope, secretariatScopeNote",
        )}
      >
        {moneyScope.ceb}, {year}.
        {entity.code === "UN Secretariat" &&
          ` ${secretariatScopeNote(secretariatTotal)}`}
        {alsoSecretariatSection.has(entity.code) &&
          ` ${separateOrganizationsNote}`}
      </p>
    </section>
  );
}

/** "Lennart Klein, impacts.unfck.org" from the credit "Compiled by
 * Lennart Klein, impacts.unfck.org" (the text after "compiled by"). */
function compiler(source: HighlightsSource) {
  const match = /^Compiled by (.+)$/.exec(source.attribution);
  if (!match)
    throw new Error(
      `Highlights credit does not start with "Compiled by": ${source.attribution}`,
    );
  return match[1];
}

/** The organization's results, first in the panel. Reviewed results from
 * its report for 2025, one sentence each. Only when it has none: its 2024
 * highlights (by department for the Secretariat), clearly marked as a
 * placeholder while the 2025 results are researched. */
function PanelResults({
  entity,
  results,
  highlightsSource,
}: {
  entity: Entity;
  results: OrgResults | undefined;
  highlightsSource: HighlightsSource;
}) {
  if (results && results.results2025.length > 0)
    return <Results2025 results={results.results2025} />;
  const highlights = results?.highlights2024 ?? [];
  const byDepartment = new Map<string, Highlight[]>();
  for (const record of highlights) {
    const key = record.department ?? "";
    byDepartment.set(key, [...(byDepartment.get(key) ?? []), record]);
  }
  return (
    <section aria-labelledby="panel-results">
      <h3
        id="panel-results"
        className={styles.panelHeading}
        {...srcAttrs("repo", PANEL)}
      >
        Results in {year}
      </h3>
      <p className={styles.placeholderNote} {...srcAttrs("repo", PANEL)}>
        {highlights.length > 0 ? (
          <strong>{placeholderText(highlights.length)}.</strong>
        ) : (
          <strong>No {year} results yet.</strong>
        )}{" "}
        We are still researching the {year} results of {entity.code}.
      </p>
      {highlights.length > 0 && (
        <>
          {[...byDepartment].map(([department, records]) => (
            <div key={department} className="mt-4">
              <ul className={styles.panelQuotes}>
                {records.map((record) => (
                  <li
                    key={record.id}
                    {...srcAttrs(
                      "quote",
                      `data/un-impacts-2024.json → records[id=${record.id}]`,
                      `Sentence from the ${record.report} 2024 annual report, as compiled by ${highlightsSource.attribution}; no page reference.`,
                    )}
                  >
                    {department && (
                      <span className={styles.department}>{department}</span>
                    )}
                    <HighlightText record={record} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <p
            className={`${styles.panelSource} mt-3`}
            {...srcAttrs("repo", PANEL)}
          >
            {highlightLabel}s compiled by{" "}
            <ExternalLink href={highlightsSource.url} className="underline">
              {compiler(highlightsSource)}
            </ExternalLink>
            .
          </p>
        </>
      )}
    </section>
  );
}

/** Reviewed results from the report for 2025: one sentence each, the
 * rest behind each result's "Details" button (ResultItem). */
function Results2025({ results }: { results: ExtractedResult[] }) {
  const code = results[0].code;
  return (
    <section aria-labelledby="panel-results-2025">
      <SrcAggregate
        as="h3"
        id="panel-results-2025"
        className={styles.panelHeading}
        partsId={partsId("system-results-2025", code)}
        from={`data/system-results-2025.json → results[code="${code}"]`}
        build={() => resultsCount(code, results, "Results in 2025")}
      >
        Results in 2025 · {results.length}
      </SrcAggregate>
      <ul className={styles.panelResults}>
        {results.map((result) => (
          <li key={result.id}>
            <ResultItem result={result} />
          </li>
        ))}
      </ul>
    </section>
  );
}
