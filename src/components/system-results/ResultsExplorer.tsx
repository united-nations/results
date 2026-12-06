"use client";

/* eslint-disable @next/next/no-img-element -- Official goal artwork. */
import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronDown, PenLine, Search, X } from "lucide-react";
import { ExternalLink } from "@un-eosg/ui/components/external-link";
import {
  ActionPill,
  Chip,
  DisplayTitle,
  Eyebrow,
  PillToggle,
  SectionTitle,
  SortMenu,
} from "@/components/look";
import {
  updateUrlParams,
  useUrlSearch,
} from "@/components/variants/shared/sentence";
import { withBasePath } from "@/lib/paths";
import { searchTerms } from "@/lib/search-text";
import {
  checkedDate,
  hasReport2025,
  highlightsLabel,
  type SystemResults,
} from "@/lib/system-results";
import {
  categoryLabel,
  goalColors,
  goalShortNames,
  toneStyle,
  year,
} from "../system-orgs/model";
import orgs from "../system-orgs/orgs.module.css";
import { EntityResultCard } from "./EntityResultCard";
import { EntityResultPanel } from "./EntityResultPanel";
import { HighlightCard } from "./HighlightCard";
import { OtherBodies } from "./OtherBodies";
import {
  buildCards,
  cardMatches,
  goals,
  otherMatches,
  quoteMatches,
  rotateHighlights,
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
    licence: string;
  };
  reports: { checkedOn: string; file: string };
};

/** Highlights shown before "Show all". */
const FIRST_QUOTES = 7;

/** Shareable state in the URL: ?type=funds-and-programmes, ?goal=3,
 * ?show=highlights|report, ?org=UNICEF (the side panel), as on the
 * Organizations page (replace, no history entries). */
function useUrlState() {
  const params = new URLSearchParams(useUrlSearch());
  const type = types.find((item) => item.slug === params.get("type")) ?? null;
  const goalNumber = Number(params.get("goal"));
  const goal = goals.find((item) => item.number === goalNumber) ?? null;
  const showParam = params.get("show");
  const show: Show =
    showParam === "highlights" || showParam === "report" ? showParam : "all";
  return { type, goal, show, org: params.get("org") };
}

export function ResultsExplorer({
  data,
  meta,
}: {
  data: SystemResults;
  meta: ResultsMeta;
}) {
  const { type, goal, show, org } = useUrlState();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<"amount" | "name">("amount");
  const [allQuotes, setAllQuotes] = useState(false);

  const cards = useMemo(() => buildCards(data.entities), [data.entities]);
  const quotes = useMemo(
    () => rotateHighlights(cards, data.otherBodies),
    [cards, data.otherBodies],
  );
  const filters: Filters = {
    terms: searchTerms(query),
    type: type?.key ?? null,
    goal: goal?.number ?? null,
    show,
  };
  const filtered = cards.filter((card) => cardMatches(card, filters));
  const shownCards =
    sort === "name"
      ? [...filtered].sort((a, b) => a.entity.code.localeCompare(b.entity.code))
      : filtered;
  const shownQuotes = quotes.filter((quote) => quoteMatches(quote, filters));
  const visibleQuotes = allQuotes
    ? shownQuotes
    : shownQuotes.slice(0, FIRST_QUOTES);
  const others = data.otherBodies.filter((body) => otherMatches(body, filters));
  const openCard = cards.find((card) => card.entity.code === org) ?? null;
  const open = (code: string) => updateUrlParams({ org: code });
  const anyFilter = Boolean(
    type || goal || show !== "all" || filters.terms.length,
  );
  const withReport = cards.filter((card) =>
    hasReport2025(card.results.report),
  ).length;
  const withHighlights = cards.filter(
    (card) => card.results.highlights2024.length,
  ).length;
  const checked = checkedDate(meta.reports.checkedOn);

  return (
    <section aria-labelledby="system-results-title" className={orgs.root}>
      <header className={orgs.intro}>
        <Eyebrow>UN System results</Eyebrow>
        <DisplayTitle
          id="system-results-title"
          lead={`${cards.length} UN organizations`}
          className={orgs.headline}
        >
          {" "}
          and what they report they achieved
        </DisplayTitle>
        <p className={styles.lead}>
          Highlights from the 2024 annual reports of {withHighlights} of them,
          compiled by hand, and the annual report for 2025 of every
          organization, where one exists. Results by country are on{" "}
          <Link href="/system/country-teams/">Country teams</Link>; money by
          Goal on <Link href="/system/organizations/">Organizations</Link>.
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
        {visibleQuotes.length ? (
          <ul
            aria-label="Highlights from 2024 annual reports"
            className={styles.quoteGrid}
            data-strip={allQuotes ? undefined : ""}
            data-feature={anyFilter ? undefined : ""}
          >
            {visibleQuotes.map((quote) => (
              <li key={quote.record.id}>
                <HighlightCard quote={quote} onOpen={open} />
              </li>
            ))}
          </ul>
        ) : (
          <div className={orgs.empty}>
            <p>No highlight matches these filters.</p>
          </div>
        )}
        {shownQuotes.length > FIRST_QUOTES && (
          <div className={styles.more}>
            <ActionPill
              variant="primary"
              onClick={() => setAllQuotes((value) => !value)}
            >
              {allQuotes
                ? "Show fewer highlights"
                : `Show all ${shownQuotes.length} highlights`}
            </ActionPill>
          </div>
        )}
        <p className={styles.attribution}>
          {meta.impacts.attribution} (
          <ExternalLink href={meta.impacts.sourceUrl}>
            source, revision {meta.impacts.revision.slice(0, 7)}
          </ExternalLink>
          ). Selected and written by hand from 2024 annual reports; no page
          reference per sentence. Not checked against the reports by this site.
        </p>
      </section>

      <div
        className={styles.filters}
        role="group"
        aria-label="Filter organizations"
      >
        <div className={orgs.toolbar} style={{ margin: 0 }}>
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
          <PillToggle<Show>
            label="Show"
            value={show}
            onChange={(value) =>
              updateUrlParams({ show: value === "all" ? null : value })
            }
            options={[
              { value: "all", label: "All" },
              { value: "highlights", label: "With highlights" },
              { value: "report", label: "With a linked 2025 report" },
            ]}
          />
        </div>
        <div className={styles.filterRow}>
          <span className={styles.filterLabel} id="type-filter">
            Type
          </span>
          <Chip
            selected={!type}
            onClick={() => updateUrlParams({ type: null })}
          >
            All
          </Chip>
          {types.map((item) => (
            <Chip
              key={item.slug}
              selected={type?.slug === item.slug}
              count={
                cards.filter((card) => card.entity.category === item.key).length
              }
              onClick={() =>
                updateUrlParams({
                  type: type?.slug === item.slug ? null : item.slug,
                })
              }
            >
              {categoryLabel(item.key)}
            </Chip>
          ))}
        </div>
        <div className={styles.filterRow}>
          <span className={styles.filterLabel} id="goal-filter">
            Goal
          </span>
          <ul
            className={styles.goals}
            aria-labelledby="goal-filter"
            data-selected={goal ? "" : undefined}
          >
            {goals.map((item) => (
              <li key={item.number}>
                <button
                  type="button"
                  className={styles.goalButton}
                  aria-pressed={goal?.number === item.number}
                  title={`Goal ${item.number}: ${goalShortNames[item.number]}`}
                  onClick={() =>
                    updateUrlParams({
                      goal:
                        goal?.number === item.number
                          ? null
                          : String(item.number),
                    })
                  }
                >
                  <img
                    src={withBasePath(item.icon as string)}
                    alt={`Goal ${item.number}: ${goalShortNames[item.number]}`}
                    width={44}
                    height={44}
                    loading="lazy"
                  />
                </button>
              </li>
            ))}
          </ul>
        </div>
        {goal && (
          <p
            className={styles.goalNote}
            style={toneStyle(goalColors[goal.number])}
          >
            <span>
              <strong>
                Goal {goal.number}: {goalShortNames[goal.number]}.
              </strong>{" "}
              Organizations that spend on this Goal (CEB {year} data). The
              highlights are not tagged by Goal.
            </span>
            <button
              type="button"
              className={styles.clear}
              onClick={() => updateUrlParams({ goal: null })}
            >
              <X aria-hidden />
              All Goals
            </button>
          </p>
        )}
      </div>

      <div className={orgs.toolbar}>
        <SectionTitle
          as="h2"
          light={
            anyFilter
              ? undefined
              : ` · ${withReport} with a linked report for 2025`
          }
        >
          {anyFilter ? "Matching organizations" : "Organizations"}
        </SectionTitle>
      </div>
      <div className={orgs.toolbar} style={{ marginTop: 0 }}>
        <p role="status" className={orgs.count}>
          <strong>{shownCards.length}</strong>{" "}
          {shownCards.length === 1 ? "organization" : "organizations"}
        </p>
        <SortMenu<"amount" | "name">
          label="Sort organizations"
          value={sort}
          onChange={setSort}
          options={[
            { value: "amount", label: `largest ${year} spending first` },
            { value: "name", label: "A–Z" },
          ]}
          className={orgs.sortToggle}
        />
      </div>
      {shownCards.length ? (
        <ul aria-label="Organizations" className={orgs.grid}>
          {shownCards.map((card) => (
            <li key={card.entity.code}>
              <EntityResultCard card={card} onOpen={open} />
            </li>
          ))}
        </ul>
      ) : (
        <div className={orgs.empty}>
          <p>No organization matches these filters.</p>
        </div>
      )}

      <OtherBodies
        bodies={others}
        total={data.otherBodies.length}
        onOpen={open}
      />
      {(type || goal) && (
        <p className={styles.othersIntro}>
          The Type and Goal filters apply to the organization cards only.
        </p>
      )}

      <details className={orgs.about}>
        <summary>
          About these sources
          <ChevronDown aria-hidden className={orgs.aboutChevron} />
        </summary>
        <ul>
          <li>
            Highlights: {meta.impacts.attribution}. They are sentences selected
            and written by hand from the organizations’ 2024 annual reports,
            without a page reference, and are shown as written (
            <ExternalLink href={meta.impacts.sourceUrl}>
              source file
            </ExternalLink>
            ). {meta.impacts.licence}
          </li>
          <li>
            Highlights of Secretariat departments and offices (for example OCHA,
            DPPA, OHCHR, UNODC) show under the UN Secretariat card; those of DPO
            and UNMAS under Peacekeeping. The Secretariat’s own {year} programme
            results are on{" "}
            <Link href="/secretariat/results/">Secretariat results</Link>.
          </li>
          <li>
            Annual reports: found and reviewed by hand, checked on {checked}.
            Only verified links are shown. Where a report for 2025 is known but
            its link could not be verified, the page names it without a link.
            Bodies without an own annual report show the closest document (for
            example a report of the Secretary-General).
          </li>
          <li>
            Periods are as each report states them; some cover a fiscal year or
            two years.
          </li>
          <li>
            Type and Goal come from this site’s Organizations data (UN System
            Chart groups; CEB {year} expenditure by Goal). The Goal filter lists
            organizations that spend on a Goal; it does not say that their
            highlights are about that Goal.
          </li>
          <li>
            Results from the reports for 2025, each with its page and quote,
            will follow; they are not yet extracted.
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
