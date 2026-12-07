"use client";

/* eslint-disable @next/next/no-img-element -- Official goal artwork. */
import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Landmark,
  ScrollText,
  Wallet,
} from "lucide-react";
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
import { withBasePath } from "@/lib/paths";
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
  plainName,
  secretariatLinks,
  secretariatScopeNote,
  snapshot,
  toneStyle,
  total,
  year,
  type Entity,
} from "./model";
import { ExternalLink } from "@un-eosg/ui/components/external-link";
import type {
  ExtractedResult,
  Highlight,
  HighlightsSource,
  OrgResults,
} from "@/lib/system-results";
import { documentLinks, EntityLogo } from "./EntityCard";
import { HighlightText } from "./HighlightText";
import { ResultItem, resultsCount } from "./ResultItem";
import styles from "./orgs.module.css";

/** 640px side panel of one organization (the site's SidePanel): who it
 * is, what it spent in 2025 (CEB), on which goals and functions, and its
 * plan documents or this site's Secretariat pages. */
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
        <Src
          kind="data"
          from={`${ENTITIES} → entities[].code, name`}
          note="Display names: entityTitle/plainName in system-orgs/model.ts."
        >
          <PanelTitle entity={shown} />
        </Src>
      }
      meta={
        officialName(shown) && (
          <Src kind="data" from={`${ENTITIES} → entities[].name`}>
            {officialName(shown)}
          </Src>
        )
      }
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

/** "Across the sites": the organization on the sister sites, as link
 * buttons after its reports and plans (Mandates, then Resources, the order
 * of look/sites.ts). */
function sisterLinks(entity: Entity) {
  const links: {
    site: SisterSiteId;
    href: string;
    label: string;
    icon: typeof Wallet;
  }[] = [
    {
      site: "mandates",
      href: mandatesSystemDirectoryUrl,
      label: "UN System directory",
      icon: ScrollText,
    },
    {
      site: "open",
      href: openOrganizationUrl(entity.code, year),
      label: "Revenue, expenditure and staff",
      icon: Wallet,
    },
  ];
  return links.map((link) => ({
    ...link,
    siteName: sisterSites.find((site) => site.id === link.site)!.name,
  }));
}

function PanelTitle({ entity }: { entity: Entity }) {
  const name = plainName(entity);
  return (
    <>
      {entityTitle(entity)}
      {name !== entityTitle(entity) && (
        <span className={styles.panelPlain}>{name}</span>
      )}
    </>
  );
}

/** The official name, when it says more than the plain name. */
function officialName(entity: Entity) {
  const short = entity.name
    .replace(/^United Nations\b/, "UN")
    .replace(/'/g, "’");
  return short !== plainName(entity) && entity.name !== entity.code
    ? entity.name
    : undefined;
}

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
  const goals = goalSplit(entity);
  const goalSum = goals.reduce((sum, item) => sum + item.amount, 0);
  const maxGoal = goals[0]?.amount ?? 0;
  const functions = functionSplit(entity);
  const functionSum = functions.reduce((sum, item) => sum + item.amount, 0);
  const docs = documentLinks(entity, results);
  const internal = secretariatLinks[entity.code] ?? [];
  return (
    <div className={styles.panelStack}>
      <PanelResults
        entity={entity}
        results={results}
        highlightsSource={highlightsSource}
      />
      <div className={styles.panelStats}>
        <EntityLogo entity={entity} size="lg" />
        <div>
          <span
            className={styles.panelBig}
            {...srcAttrs(
              "data",
              `${ENTITIES} → entities[].spending`,
              "CEB expenditure via Open UN (scripts/prepare-system-entities.mjs).",
            )}
          >
            {money(entity.spending)}
          </span>
          <span className={styles.panelBigLabel} {...srcAttrs("repo", PANEL)}>
            {year} expenditure
          </span>
        </div>
        <div>
          <span
            className={styles.panelBig}
            {...srcAttrs(
              "data",
              `${ENTITIES} → entities[].spending / totalSpending`,
              "Share computed in the browser from one dataset.",
            )}
          >
            {percent(entity.spending / total)}
          </span>
          <span className={styles.panelBigLabel} {...srcAttrs("repo", PANEL)}>
            of the UN system
          </span>
        </div>
      </div>
      <p
        className={styles.panelScope}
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

      {goals.length > 0 && (
        <section aria-labelledby="panel-goals">
          <h3
            id="panel-goals"
            className={styles.panelHeading}
            {...srcAttrs("repo", PANEL)}
          >
            Spending by goal, {year}
          </h3>
          <ul className={styles.goalRows}>
            {goals.map(({ goal, amount }) => (
              <li key={goal.number} style={toneStyle(goalColors[goal.number])}>
                {goal.icon ? (
                  <img
                    src={withBasePath(goal.icon)}
                    alt=""
                    width={40}
                    height={40}
                    loading="lazy"
                    className={styles.goalIcon}
                  />
                ) : (
                  <span aria-hidden className={styles.goalIconBlank}>
                    –
                  </span>
                )}
                <span
                  className={styles.goalRowName}
                  {...srcAttrs("repo", "system-orgs/model.ts goalShortNames")}
                >
                  {goal.number ? `${goal.number} · ` : ""}
                  {goalShortNames[goal.number]}
                </span>
                <span
                  className={styles.goalRowFigures}
                  {...srcAttrs(
                    "data",
                    `${ENTITIES} → entities[].sdgSpending`,
                    "Percent computed in the browser from the same organization's goal split.",
                  )}
                >
                  {money(amount)}
                  <span>{Math.round((amount / goalSum) * 100) || "<1"}%</span>
                </span>
                <span aria-hidden className={styles.goalRowTrack}>
                  <span style={{ width: `${(amount / maxGoal) * 100}%` }} />
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {functions.length > 0 && (
        <section aria-labelledby="panel-functions">
          <h3
            id="panel-functions"
            className={styles.panelHeading}
            {...srcAttrs("repo", PANEL)}
          >
            Spending by function, {year}
          </h3>
          <span aria-hidden className={styles.functionBar}>
            {functions.map(({ item, look, amount }) => (
              <span
                key={item.key}
                style={{
                  flexGrow: amount / functionSum,
                  background: look?.color,
                }}
              />
            ))}
          </span>
          <ul className={styles.functionLegend}>
            {functions.map(({ item, look, amount }) => (
              <li key={item.key}>
                <span
                  aria-hidden
                  className={styles.legendDot}
                  style={{ background: look?.color }}
                />
                <span
                  className="flex-1"
                  {...srcAttrs(
                    "data",
                    "data/system-entity-functions-2025.json → functions[].label",
                  )}
                >
                  {item.label}
                </span>
                <span
                  className="tabular-nums"
                  {...srcAttrs(
                    "data",
                    "data/system-entity-functions-2025.json",
                    "Percent computed in the browser from the same organization's function split.",
                  )}
                >
                  {money(amount)} ·{" "}
                  {Math.round((amount / functionSum) * 100) || "<1"}%
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="panel-docs">
        <h3
          id="panel-docs"
          className={styles.panelHeading}
          {...srcAttrs("repo", PANEL)}
        >
          Reports and plans
        </h3>
        {internal.length > 0 && (
          <ul className={`${styles.docList} mb-2.5`}>
            {internal.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className={styles.docCard}>
                  <span className={styles.docIcon}>
                    <Landmark aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span
                      className={styles.docTitle}
                      {...srcAttrs(
                        link.label === "Full programme page" ? "agent" : "repo",
                        "system-orgs/model.ts secretariatLinks",
                      )}
                    >
                      {link.label}
                    </span>
                    <span
                      className={styles.docHost}
                      {...srcAttrs("repo", PANEL)}
                    >
                      On this site
                    </span>
                  </span>
                  <ArrowRight aria-hidden className={styles.docGo} />
                </Link>
              </li>
            ))}
          </ul>
        )}
        {docs.length === 0 && internal.length === 0 && (
          <p className={`${styles.panelNote} mb-2.5`}>
            No annual report, strategic plan or results framework is linked for{" "}
            {entity.code} yet.
          </p>
        )}
        <ul className={styles.docList}>
          {docs.map((doc) => (
            <li key={doc.label}>
              <a
                href={doc.href}
                target="_blank"
                rel="noreferrer"
                className={styles.docCard}
              >
                <span className={styles.docIcon}>
                  <doc.icon aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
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
                </span>
                <ArrowUpRight aria-hidden className={styles.docGo} />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            </li>
          ))}
          {sisterLinks(entity).map((link) => (
            <li key={link.site}>
              <a
                href={link.href}
                target="_blank"
                rel="noreferrer"
                className={styles.docCard}
              >
                <span className={styles.docIcon}>
                  <link.icon aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span
                    className={styles.docTitle}
                    {...srcAttrs("agent", SISTERS)}
                  >
                    {link.label}
                  </span>
                  <span
                    className={styles.docHost}
                    {...srcAttrs("repo", "look/sites.ts sisterSites")}
                  >
                    {link.siteName}
                  </span>
                </span>
                <ArrowUpRight aria-hidden className={styles.docGo} />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            </li>
          ))}
        </ul>
      </section>

      {entity.description && (
        <p
          className={styles.panelLead}
          {...srcAttrs(
            "data",
            `${ENTITIES} → entities[].description`,
            "Description from the UN System Chart (systemchart.un.org).",
          )}
        >
          {entity.description}
        </p>
      )}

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
    </div>
  );
}

/** The organization's results, first in the panel: reviewed results from
 * its report for 2025 (each with a "Read more" link to its page) when there are any, then its 2024
 * highlights, by department for the Secretariat. */
function PanelResults({
  entity,
  results,
  highlightsSource,
}: {
  entity: Entity;
  results: OrgResults | undefined;
  highlightsSource: HighlightsSource;
}) {
  const highlights = results?.highlights2024 ?? [];
  const byDepartment = new Map<string, Highlight[]>();
  for (const record of highlights) {
    const key = record.department ?? "";
    byDepartment.set(key, [...(byDepartment.get(key) ?? []), record]);
  }
  const departmentReport = new Map(
    (results?.departmentReports ?? []).map((item) => [
      item.department,
      item.url,
    ]),
  );
  return (
    <>
      {results && results.results2025.length > 0 && (
        <Results2025 results={results.results2025} />
      )}
      <section aria-labelledby="panel-highlights">
        <h3
          id="panel-highlights"
          className={styles.panelHeading}
          {...srcAttrs("repo", PANEL)}
        >
          2024 highlights
        </h3>
        {highlights.length ? (
          <>
            {[...byDepartment].map(([department, records]) => (
              <div key={department} className="mb-4">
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
                {department && departmentReport.get(department) && (
                  <ExternalLink
                    href={departmentReport.get(department) as string}
                    className={`${styles.docPill} mt-2`}
                  >
                    {department} annual report
                    <ArrowUpRight aria-hidden className={styles.docArrow} />
                  </ExternalLink>
                )}
              </div>
            ))}
            <p className={styles.panelSource} {...srcAttrs("repo", PANEL)}>
              One sentence each from the 2024 annual reports, without a page
              reference.{" "}
              <ExternalLink href={highlightsSource.url} className="underline">
                {highlightsSource.attribution}
              </ExternalLink>
              .
            </p>
          </>
        ) : (
          <p className={styles.panelNote}>
            No 2024 highlights are compiled for {entity.code} yet.
          </p>
        )}
      </section>
    </>
  );
}

/** Reviewed results from the report for 2025, each with a "Read more"
 * link to its page (or web page) and its verbatim quote. */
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
        Results in 2025
      </SrcAggregate>
      <ul className={styles.panelResults}>
        {results.map((result) => (
          <li key={result.id}>
            <ResultItem result={result} />
          </li>
        ))}
      </ul>
      <p className={`${styles.panelSource} mt-3`} {...srcAttrs("repo", PANEL)}>
        From the organization’s report for 2025, checked by a second reader.
        “With partners”: achieved with governments or other organizations;
        “Collective”: a figure for a whole group, the organization’s share not
        known.
      </p>
    </section>
  );
}
