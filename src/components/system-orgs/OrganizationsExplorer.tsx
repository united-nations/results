"use client";

/* eslint-disable @next/next/no-img-element -- Official goal artwork. */
import { useMemo, useState, type ReactNode } from "react";
import { ChevronDown, Layers, Search, X } from "lucide-react";
import { Chip, SectionTitle } from "@/components/look";
import { GoalTiles } from "@/components/goals/GoalTiles";
import { SearchEverywhereButton } from "@/components/search/SearchEverywhereButton";
import {
  updateUrlParams,
  useUrlSearch,
} from "@/components/variants/shared/sentence";
import { withBasePath } from "@/lib/paths";
import { normalizeSearchText, searchTerms } from "@/lib/search-text";
import { SHOW_PREVIEW } from "@/lib/site-variant";
import {
  mandatesSystemDirectoryUrl,
  openGoalsUrl,
  systemChartUrl,
} from "@/lib/sister-sites";
import {
  withoutResults,
  type HighlightsSource,
  type OrgResults,
} from "@/lib/system-results";
import {
  byTitle,
  countPhrase,
  entities,
  entitySearchText,
  goalShortNames,
  groupsByLens,
  snapshot,
  toneStyle,
  year,
  type Entity,
  type Group,
} from "./model";
import { EntityCard } from "./EntityCard";
import { EntityPanel, type ResultReport } from "./EntityPanel";
import { statementCheck } from "./ResultItem";
import { WithCardVersion, type CardVersion } from "./OrganizationsSwitcher";
import styles from "./orgs.module.css";

/** The page state that can be shared lives in the URL: ?group=sdg-3 (a
 * Goal), ?type=system-funds-and-programmes (a type of organization; both
 * filters at once, owner, 16 Dec 2026), ?pillars=1 (extended profile
 * only), ?org=UNDP (and ?orgcard=, the card version;
 * OrganizationsSwitcher). The old ?by=system has no effect: the list
 * without filters is by type anyway. */
function useUrlState() {
  const params = new URLSearchParams(useUrlSearch());
  const goal =
    groupsByLens.goal.find((item) => item.id === params.get("group")) ?? null;
  const type =
    groupsByLens.system.find((item) => item.id === params.get("type")) ?? null;
  const org =
    entities.find((entity) => entity.code === params.get("org")) ?? null;
  return {
    goal,
    type,
    org,
    // The five Ps: in review, extended profile only (SHOW_PREVIEW).
    byPillar: SHOW_PREVIEW && params.get("pillars") === "1",
  };
}

const sectionId = (group: Group) => `orgs-${group.id}`;

/** Organizations whose CEB amounts by Goal are budget, not expenditure
 * (About this page). */
const budgetByGoal = entities
  .filter((entity) => entity.goalAmounts === "budget")
  .map((entity) => entity.code);

/** Organizations without their own CEB row (About this page). */
const withoutCebRow = {
  secretariat: entities
    .filter((entity) => entity.ceb === "secretariat")
    .map((entity) => entity.code),
  notReported: entities
    .filter((entity) => entity.ceb === "not-reported")
    .map((entity) => entity.code),
};

type ExplorerProps = {
  /** Results and annual report link of each organization. */
  results: OrgResults[];
  /** The report the 2025 results come from, by organization code. */
  resultReports: Record<string, ResultReport>;
  highlightsSource: HighlightsSource;
};

/** The page version (?orgcard=, OrganizationsSwitcher) decides whether
 * it shows results at all. */
export function OrganizationsExplorer(props: ExplorerProps) {
  return (
    <WithCardVersion>
      {(version) => <Explorer {...props} version={version} />}
    </WithCardVersion>
  );
}

function Explorer({
  results: allResults,
  resultReports,
  highlightsSource,
  version,
}: ExplorerProps & { version: CardVersion }) {
  /* "No results": no result or highlight anywhere on the page (cards,
   * panel, search), only the reports and plans. */
  const showResults = version !== "none";
  const results = useMemo(
    () => (showResults ? allResults : allResults.map(withoutResults)),
    [showResults, allResults],
  );
  const { goal, type, org, byPillar } = useUrlState();
  const [query, setQuery] = useState("");
  /* The panel opens at its results heading when "More results" opened it. */
  const [panelFocus, setPanelFocus] = useState<"results" | null>(null);

  const byCode = useMemo(
    () => new Map(results.map((item) => [item.code, item])),
    [results],
  );
  const withResults = results.filter((item) => item.results2025.length);
  const withHighlightOnly = results.filter(
    (item) => !item.results2025.length && item.lead,
  );
  /* Search text: names, goals, function, type and the results the page
   * shows (headline and statement of the 2025 results, else the 2024
   * highlights that stand in). */
  const searchIndex = useMemo(
    () =>
      new Map(
        entities.map((entity) => {
          const own = byCode.get(entity.code);
          const shown = own?.results2025.length
            ? own.results2025.map((result) =>
                normalizeSearchText(
                  `${result.headline ?? ""} ${result.statement}`,
                ),
              )
            : (own?.highlights2024 ?? []).map(
                (record) =>
                  `${record.searchText} ${(record.department ?? "").toLowerCase()}`,
              );
          return [entity.code, [entitySearchText(entity), ...shown].join(" ")];
        }),
      ),
    [byCode],
  );
  const terms = searchTerms(query);
  const matches = (entity: Entity) => {
    const text = searchIndex.get(entity.code) ?? "";
    return terms.every((term) => text.includes(term));
  };
  const goalNumber = goal?.goal?.number ?? null;
  /* In a Goal: largest expenditure on that Goal first (Group.members);
   * in a type section: largest expenditure first; a search across all
   * organizations: A–Z; a search under a Goal keeps the Goal order. */
  const inType = (entity: Entity) => !type || type.members.includes(entity);
  const pool = goal ? goal.members : entities;
  const shown = pool.filter((entity) => inType(entity) && matches(entity));
  /* The type chips count the organizations of each type in the chosen
   * Goal and search (all types: the sum). */
  const typeCount = (group: Group) =>
    pool.filter((entity) => group.members.includes(entity) && matches(entity))
      .length;
  const sections = type ? [type] : groupsByLens.system;

  const selectGoal = (number: number | null) =>
    updateUrlParams({ group: number === null ? null : `sdg-${number}` });
  const selectType = (group: Group | null) =>
    updateUrlParams({ type: group?.id ?? null });
  const open = (entity: Entity, focus?: "results") => {
    setPanelFocus(focus ?? null);
    updateUrlParams({ org: entity.code });
  };

  const list = (members: Entity[], label: string) => (
    <ul
      aria-label={label}
      className={styles.grid}
      data-no-results={showResults ? undefined : ""}
    >
      {members.map((entity) => (
        <li key={entity.code}>
          <EntityCard
            entity={entity}
            goal={goalNumber}
            results={byCode.get(entity.code)}
            version={version}
            showResults={showResults}
            onOpen={open}
          />
        </li>
      ))}
    </ul>
  );

  return (
    <section
      aria-label={
        showResults
          ? `What UN organizations report they achieved in ${year}`
          : "UN organizations"
      }
      className={styles.root}
    >
      {showResults && (
        <header className={styles.intro}>
          <p className={styles.lede}>
            Results from the {year} annual reports of {withResults.length}{" "}
            organizations, each linked to the report page it comes from. For{" "}
            {withHighlightOnly.length} more, a 2024 highlight stands in until we
            add their {year} results.
          </p>
        </header>
      )}

      {/* Filter box (owner, 16 Dec 2026): search, type of organization
          and Goal at once, each on one labelled line; the Goals with their
          names in two rows. */}
      <div
        role="group"
        aria-labelledby="orgs-filter-label"
        className={styles.filterBox}
      >
        <h2 id="orgs-filter-label" className="sr-only">
          Filter organizations
        </h2>
        <div className={styles.filterField}>
          <label htmlFor="orgs-search" className={styles.fieldLabel}>
            Search<span className="sr-only"> organizations</span>
          </label>
          <div className={styles.search}>
            <Search aria-hidden className={styles.searchIcon} />
            <input
              id="orgs-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={
                showResults ? "A name, acronym or result" : "A name or acronym"
              }
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setQuery("")}
                className={styles.searchClear}
              >
                <X aria-hidden />
              </button>
            )}
          </div>
        </div>
        <div
          role="group"
          aria-labelledby="orgs-type-label"
          className={styles.filterField}
        >
          <p id="orgs-type-label" className={styles.fieldLabel}>
            Type of organization
          </p>
          <ul className={styles.typeChips}>
            <li>
              <Chip selected={!type} onClick={() => selectType(null)}>
                All
              </Chip>
            </li>
            {groupsByLens.system.map((group) => (
              <li key={group.id}>
                <Chip
                  selected={type?.id === group.id}
                  count={typeCount(group)}
                  onClick={() =>
                    selectType(type?.id === group.id ? null : group)
                  }
                >
                  {group.short}
                </Chip>
              </li>
            ))}
          </ul>
        </div>
        <div
          role="group"
          aria-labelledby="orgs-goal-label"
          className={styles.filterField}
        >
          <div>
            <p id="orgs-goal-label" className={styles.fieldLabel}>
              Sustainable Development Goal
            </p>
            <p className={styles.fieldHint}>
              Choose one to see the organizations that contribute to it
            </p>
            {SHOW_PREVIEW && (
              <Chip
                icon={Layers}
                selected={byPillar}
                className="mt-2"
                onClick={() =>
                  updateUrlParams({ pillars: byPillar ? null : "1" })
                }
              >
                Group by the five Ps
              </Chip>
            )}
          </div>
          <GoalCaption selected={goalNumber}>
            <GoalTiles
              label="Show the organizations of a Sustainable Development Goal"
              byPillar={byPillar}
              labelled
              selected={goalNumber}
              onSelect={selectGoal}
              goals={groupsByLens.goal.map((group) => ({
                number: group.goal!.number,
                label: `Sustainable Development Goal ${group.goal!.number}: ${goalShortNames[group.goal!.number]}`,
                title: `Goal ${group.goal!.number}: ${group.name}`,
              }))}
            />
          </GoalCaption>
        </div>
      </div>

      {goal && (
        <div className={styles.listTop}>
          <GroupHeader group={goal} onClear={() => selectGoal(null)} />
        </div>
      )}

      <SectionTitle as="h2" className={styles.listCount}>
        <span role="status">
          {shown.length} {shown.length === 1 ? "organization" : "organizations"}
          {terms.length
            ? ` ${shown.length === 1 ? "matches" : "match"} “${query.trim()}”`
            : ""}
        </span>
      </SectionTitle>

      {!shown.length ? (
        <div className={styles.empty}>
          <p>
            No organization matches
            {terms.length ? ` “${query.trim()}”` : ""}
            {goal || type ? " with these filters" : ""}.
          </p>
          <div className={styles.emptyActions}>
            {(goal || type) && (
              <button
                type="button"
                className={styles.textButton}
                onClick={() => updateUrlParams({ group: null, type: null })}
              >
                Search all organizations
              </button>
            )}
            {terms.length > 0 && <SearchEverywhereButton query={query} />}
          </div>
        </div>
      ) : goal || terms.length ? (
        list(goal ? shown : [...shown].sort(byTitle), "Organizations")
      ) : (
        sections.map((group) => (
          <section
            key={group.id}
            id={sectionId(group)}
            aria-labelledby={`${sectionId(group)}-title`}
            className={styles.typeSection}
            style={toneStyle(group.color)}
          >
            <SectionTitle
              as="h3"
              id={`${sectionId(group)}-title`}
              className={styles.typeTitle}
            >
              {group.name}
            </SectionTitle>
            <p className={styles.typeDefinition}>{group.description}</p>
            {list(group.members, group.name)}
          </section>
        ))
      )}

      <details className={styles.about}>
        <summary>
          About this page
          <ChevronDown aria-hidden className={styles.aboutChevron} />
        </summary>
        <ul>
          {showResults && (
            <>
              <li>
                The results come from each organization’s latest report (most
                cover {year}; the panel names the report), each with the report
                page it comes from. An AI model wrote each statement from the
                report text; it was {statementCheck}. Where it is safe, the page
                shows a short form: the statement without the organization’s
                name as subject and without the plain “in {year}”. A script
                checks that only these words went and that the numbers are
                unchanged; no person has read the short forms yet. The Sources
                overlay shows the full statement.
              </li>
              <li>
                “2024 highlights” are one sentence each from the organizations’
                2024 annual reports, shown as written, without a page reference,
                until we add their {year} results (
                <a href={highlightsSource.url} target="_blank" rel="noreferrer">
                  {highlightsSource.attribution}
                </a>
                ). The highlights of DPO and UNMAS show under the UN
                Secretariat.
              </li>
            </>
          )}
          <li>
            The list has the {entities.length} organizations of the{" "}
            <a
              href={mandatesSystemDirectoryUrl}
              target="_blank"
              rel="noreferrer"
            >
              Mandate Registry
            </a>
            . The UN Secretariat includes UN peacekeeping operations and UNODC.
            The links to plans and reports come from the Mandate Registry or
            were checked for this site; the newer or more specific link is
            shown.
          </li>
          <li>
            An organization is listed under a Sustainable Development Goal when
            its {year} data to the UN System Chief Executives Board (CEB) has an
            amount for that Goal: expenditure, or for {budgetByGoal.join(", ")}{" "}
            budget, which is how they report to CEB by Goal. Amounts under USD
            100,000 that are also under 0.5% of the organization&apos;s amounts
            for all 17 Goals are left out. The order is by these amounts,
            largest first: under a Goal, the amount for that Goal; in a type of
            organization, the total {year} expenditure. A search across all
            organizations lists A–Z; a search under a Goal keeps the Goal order.
            The page shows no amounts.{" "}
            {showResults &&
              "Under a Goal, a card shows a result tagged with that Goal when there is one; an AI model assigned most of these Goal tags. "}
            The colour of the dot in the side panel header is the Goal with the
            largest amount in the same data; it is grey when two or more Goals
            share the largest amount. The amounts are on{" "}
            <a href={openGoalsUrl(year)} target="_blank" rel="noreferrer">
              Open UN
            </a>
            .
            {SHOW_PREVIEW && (
              <>
                {" "}
                “Group by the five Ps” follows the People, Planet, Prosperity,
                Peace and Partnership of the{" "}
                <a
                  href="https://sdgs.un.org/2030agenda"
                  target="_blank"
                  rel="noreferrer"
                >
                  2030 Agenda (A/RES/70/1)
                </a>
                ; the resolution does not place Goals under them, so the
                grouping is a common reading.
              </>
            )}
          </li>
          <li>
            {withoutCebRow.secretariat.join(", ")} have no CEB row of their own:
            their spending is part of the UN Secretariat figure.{" "}
            {withoutCebRow.notReported.join(", ")} are not in the CEB data.
            These organizations are under no Goal, and last in their type of
            organization.
          </li>
          <li>
            Names, descriptions and most logos come from the{" "}
            <a href={systemChartUrl} target="_blank" rel="noreferrer">
              UN System Chart
            </a>
            , a few descriptions corrected by hand; other logos from the
            organizations’ websites or Wikimedia Commons, each with its source
            and terms recorded. Types of organization are the System Chart
            groups as Open UN lists them; UNAIDS is under the Economic and
            Social Council, as in the System Chart. Goal artwork from the{" "}
            <a href={snapshot.iconsSource} target="_blank" rel="noreferrer">
              United Nations
            </a>
            .
          </li>
        </ul>
      </details>

      <EntityPanel
        entity={org}
        focus={panelFocus}
        results={byCode}
        showResults={showResults}
        resultReports={resultReports}
        highlightsSource={highlightsSource}
        onOpenChange={(isOpen) => {
          if (!isOpen) {
            setPanelFocus(null);
            updateUrlParams({ org: null });
          }
        }}
      />
    </section>
  );
}

/** On phones the Goal tiles show only their number: one line under them
 * names the Goal under the pointer or the focus, else the chosen Goal
 * (review V-impl1 S2). It is aria-hidden: the tiles have their names
 * ("Goal 3, Good health"). The tiles mark themselves with data-goal;
 * pointer and focus events bubble up to this wrapper. CSS hides the
 * caption where the tiles show names. */
function GoalCaption({
  selected,
  children,
}: {
  selected: number | null;
  children: ReactNode;
}) {
  const [active, setActive] = useState<number | null>(null);
  const goalOf = (target: EventTarget) => {
    const tile =
      target instanceof Element ? target.closest("[data-goal]") : null;
    return tile ? Number(tile.getAttribute("data-goal")) : null;
  };
  const shown = active ?? selected;
  return (
    <div
      onPointerOver={(event) => setActive(goalOf(event.target))}
      onPointerLeave={() => setActive(null)}
      onFocus={(event) => setActive(goalOf(event.target))}
      onBlur={() => setActive(null)}
    >
      {children}
      <p aria-hidden className={styles.goalCaption}>
        {shown === null ? "" : `Goal ${shown} · ${goalShortNames[shown]}`}
      </p>
    </div>
  );
}

function GroupHeader({
  group,
  onClear,
}: {
  group: Group;
  onClear: () => void;
}) {
  return (
    <div className={styles.groupHeader} style={toneStyle(group.color)}>
      {group.goal?.icon && (
        <img
          src={withBasePath(group.goal.icon)}
          alt={`Sustainable Development Goal ${group.goal.number}`}
          width={88}
          height={88}
          className={styles.groupIcon}
        />
      )}
      <div className="min-w-0 flex-1">
        {group.kicker && <p className={styles.groupKicker}>{group.kicker}</p>}
        <SectionTitle as="h2" className={styles.groupTitle}>
          {group.name}
        </SectionTitle>
        {group.description && (
          <p className={styles.groupDescription}>{group.description}</p>
        )}
        <p className={styles.groupStats}>{countPhrase(group)}</p>
      </div>
      <button type="button" onClick={onClear} className={styles.groupClear}>
        <X aria-hidden />
        <span>All organizations</span>
      </button>
    </div>
  );
}
