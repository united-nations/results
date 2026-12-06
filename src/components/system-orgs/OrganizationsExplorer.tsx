"use client";

/* eslint-disable @next/next/no-img-element -- Official goal artwork. */
import { useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  Landmark,
  Layers,
  Search,
  Target,
  Wallet,
  X,
} from "lucide-react";
import {
  ActionPill,
  Chip,
  DisplayTitle,
  Eyebrow,
  PillToggle,
  SectionTitle,
  SortMenu,
} from "@/components/look";
import { moneyScope } from "@/components/variants/shared/money";
import {
  updateUrlParams,
  useUrlSearch,
} from "@/components/variants/shared/sentence";
import { withBasePath } from "@/lib/paths";
import { normalizeSearchText, searchTerms } from "@/lib/search-text";
import type { HighlightsSource, OrgResults } from "@/lib/system-results";
import {
  countPhrase,
  entities,
  entitySearchText,
  functionSnapshot,
  groupsByLens,
  money,
  nonGoalDescription,
  nonGoalName,
  fivePsNote,
  openUnPage,
  secretariatScopeNote,
  percent,
  snapshot,
  toneStyle,
  total,
  year,
  type Entity,
  type Group,
  type Lens,
} from "./model";
import { SrcAggregate } from "@/components/sources/Sourced";
import { partsId } from "@/lib/sources/parts";
import { Mosaic } from "./Mosaic";
import { groupAggregate, systemTotalAggregate } from "./sources";
import { EntityCard } from "./EntityCard";
import { EntityPanel } from "./EntityPanel";
import styles from "./orgs.module.css";

const lensRule: Record<Lens, string> = {
  goal: "Tile size: 2025 spending toward each Goal. Choose a Goal to see every organization that spends on it, largest amount first.",
  function:
    "Tile size: 2025 spending by CEB function. Choose a function to see every organization that spends on it, largest amount first.",
  system:
    "Tile size: 2025 spending of each type of organization, as the UN System Chart groups them.",
};

const lensParam: Record<Lens, string | null> = {
  goal: null,
  function: "function",
  system: "system",
};

const FIRST = 12;

/** The page state that can be shared lives in the URL:
 * ?by=function|system, ?pillars=1, ?group=sdg-3, ?org=UNDP. */
function useUrlState() {
  const params = new URLSearchParams(useUrlSearch());
  const by = params.get("by");
  const lens: Lens = by === "function" || by === "system" ? by : "goal";
  const groups = groupsByLens[lens];
  const group = groups.find((item) => item.id === params.get("group")) ?? null;
  const org =
    entities.find((entity) => entity.code === params.get("org")) ?? null;
  return {
    lens,
    groups,
    group,
    org,
    byPillar: lens === "goal" && params.get("pillars") === "1",
  };
}

/** `secretariatTotal`: all Secretariat spending on the Secretariat pages
 * (programme budget, formatted), for the note that explains why the UN
 * Secretariat card shows a different amount. */
export function OrganizationsExplorer({
  secretariatTotal,
  results,
  highlightsSource,
}: {
  secretariatTotal: string;
  /** Results and annual report link of each organization. */
  results: OrgResults[];
  highlightsSource: HighlightsSource;
}) {
  const { lens, groups, group, org, byPillar } = useUrlState();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<"amount" | "name">("amount");
  const [showAll, setShowAll] = useState(false);
  const listTop = useRef<HTMLDivElement>(null);

  const byCode = useMemo(
    () => new Map(results.map((item) => [item.code, item])),
    [results],
  );
  /* Search text: names, goals, function, type and the 2024 highlights. */
  const searchIndex = useMemo(
    () =>
      new Map(
        entities.map((entity) => [
          entity.code,
          [
            entitySearchText(entity),
            ...(byCode.get(entity.code)?.results2025 ?? []).map((result) =>
              normalizeSearchText(result.statement),
            ),
            ...(byCode.get(entity.code)?.highlights2024 ?? []).map(
              (record) =>
                `${record.searchText} ${(record.department ?? "").toLowerCase()}`,
            ),
          ].join(" "),
        ]),
      ),
    [byCode],
  );
  const terms = searchTerms(query);
  const matches = (entity: Entity) => {
    const text = searchIndex.get(entity.code) ?? "";
    return terms.every((term) => text.includes(term));
  };
  const matchingGroups = terms.length
    ? new Set(
        groups
          .filter((item) => item.members.some(matches))
          .map((item) => item.id),
      )
    : null;

  const pool = group ? group.members : entities;
  const filtered = pool.filter(matches);
  const shown =
    sort === "name"
      ? [...filtered].sort((a, b) => a.code.localeCompare(b.code))
      : filtered;
  const visible =
    showAll || terms.length || group ? shown : shown.slice(0, FIRST);

  const select = (id: string | null) => {
    updateUrlParams({ group: id });
    setShowAll(false);
    if (id && listTop.current) {
      const top = listTop.current.getBoundingClientRect().top;
      if (top > window.innerHeight - 160)
        listTop.current.scrollIntoView({
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)")
            .matches
            ? "auto"
            : "smooth",
          block: "start",
        });
    }
  };

  return (
    <section aria-labelledby="orgs-title" className={styles.root}>
      <header className={styles.intro}>
        <Eyebrow>UN system organizations · {year}</Eyebrow>
        <DisplayTitle
          id="orgs-title"
          lead={
            <SrcAggregate
              partsId={partsId("system-entities", "total")}
              build={systemTotalAggregate}
            >
              ${(total / 1e9).toFixed(1)} billion
            </SrcAggregate>
          }
          className={styles.headline}
        >
          {" "}
          spent across the UN system in {year}
        </DisplayTitle>
      </header>

      <div className={styles.controls}>
        <PillToggle<Lens>
          label="Group spending by"
          value={lens}
          onChange={(value) => {
            updateUrlParams({
              by: lensParam[value],
              group: null,
              pillars: null,
            });
            setShowAll(false);
          }}
          options={[
            { value: "goal", label: "By Goal", icon: Target },
            { value: "function", label: "By function", icon: Wallet },
            {
              value: "system",
              label: "By type of organization",
              icon: Landmark,
            },
          ]}
          className={styles.lensToggle}
        />
        {lens === "goal" && (
          <Chip
            icon={Layers}
            selected={byPillar}
            onClick={() => updateUrlParams({ pillars: byPillar ? null : "1" })}
          >
            Group by the five Ps of the 2030 Agenda
          </Chip>
        )}
      </div>
      {lens === "goal" && byPillar && (
        <p className={styles.note}>{fivePsNote}</p>
      )}

      <Mosaic
        groups={groups}
        byPillar={byPillar}
        selected={group?.id ?? null}
        onSelect={select}
        matches={matchingGroups}
        label={
          lens === "goal"
            ? "Spending by goal: choose a Goal"
            : lens === "function"
              ? "Spending by function: choose a function"
              : "Spending by type of organization: choose a type"
        }
      />
      <p className={styles.rule}>
        {lensRule[lens]} Source:{" "}
        {lens === "function" ? (
          <a href={functionSnapshot.cebSource} target="_blank" rel="noreferrer">
            CEB
          </a>
        ) : (
          <>
            <a href={openUnPage} target="_blank" rel="noreferrer">
              Open UN
            </a>{" "}
            (
            <a href={snapshot.source} target="_blank" rel="noreferrer">
              data
            </a>
            )
          </>
        )}
        .
      </p>

      <div ref={listTop} className={styles.listTop}>
        {group ? (
          <GroupHeader group={group} onClear={() => select(null)} />
        ) : (
          <SectionTitle as="h3" light={` by ${year} expenditure`}>
            {terms.length ? "Matching organizations" : "All organizations"}
          </SectionTitle>
        )}
      </div>

      <div className={styles.toolbar}>
        <label className={styles.search}>
          <Search aria-hidden className={styles.searchIcon} />
          <span className="sr-only">Search organizations</span>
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
              className={styles.searchClear}
            >
              <X aria-hidden />
            </button>
          )}
        </label>
        <p role="status" className={styles.count}>
          <strong>{shown.length}</strong>{" "}
          {shown.length === 1 ? "organization" : "organizations"}
        </p>
        <SortMenu<"amount" | "name">
          label="Sort organizations"
          value={sort}
          onChange={setSort}
          options={[
            { value: "amount", label: "largest first" },
            { value: "name", label: "A–Z" },
          ]}
          className={styles.sortToggle}
        />
      </div>

      {shown.length ? (
        <ul
          aria-label="Organizations"
          className={styles.grid}
          data-collapsed={visible.length < shown.length || undefined}
        >
          {visible.map((entity) => (
            <li key={entity.code}>
              <EntityCard
                entity={entity}
                group={group}
                results={byCode.get(entity.code)}
                onOpen={(item) => updateUrlParams({ org: item.code })}
              />
            </li>
          ))}
        </ul>
      ) : (
        <div className={styles.empty}>
          <p>
            No organization {group ? `in ${group.short.toLowerCase()} ` : ""}
            matches “{query}”.
          </p>
          {group && (
            <button
              type="button"
              className={styles.textButton}
              onClick={() => select(null)}
            >
              Search all organizations
            </button>
          )}
        </div>
      )}
      {visible.length < shown.length && (
        <div className="mt-8 flex justify-center">
          <ActionPill variant="primary" onClick={() => setShowAll(true)}>
            Show all {shown.length} organizations
          </ActionPill>
        </div>
      )}

      <details className={styles.about}>
        <summary>
          About these numbers
          <ChevronDown aria-hidden className={styles.aboutChevron} />
        </summary>
        <ul>
          <li>
            Expenditure is the {year} total{" "}
            {moneyScope.ceb.replace(/^As/, "as")}, published by{" "}
            <a href={openUnPage} target="_blank" rel="noreferrer">
              Open UN
            </a>{" "}
            (
            <a href={snapshot.source} target="_blank" rel="noreferrer">
              data
            </a>
            ); it mixes accrual and budgetary figures.
          </li>
          <li>
            Percentages on the tiles and in the panels are shares of all UN
            system expenditure ({money(total)}). Percentages on a card are
            shares of that organization’s own spending.
          </li>
          <li>
            “{nonGoalName}”: {nonGoalDescription} Unassigned reconciliation
            differences net to {money(snapshot.unspecifiedSpending)} (
            {percent(Math.abs(snapshot.unspecifiedSpending) / total)}), so
            shares may not add to exactly 100%.
          </li>
          <li>
            Choosing a Goal lists every organization with any spending on it,
            largest amount first. The colour of a card stays the Goal with the
            organization’s largest reported allocation (equal amounts: the lower
            Goal number). This describes spending, not a mandate. Functions
            follow{" "}
            <a
              href={functionSnapshot.cebSource}
              target="_blank"
              rel="noreferrer"
            >
              CEB Standard II
            </a>
            .
          </li>
          <li>{secretariatScopeNote(secretariatTotal)}</li>
          <li>
            “Results in 2025” come from each organization’s report for 2025: a
            plain statement with the page and the verbatim quote it comes from,
            checked by a second reader. They show first where they exist. “With
            partners” marks results achieved with governments or other
            organizations; “Collective” a figure for a whole group.
          </li>
          <li>
            “2024 highlights” are one sentence each from the organizations’ 2024
            annual reports, shown as written, without a page reference (
            <a href={highlightsSource.url} target="_blank" rel="noreferrer">
              {highlightsSource.attribution}
            </a>
            ). Highlights of Secretariat departments (OCHA, DPPA, OHCHR, UNODC
            and others) show under UN Secretariat; DPO and UNMAS under
            Peacekeeping.
          </li>
          <li>
            “Annual report” links only reports whose link was checked by hand.
          </li>
          <li>
            Groups, descriptions and logos come from the{" "}
            <a
              href="https://systemchart.un.org"
              target="_blank"
              rel="noreferrer"
            >
              UN System Chart
            </a>
            ; Goal artwork from the{" "}
            <a href={snapshot.iconsSource} target="_blank" rel="noreferrer">
              United Nations
            </a>
            .
          </li>
          <li>
            The five Ps (People, Planet, Prosperity, Peace, Partnership) are
            named in the preamble of the{" "}
            <a
              href="https://sdgs.un.org/2030agenda"
              target="_blank"
              rel="noreferrer"
            >
              2030 Agenda (A/RES/70/1)
            </a>
            . The resolution does not place Goals under them; the grouping here
            is a common reading.
          </li>
        </ul>
      </details>

      <EntityPanel
        entity={org}
        results={byCode}
        highlightsSource={highlightsSource}
        secretariatTotal={secretariatTotal}
        onOpenChange={(open) => {
          if (!open) updateUrlParams({ org: null });
        }}
      />
    </section>
  );
}

function GroupHeader({
  group,
  onClear,
}: {
  group: Group;
  onClear: () => void;
}) {
  const Icon = group.icon;
  return (
    <div className={styles.groupHeader} style={toneStyle(group.color)}>
      {group.goal?.icon ? (
        <img
          src={withBasePath(group.goal.icon)}
          alt={`Sustainable Development Goal ${group.goal.number}`}
          width={88}
          height={88}
          className={styles.groupIcon}
        />
      ) : (
        <span aria-hidden className={styles.groupIconBox}>
          {Icon ? <Icon strokeWidth={1.5} /> : null}
        </span>
      )}
      <div className="min-w-0 flex-1">
        {group.kicker && <p className={styles.groupKicker}>{group.kicker}</p>}
        <SectionTitle as="h3" className={styles.groupTitle}>
          {group.name}
        </SectionTitle>
        {group.description && (
          <p className={styles.groupDescription}>{group.description}</p>
        )}
        <p className={styles.groupStats}>
          <SrcAggregate
            as="strong"
            partsId={partsId("system-groups", group.id)}
            build={() => groupAggregate(group)}
          >
            {money(group.spending)}
          </SrcAggregate>
          <span>{percent(group.share)} of the UN system</span>
          <span>{countPhrase(group)}</span>
        </p>
      </div>
      <button type="button" onClick={onClear} className={styles.groupClear}>
        <X aria-hidden />
        <span>All organizations</span>
      </button>
    </div>
  );
}
