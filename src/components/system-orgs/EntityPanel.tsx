"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, ChevronRight } from "lucide-react";
import {
  PanelItem,
  PanelLink,
  PanelLinks,
  PanelList,
  PanelMeta,
  PanelReadMore,
  PanelSection,
  PanelSections,
  PanelText,
  SidePanel,
  SourceMark,
} from "@/components/look";
import { Src } from "@/components/sources/Sourced";
import { srcAttrs } from "@/lib/sources/attrs";
import { openOrganizationUrl } from "@/lib/sister-sites";
import {
  categoryLabel,
  entityColor,
  entityTitle,
  placeholderText,
  plainName,
  secretariatLinks,
  toneStyle,
  year,
  type Entity,
} from "./model";
import {
  attributionLabels,
  resultCitation,
  type ExtractedResult,
  type Highlight,
  type HighlightsSource,
  type OrgResults,
} from "@/lib/system-results";
import { documentLinks, EntityLogo } from "./EntityCard";
import { HighlightText } from "./HighlightText";
import { officialNameIfDifferent } from "./names";
import { resultText, resultTextAttrs } from "./ResultItem";
import styles from "./orgs.module.css";

const ENTITIES = "data/system-entities.json";
const RESULTS = "data/system-results-2025.json";

/** The report that an organization's 2025 results come from. */
export type ResultReport = { title: string; url: string };

/** 640px side panel of one organization (the site's SidePanel and the
 * panel kit). Header: type, logo and name, the official name when it
 * says more. Body, as questions: what it does (the
 * UN System Chart description, "Read more"; its reports and plans as
 * pills);
 * what it achieved in 2025 (each result with "Read more" at its report
 * page); where else to find it: Open UN.
 * `focus: "results"`: the results heading takes focus on open ("All
 * results" on the card). */
export function EntityPanel({
  entity,
  focus,
  results,
  showResults,
  resultReports,
  highlightsSource,
  onOpenChange,
}: {
  entity: Entity | null;
  focus: "results" | null;
  /** Results of the organization shown (by code). */
  results: ReadonlyMap<string, OrgResults>;
  /** False: the "No results" version, no results section. */
  showResults: boolean;
  /** The report the 2025 results come from, by code. */
  resultReports: Readonly<Record<string, ResultReport>>;
  highlightsSource: HighlightsSource;
  onOpenChange: (open: boolean) => void;
}) {
  /* Keep the last organization rendered while the panel closes. */
  const [last, setLast] = useState(entity);
  if (entity && entity !== last) setLast(entity);
  const shown = entity ?? last;
  const resultsHeading = useRef<HTMLHeadingElement>(null);
  if (!shown) return null;
  const own = results.get(shown.code);
  return (
    <SidePanel
      open={entity !== null}
      onOpenChange={onOpenChange}
      onOpenAutoFocus={(event) => {
        // "More results" on the card: open at the results heading (one
        // focus move, in place of the dialog's first control).
        if (focus !== "results" || !resultsHeading.current) return;
        event.preventDefault();
        resultsHeading.current.focus();
      }}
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
      meta={<HeaderMeta entity={shown} />}
      // The page writes ?org= into its address (OrganizationsExplorer).
      share={{ label: `Copy link to ${entityTitle(shown)}` }}
      style={toneStyle(entityColor(shown))}
    >
      <PanelSections>
        <About entity={shown} />
        {showResults && (
          <ResultsSection
            entity={shown}
            results={own}
            report={resultReports[shown.code]}
            highlightsSource={highlightsSource}
            headingRef={resultsHeading}
          />
        )}
        <Elsewhere entity={shown} />
      </PanelSections>
    </SidePanel>
  );
}

/** The acronym and the plain name (two names at most, review N1). */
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

/** Header meta: the official name when it says more (plain meta text:
 * it is identity, not a caveat). r11: the header stays short (title and
 * this line); the description is in the body ("What does it do?"). */
function HeaderMeta({ entity }: { entity: Entity }) {
  const official = officialNameIfDifferent(
    entity.name,
    plainName(entity),
    entityTitle(entity),
  );
  if (!official) return null;
  return (
    <p
      className={styles.panelOfficial}
      {...srcAttrs("data", `${ENTITIES} → entities[].name`)}
    >
      {official}
    </p>
  );
}

/** The first section of the body (r11): the UN System Chart description
 * behind the panel "Read more", then the reports and plans. */
function About({ entity }: { entity: Entity }) {
  const links = <HeaderLinks entity={entity} />;
  if (!entity.description) return links;
  return (
    <PanelSection question="What does it do?">
      <PanelReadMore length={entity.description.length}>
        <PanelText>
          <p
            {...srcAttrs(
              "data",
              `${ENTITIES} → entities[].description`,
              "Description from the UN System Chart (systemchart.un.org).",
            )}
          >
            {entity.description}
          </p>
        </PanelText>
      </PanelReadMore>
      <div className="mt-4">{links}</div>
    </PanelSection>
  );
}

/** The reports and plans at the top: this site's UN Secretariat pages
 * (chevron), then the annual report, strategic plan, results framework
 * and website (docs/organization-scope.md; ArrowUpRight, new tab). */
function HeaderLinks({ entity }: { entity: Entity }) {
  const docs = documentLinks(entity, { website: true });
  const internal = secretariatLinks[entity.code] ?? [];
  if (!docs.length && !internal.length) return null;
  return (
    <ul className={styles.panelActions} aria-label="Reports and plans">
      {internal.map((link) => (
        <li key={link.href}>
          <Link
            href={link.href}
            className={styles.docPill}
            {...srcAttrs("repo", "system-orgs/model.ts secretariatLinks")}
          >
            {link.label}
            <ChevronRight aria-hidden className={styles.docArrow} />
          </Link>
        </li>
      ))}
      {docs.map((doc) => (
        <li key={doc.label}>
          <a
            href={doc.href}
            target="_blank"
            rel="noreferrer"
            className={styles.docPill}
            {...srcAttrs("data", doc.from)}
          >
            {"year" in doc && doc.year ? `${doc.label} ${doc.year}` : doc.label}
            <ArrowUpRight aria-hidden className={styles.docArrow} />
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

/** "2024–25 · with partners": the plain tag line of a result, only when
 * its figure is not for 2025 alone or its credit is shared. */
function tagLine(result: ExtractedResult) {
  const credit = attributionLabels[result.attribution];
  return (
    [result.periodLabel, credit && credit.toLowerCase()]
      .filter(Boolean)
      .join(" · ") || undefined
  );
}

/** "Read more" at the report page (PDF: the page; web reports: the web
 * page, scrolled to the quote), as an arrow button at the foot of the
 * result card. The page number is only in the link's name and the Sources
 * overlay (owner, 8 Dec 2026: no page numbers in the text). */
function ReadMore({
  result,
  title,
}: {
  result: ExtractedResult;
  title: string;
}) {
  const citation = resultCitation(result);
  const page = citation.label.replace("p.", "page");
  // The first words of the result, so that two results on one page have
  // different link names (review V6 #11).
  const words = resultText(result).split(" ");
  const start = `${words.slice(0, 6).join(" ")}${words.length > 6 ? "…" : ""}`;
  const where =
    citation.kind === "web"
      ? `Read more on the ${title} web page “${citation.label}”`
      : citation.href
        ? `Read more in the ${title} report, ${page}`
        : `Read more in the ${title} report; it is on ${page}`;
  const name = `${where}: “${start}”`;
  return (
    <a
      href={citation.href ?? result.reportUrl}
      target="_blank"
      rel="noreferrer"
      className={styles.resultMore}
      aria-label={`${name} (opens in a new tab)`}
      {...srcAttrs(
        "quote",
        citation.from,
        `Quote (${RESULTS} → results["${result.id}"].quote): “${result.quote}”`,
      )}
    >
      Read more
      <span aria-hidden className={styles.resultArrow}>
        <ArrowUpRight />
      </span>
    </a>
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

/** The organization's results, first in the body: one visible line names
 * the report ("Selected highlights from its report:", then the report's
 * own title, which carries its period; clamped to two lines, the full
 * title stays in the link's name),
 * then each 2025 result as a card: its short text, a plain tag line when
 * needed, and an arrow button "Read more" at the report page. One "About
 * these results" mark explains the tags. Without 2025 results: its 2024
 * highlights, marked as placeholders. */
function ResultsSection({
  entity,
  results,
  report,
  highlightsSource,
  headingRef,
}: {
  entity: Entity;
  results: OrgResults | undefined;
  report: ResultReport | undefined;
  highlightsSource: HighlightsSource;
  headingRef: React.Ref<HTMLHeadingElement>;
}) {
  const title = entityTitle(entity);
  const own = results?.results2025 ?? [];
  const question = `What did ${title} achieve in ${year}?`;
  if (own.length > 0) {
    if (!report)
      throw new Error(`${entity.code}: 2025 results but no source report`);
    return (
      <PanelSection
        id="panel-results"
        question={question}
        hint={`${own.length} ${own.length === 1 ? "result" : "results"}`}
        focusable
        headingRef={headingRef}
        source={
          <SourceMark label="About these results">
            Each result is a short form of a statement that an AI model wrote
            from the report text; the Sources overlay shows the full statement.
            “Read more” opens the report at the page the result is on. Tags
            under a result: a period, when the figure is not for {year} alone;
            “with partners”, when the organization achieved it together with
            governments or other organizations; “collective”, when the figure is
            for a whole group and the report does not give the organization’s
            own share.
          </SourceMark>
        }
      >
        <PanelMeta className={styles.resultSource}>
          Selected highlights from its report:{" "}
          <a
            href={report.url}
            target="_blank"
            rel="noreferrer"
            title={report.title}
            className={styles.reportLink}
            {...srcAttrs(
              "data",
              `${RESULTS} → sources[code="${entity.code}"].report.title, url`,
            )}
          >
            <span className={styles.reportTitle}>{report.title}</span>
            <ArrowUpRight aria-hidden className={styles.inlineGlyph} />
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        </PanelMeta>
        <ul className={styles.resultCards}>
          {own.map((result) => {
            const tags = tagLine(result);
            return (
              <li key={result.id} className={styles.resultCard}>
                <p className={styles.resultText} {...resultTextAttrs(result)}>
                  {resultText(result)}
                </p>
                <div className={styles.resultFoot}>
                  {tags && <span className={styles.resultTags}>{tags}</span>}
                  <ReadMore result={result} title={title} />
                </div>
              </li>
            );
          })}
        </ul>
      </PanelSection>
    );
  }

  const highlights = results?.highlights2024 ?? [];
  return (
    <PanelSection
      id="panel-results"
      question={question}
      focusable
      headingRef={headingRef}
    >
      <PanelMeta>
        We are still collecting the {year} results of {title}.
        {highlights.length > 0 && ` ${placeholderText(highlights.length)}:`}
      </PanelMeta>
      {highlights.length > 0 && (
        <>
          <PanelList>
            {highlights.map((record: Highlight) => (
              <PanelItem
                key={record.id}
                meta={record.department}
                className={styles.panelPlaceholder}
              >
                <span
                  {...srcAttrs(
                    "quote",
                    `data/un-impacts-2024.json → records[id=${record.id}]`,
                    `Sentence from the ${record.report} 2024 annual report, as compiled by ${highlightsSource.attribution}; no page reference.`,
                  )}
                >
                  <HighlightText record={record} />
                </span>
              </PanelItem>
            ))}
          </PanelList>
          <PanelMeta>
            2024 highlights compiled by{" "}
            <a
              href={highlightsSource.url}
              target="_blank"
              rel="noreferrer"
              className={styles.inlineLink}
            >
              {compiler(highlightsSource)}
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
            .
          </PanelMeta>
        </>
      )}
    </PanelSection>
  );
}

/** Where else: the organization on Open UN (owner, 16 Dec 2026: no
 * expenditure on this page, only the link). An organization without its
 * own CEB row is not on Open UN, so it has no such section. No UN System
 * Chart link (owner, 10 Dec 2026: it links the whole chart, not the
 * organization) and no Mandate Registry link: it has no page per
 * organization yet (owner decision D8). */
function Elsewhere({ entity }: { entity: Entity }) {
  if (entity.ceb === "secretariat" || entity.ceb === "not-reported")
    return null;
  const title = entityTitle(entity);
  return (
    <PanelSection
      id="panel-elsewhere"
      question={`Where else can I find ${title}?`}
    >
      <PanelLinks>
        <PanelLink href={openOrganizationUrl(entity.code, year)} external>
          {title} on Open UN
        </PanelLink>
      </PanelLinks>
      {entity.code === "UN Secretariat" && (
        // Open UN shows the CEB rows of Peacekeeping Operations and UNODC
        // (part of the UN Secretariat card; snapshot.mergedInto) apart.
        <PanelMeta>
          Open UN shows peacekeeping operations and UNODC separately.
        </PanelMeta>
      )}
    </PanelSection>
  );
}
