"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Globe2 } from "lucide-react";
import { Chip, DisplayTitle, Eyebrow, textStyles } from "@/components/look";
import { moneyScope } from "@/components/variants/shared/money";
import { UninfoScopeComparison } from "@/components/UninfoScopeComparison";
import { CountryMap, MapLegend } from "@/components/country-teams/CountryMap";
import { CountryDossier } from "@/components/country-teams/CountryDossier";
import { CountryGateway } from "@/components/country-teams/CountryGateway";
import { CountrySearch } from "@/components/country-teams/CountrySearch";
import {
  countryRegion,
  money,
  regions,
  spendingOf,
  withUnNames,
  type Region,
} from "@/components/country-teams/data";
import styles from "@/components/country-teams/country-teams.module.css";
import annualExpenditure from "../../public/data/uninfo/annual-expenditure-2025.json";
import { usePublicJson } from "@/hooks/usePublicJson";
import type { UninfoAnnualExpenditure, UninfoManifest } from "@/lib/uninfo";
import type { CountryResultsManifest } from "@/lib/uninfo-results";

const annual = annualExpenditure as UninfoAnnualExpenditure;

/** Phones get a 4:3 map that opens on Africa (most country teams). */
const phoneQuery = "(max-width: 639px)";
function usePhone() {
  return useSyncExternalStore(
    (change) => {
      const query = window.matchMedia(phoneQuery);
      query.addEventListener("change", change);
      return () => query.removeEventListener("change", change);
    },
    () => window.matchMedia(phoneQuery).matches,
    () => false,
  );
}

function scrollTo(element: HTMLElement | null) {
  element?.scrollIntoView({
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "auto"
      : "smooth",
    block: "start",
  });
}

/** Ranking of the largest country teams (by 2025 spending) in the region. */
function Ranking({
  manifest,
  region,
  withResults,
  onSelect,
}: {
  manifest: UninfoManifest;
  region: Region | null;
  withResults?: Set<string>;
  onSelect: (code: string) => void;
}) {
  const [all, setAll] = useState(false);
  const rows = useMemo(() => {
    const seen = new Set<string>();
    return Object.entries(manifest.countries)
      .filter(([code]) => !region || countryRegion(code) === region)
      .flatMap(([code, country]) => {
        const spend = spendingOf(code, annual);
        const key = spend.shared?.label ?? code;
        if (seen.has(key) || spend.amount == null) return [];
        seen.add(key);
        return [
          {
            code,
            name: spend.shared?.label ?? country.name,
            amount: spend.amount,
            results: !!withResults?.has(code),
          },
        ];
      })
      .sort((a, b) => b.amount - a.amount);
  }, [manifest, region, withResults]);
  const shown = all ? rows : rows.slice(0, 8);
  const maximum = rows[0]?.amount ?? 1;
  return (
    <div>
      <p className="text-sm font-semibold">
        Largest country teams{region ? ` in ${region}` : ""}, by {annual.year}{" "}
        spending
      </p>
      <ol className="mt-4 space-y-1">
        {shown.map((row, index) => (
          <li key={row.code}>
            <button
              type="button"
              onClick={() => onSelect(row.code)}
              className="group grid w-full grid-cols-[1.5rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 rounded-lg px-2 py-1.5 text-start text-sm transition-colors hover:bg-[var(--surface-warm)] focus-visible:outline-2 focus-visible:outline-[var(--focus)] sm:grid-cols-[1.5rem_minmax(0,12rem)_1fr_4.5rem]"
            >
              <span className="text-xs text-muted-foreground tabular-nums">
                {index + 1}
              </span>
              <span className="flex min-w-0 items-center gap-1.5 font-medium group-hover:text-[var(--link)]">
                <span>{row.name}</span>
                {row.results && (
                  <span
                    title="Indicators on this page"
                    className="size-2.5 shrink-0 rounded-full border-2 border-[var(--data-ink)] bg-white"
                  >
                    <span className="sr-only">(indicators on this page)</span>
                  </span>
                )}
              </span>
              <span
                aria-hidden="true"
                className="col-start-2 col-end-4 row-start-2 h-2 rounded-full bg-[var(--data-track)] sm:col-start-3 sm:col-end-4 sm:row-start-1"
              >
                <span
                  className="block h-full rounded-full bg-[var(--data-navy)]"
                  style={{ width: `${(row.amount / maximum) * 100}%` }}
                />
              </span>
              <span className="col-start-3 row-start-1 text-end font-semibold tabular-nums sm:col-start-4">
                {money(row.amount)}
              </span>
            </button>
          </li>
        ))}
      </ol>
      {rows.length > 8 && (
        <button
          type="button"
          onClick={() => setAll(!all)}
          className="ms-2 mt-3 rounded-full text-sm font-semibold text-[var(--link)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]"
        >
          {all
            ? "Show the top 8"
            : `Show all ${rows.length} country teams with ${annual.year} spending`}
        </button>
      )}
    </div>
  );
}

/** The two views of the page: "full" shows each plan with its indicators;
 * "entry" shows the overview and links out to where the teams report. */
export type CountryTeamsDetail = "full" | "entry";

export function CountryResultsFrameworks({
  manifest: rawManifest,
  detail = "full",
}: {
  manifest: UninfoManifest;
  detail?: CountryTeamsDetail;
}) {
  const entry = detail === "entry";
  const manifest = useMemo(() => withUnNames(rawManifest), [rawManifest]);
  const { data: resultsManifest, failed: resultsFailed } =
    usePublicJson<CountryResultsManifest>("/data/uninfo/results/manifest.json");
  // Without the list of indicator results, the plans still work.
  const results = useMemo(
    () =>
      resultsManifest ??
      (resultsFailed ? { defaultPlanId: -1, frameworks: [] } : undefined),
    [resultsManifest, resultsFailed],
  );
  const [chosen, setChosen] = useState<string>();
  const phone = usePhone();
  // undefined = not chosen yet: Africa on phones, the world elsewhere.
  const [regionChoice, setRegion] = useState<Region | null>();
  const region =
    regionChoice === undefined ? (phone ? "Africa" : null) : regionChoice;
  const explorer = useRef<HTMLElement>(null);
  const scrollNext = useRef(false);

  const countries = manifest.countries;
  const entries = useMemo(
    () =>
      Object.entries(countries).sort(([, a], [, b]) =>
        a.name.localeCompare(b.name, "en"),
      ),
    [countries],
  );
  // Plans in force: one per country, shared plans counted once.
  const currentPlans = useMemo(
    () =>
      new Set(Object.values(countries).map((country) => country.latest_plan_id))
        .size,
    [countries],
  );
  const withResults = useMemo(() => {
    const plans = new Set(results?.frameworks.map((item) => item.planId));
    return new Set(
      Object.entries(countries)
        .filter(([, country]) => country.plan_ids.some((id) => plans.has(id)))
        .map(([code]) => code),
    );
  }, [results, countries]);

  // First country: the one in the address (?country=KEN), else the default
  // framework with indicator results. Results load on the client only, so
  // reading the address here never runs on the server.
  const initial = useMemo(() => {
    if (!results) return undefined;
    const asked = new URLSearchParams(window.location.search)
      .get("country")
      ?.toUpperCase();
    if (asked && countries[asked]) return { code: asked, featured: false };
    const fallback = Object.entries(countries).find(([, country]) =>
      country.plan_ids.includes(results.defaultPlanId),
    )?.[0];
    return { code: fallback ?? entries[0][0], featured: true };
  }, [results, countries, entries]);
  const selected = chosen ?? initial?.code;
  const featured = !chosen && !!initial?.featured;

  // A deep link (?country=GHA) lands on the country section.
  const deepLinked = useRef(false);
  useEffect(() => {
    if (deepLinked.current || !initial || initial.featured) return;
    deepLinked.current = true;
    document
      .getElementById("country-dossier")
      ?.scrollIntoView({ behavior: "auto", block: "start" });
  }, [initial]);

  useEffect(() => {
    if (!scrollNext.current || !selected) return;
    scrollNext.current = false;
    scrollTo(document.getElementById("country-dossier"));
  }, [selected]);

  function select(code: string) {
    setChosen(code);
    scrollNext.current = true;
    const url = new URL(window.location.href);
    url.searchParams.set("country", code);
    window.history.replaceState(window.history.state, "", url);
  }

  const regionCounts = regions.map((name) => ({
    name,
    count: entries.filter(([code]) => countryRegion(code) === name).length,
  }));

  const options = entries.map(([code, country]) => ({
    code,
    name: country.name,
    indicators: entry ? undefined : withResults.has(code),
  }));

  return (
    <div className="min-w-0">
      <section
        ref={explorer}
        aria-labelledby="country-frameworks"
        className="scroll-mt-24"
      >
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,21rem)] lg:items-end">
          <div>
            <Eyebrow>UN country teams</Eyebrow>
            <DisplayTitle
              id="country-frameworks"
              lead="One plan per country,"
              className="mt-3"
            >
              {" "}
              agreed with its government
            </DisplayTitle>
            <p className="mt-5 max-w-2xl text-lg leading-relaxed font-light text-foreground/80">
              {entry ? (
                <>
                  In each country, the UN organizations work to one shared plan:
                  a few priorities, the change they want to see, and what each
                  organization delivers. This page shows where the plans are and
                  what they spend. Each country team reports its own results:
                  find a country, then follow its links to UN INFO, the UNSDG
                  and the team’s website.
                </>
              ) : (
                <>
                  In each country, the UN organizations work to one shared plan:
                  a few priorities, the change they want to see, and what each
                  organization delivers. Find a country to open its plan and its
                  money; for some, also its indicators.
                </>
              )}
            </p>
          </div>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-5 lg:grid-cols-1">
            {/* The label (dt) comes first for screen readers and shows
                under the figure. */}
            <div className="flex flex-col-reverse">
              <dt className="mt-1 text-sm text-muted-foreground">
                countries and territories with a plan
              </dt>
              <dd className={textStyles.figure}>{entries.length}</dd>
            </div>
            {entry && (
              <div className="flex flex-col-reverse">
                <dt className="mt-1 text-sm text-muted-foreground">
                  latest plans; some cover several countries
                </dt>
                <dd className={textStyles.figure}>{currentPlans}</dd>
              </div>
            )}
            <div className="flex flex-col-reverse">
              <dt className="mt-1 text-sm text-muted-foreground">
                spent through these plans in {annual.year}, of{" "}
                {money(annual.cebExpenditure)} UN system spending
                <span className="sr-only"> ({moneyScope.ceb})</span>
                <sup aria-hidden="true" title={moneyScope.ceb}>
                  *
                </sup>
              </dt>
              <dd className={textStyles.figure}>
                {money(annual.uninfoExpenditure)}
              </dd>
            </div>
          </dl>
        </div>

        <div className="mt-10 flex flex-col gap-3 sm:flex-row-reverse sm:items-center sm:justify-between">
          <CountrySearch
            options={options}
            onSelect={select}
            className="w-full sm:w-80"
          />
          <div
            role="group"
            aria-label="Zoom the map to a region"
            className={styles.scroller}
            data-fade=""
          >
            <Chip
              selected={!region}
              icon={Globe2}
              className="shrink-0"
              onClick={() => setRegion(null)}
            >
              World
            </Chip>
            {regionCounts.map((item) => (
              <Chip
                key={item.name}
                selected={region === item.name}
                count={item.count}
                className="shrink-0"
                onClick={() =>
                  setRegion(region === item.name ? null : item.name)
                }
              >
                {item.name}
              </Chip>
            ))}
          </div>
        </div>

        <div className="mt-4 rounded-[var(--radius-band)] bg-[var(--surface-warm)] p-3 sm:p-6">
          <CountryMap
            manifest={manifest}
            annual={annual}
            withResults={entry ? undefined : withResults}
            selected={selected}
            region={region}
            aspect={phone ? 4 / 3 : 2.06}
            onSelect={select}
          />
          <div className="mt-4 px-2 sm:px-0">
            <MapLegend year={annual.year} indicators={!entry} />
          </div>
        </div>

        <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
          <div className="rounded-[var(--radius-card)] bg-white p-5 shadow-[var(--shadow-card)] sm:p-6">
            <Ranking
              key={region ?? "world"}
              manifest={manifest}
              region={region}
              withResults={entry ? undefined : withResults}
              onSelect={select}
            />
          </div>
          <div className="rounded-[var(--radius-card)] bg-white p-5 shadow-[var(--shadow-card)] sm:p-6">
            <UninfoScopeComparison data={annual} />
          </div>
        </div>
        <p className="mt-4 text-xs text-muted-foreground">
          Source: UN INFO, {annual.year} expenditure retrieved{" "}
          {new Date(annual.retrieved_at).toLocaleDateString("en-GB", {
            month: "long",
            year: "numeric",
          })}
          . A shared plan has one total for all its countries. * UN system
          spending: {moneyScope.ceb}.
        </p>
      </section>

      {selected && results && entry && (
        <CountryGateway
          key={selected}
          code={selected}
          manifest={manifest}
          annual={annual}
          featured={featured}
          onChangeCountry={() => scrollTo(explorer.current)}
        />
      )}
      {selected && results && !entry && (
        <CountryDossier
          key={selected}
          code={selected}
          manifest={manifest}
          annual={annual}
          results={results.frameworks}
          withResults={withResults}
          featured={featured}
          onSelect={select}
          onChangeCountry={() => scrollTo(explorer.current)}
        />
      )}
    </div>
  );
}
