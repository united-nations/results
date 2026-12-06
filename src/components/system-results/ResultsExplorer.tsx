"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronDown, PenLine, Search, X } from "lucide-react";
import { ExternalLink } from "@un-eosg/ui/components/external-link";
import {
  Chip,
  DisplayTitle,
  Eyebrow,
  SectionTitle,
  SortMenu,
} from "@/components/look";
import {
  updateUrlParams,
  useUrlSearch,
} from "@/components/variants/shared/sentence";
import { searchTerms } from "@/lib/search-text";
import {
  checkedDate,
  hasReport2025,
  highlightsLabel,
  type SystemResults,
} from "@/lib/system-results";
import { year } from "../system-orgs/model";
import orgs from "../system-orgs/orgs.module.css";
import { EntityResultCard } from "./EntityResultCard";
import { EntityResultPanel } from "./EntityResultPanel";
import { HighlightCard } from "./HighlightCard";
import { OtherBodies } from "./OtherBodies";
import {
  buildCards,
  cardMatches,
  listedOthers,
  otherMatches,
  stripQuotes,
  types,
  type Filters,
  type Show,
} from "./model";
import styles from "./system-results.module.css";

export type ResultsMeta = {
  impacts: {
    attribution: string;
    site: string;
    sourceUrl: string;
    revision: string;
  };
  reports: { checkedOn: string };
};

const showLabels: Record<Show, string> = {
  all: "all organizations",
  highlights: "with 2024 highlights",
  report: "with a linked report for 2025",
};

/** Shareable state in the URL, with the keys of the Organizations page
 * where the concept is the same: ?group=system-funds-and-programmes (type),
 * ?org=UNICEF (side panel); and ?show=highlights|report. Replace, no
 * history entries. */
function useUrlState() {
  const params = new URLSearchParams(useUrlSearch());
  const type = types.find((item) => item.id === params.get("group")) ?? null;
  const showParam = params.get("show");
  const show: Show =
    showParam === "highlights" || showParam === "report" ? showParam : "all";
  return { type, show, org: params.get("org") };
}

export function ResultsExplorer({
  data,
  meta,
}: {
  data: SystemResults;
  meta: ResultsMeta;
}) {
  const { type, show, org } = useUrlState();
  const [query, setQuery] = useState("");

  const cards = useMemo(() => buildCards(data.entities), [data.entities]);
  const strip = useMemo(() => stripQuotes(data.strip, cards), [data, cards]);
  const listed = useMemo(
    () => listedOthers(data.otherBodies),
    [data.otherBodies],
  );
  const filters: Filters = {
    terms: searchTerms(query),
    type: type?.key ?? null,
    show,
  };
  const shownCards = cards.filter((card) => cardMatches(card, filters));
  const others = listed.filter((body) => otherMatches(body, filters));
  const openCard = cards.find((card) => card.entity.code === org) ?? null;
  const open = (code: string) => updateUrlParams({ org: code });
  const withReport = cards.filter((card) =>
    hasReport2025(card.results.report),
  ).length;

  return (
    <section aria-labelledby="system-results-title" className={orgs.root}>
      <header className={orgs.intro}>
        <Eyebrow>UN System results</Eyebrow>
        <DisplayTitle id="system-results-title" className={orgs.headline}>
          What UN organizations achieved
        </DisplayTitle>
        <p className={styles.lead}>
          Highlights from the 2024 annual reports of {cards.length}{" "}
          organizations, and a link to the annual report of each, where one is
          verified. Results by country are on{" "}
          <Link href="/system/country-teams/">Country teams</Link>; spending on{" "}
          <Link href="/system/organizations/">Organizations</Link>.
        </p>
      </header>

      <section aria-labelledby="highlights-title" className={styles.highlights}>
        <div className={styles.highlightsHead}>
          <SectionTitle as="h2" id="highlights-title">
            Highlights
          </SectionTitle>
          <span className={styles.sourceTag}>
            <PenLine aria-hidden />
            {highlightsLabel}
          </span>
        </div>
        <ul
          aria-label="Highlights from 2024 annual reports"
          className={styles.quoteGrid}
        >
          {strip.map((quote) => (
            <li key={quote.record.id}>
              <HighlightCard quote={quote} onOpen={open} />
            </li>
          ))}
        </ul>
        <p className={styles.attribution}>
          {meta.impacts.attribution} (
          <ExternalLink href={meta.impacts.sourceUrl}>
            source, revision {meta.impacts.revision.slice(0, 7)}
          </ExternalLink>
          ). No page reference per sentence; not checked against the reports by
          this site. Each organization’s profile has all its highlights.
        </p>
      </section>

      <div className={styles.toolbarGap}>
        <SectionTitle
          as="h2"
          id="organizations-title"
          light={` · ${withReport} with a linked report for 2025`}
        >
          Organizations
        </SectionTitle>
      </div>
      <div
        className={styles.filters}
        role="group"
        aria-label="Filter organizations"
      >
        <label className={orgs.search}>
          <Search aria-hidden className={orgs.searchIcon} />
          <span className="sr-only">Search organizations and highlights</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search a name, acronym or topic"
          />
          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setQuery("")}
              className={orgs.searchClear}
            >
              <X aria-hidden />
            </button>
          )}
        </label>
        <div
          className={styles.filterRow}
          role="group"
          aria-label="Type of organization"
        >
          <Chip
            selected={!type}
            onClick={() => updateUrlParams({ group: null })}
          >
            All types
          </Chip>
          {types.map((item) => (
            <Chip
              key={item.id}
              selected={type?.id === item.id}
              count={item.count}
              onClick={() =>
                updateUrlParams({
                  group: type?.id === item.id ? null : item.id,
                })
              }
            >
              {item.label}
            </Chip>
          ))}
        </div>
        <div className={styles.filterRow}>
          <p role="status" className={orgs.count}>
            <strong>{shownCards.length}</strong>{" "}
            {shownCards.length === 1 ? "organization" : "organizations"}
          </p>
          <SortMenu<Show>
            lead="Show"
            label="Which organizations to show"
            value={show}
            onChange={(value) =>
              updateUrlParams({ show: value === "all" ? null : value })
            }
            options={(Object.keys(showLabels) as Show[]).map((value) => ({
              value,
              label: showLabels[value],
            }))}
            className={orgs.sortToggle}
          />
        </div>
      </div>

      {shownCards.length ? (
        <ul aria-labelledby="organizations-title" className={orgs.grid}>
          {shownCards.map((card) => (
            <li key={card.entity.code}>
              <EntityResultCard card={card} onOpen={open} />
            </li>
          ))}
        </ul>
      ) : (
        <div className={orgs.empty}>
          <p>No organization matches.</p>
        </div>
      )}

      <OtherBodies
        bodies={others}
        listed={listed.length}
        withoutReport={data.otherBodies.length - listed.length}
        onOpen={open}
      />

      <details className={orgs.about}>
        <summary>
          About these sources
          <ChevronDown aria-hidden className={orgs.aboutChevron} />
        </summary>
        <ul>
          <li>
            Highlights: {meta.impacts.attribution}. Each is one sentence from an
            organization’s 2024 annual report, shown as written, without a page
            reference (
            <ExternalLink href={meta.impacts.sourceUrl}>
              source file
            </ExternalLink>
            ).
          </li>
          <li>
            Highlights of Secretariat departments and offices (for example OCHA,
            DPPA, OHCHR, UNODC) show under UN Secretariat; those of DPO and
            UNMAS under Peacekeeping. The Secretariat’s own {year} programme
            results are on{" "}
            <Link href="/secretariat/results/">Secretariat results</Link>.
          </li>
          <li>
            Annual reports were searched for and checked one at a time on{" "}
            {checkedDate(meta.reports.checkedOn)}. Only verified links show.
            “Report for 2025” means the report covers calendar 2025; other
            reports show their period (for example a two-year report or a fiscal
            year). Bodies without an own annual report show the closest
            document, such as a report of the Secretary-General.
          </li>
          <li>
            Types come from the UN System Chart, as on the Organizations page.
          </li>
        </ul>
      </details>

      <EntityResultPanel
        card={openCard}
        attribution={{
          text: meta.impacts.attribution,
          site: meta.impacts.site,
        }}
        onOpenChange={(isOpen) => {
          if (!isOpen) updateUrlParams({ org: null });
        }}
      />
    </section>
  );
}
