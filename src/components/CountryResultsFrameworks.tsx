"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Globe2 } from "lucide-react";
import { Chip, textStyles } from "@/components/look";
import { CountryMap, MapLegend } from "@/components/country-teams/CountryMap";
import { CountryDossier } from "@/components/country-teams/CountryDossier";
import { CountryGateway } from "@/components/country-teams/CountryGateway";
import { CountryPanel } from "@/components/country-teams/CountryPanel";
import { CountrySearch } from "@/components/country-teams/CountrySearch";
import {
  countryRegion,
  money,
  regions,
  withUnNames,
  type Region,
} from "@/components/country-teams/data";
import styles from "@/components/country-teams/country-teams.module.css";
import annualExpenditure from "../../public/data/uninfo/annual-expenditure-2025.json";
import { usePublicJson } from "@/hooks/usePublicJson";
import type { UninfoAnnualExpenditure, UninfoManifest } from "@/lib/uninfo";
import type { CountryResultsManifest } from "@/lib/uninfo-results";

const annual = annualExpenditure as UninfoAnnualExpenditure;

const subscribeNothing = () => () => {};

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

/** The views of the page: "full" shows each plan with its money and
 * indicators; "entry" shows the overview, a preview of the plan (the
 * framework chart) and links out to where the teams report; "panel"
 * shows the same country information in the side panel, not below. */
export type CountryTeamsDetail = "full" | "entry" | "panel";

export function CountryResultsFrameworks({
  manifest: rawManifest,
  detail = "full",
}: {
  manifest: UninfoManifest;
  detail?: CountryTeamsDetail;
}) {
  const entry = detail !== "full";
  const inPanel = detail === "panel";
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
  // null: the reader closed the country (the side panel).
  const [chosen, setChosen] = useState<string | null>();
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

  // First country: only the one in the address (?country=KEN). With none,
  // no country shows until the reader picks one (owner, 7 Dec 2026).
  // Results load on the client only, so reading the address here never
  // runs on the server.
  // The side panel needs only the manifest, so it does not wait for the
  // indicator results (it reads the address once the page runs).
  const mounted = useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );
  const initial = useMemo(() => {
    if (!results && !(inPanel && mounted)) return undefined;
    const asked = new URLSearchParams(window.location.search)
      .get("country")
      ?.toUpperCase();
    return asked && countries[asked] ? asked : undefined;
  }, [results, countries, inPanel, mounted]);
  const selected = chosen === undefined ? initial : (chosen ?? undefined);
  // Side panel: where focus goes back on close (the list item or the
  // search field; a map click leaves no focused element, so the search).
  const opener = useRef<HTMLElement | null>(null);
  const mapRegion = useRef<HTMLDivElement>(null);

  // A deep link (?country=GHA) lands on the country section.
  const deepLinked = useRef(false);
  useEffect(() => {
    if (deepLinked.current || !initial || inPanel) return;
    deepLinked.current = true;
    document
      .getElementById("country-dossier")
      ?.scrollIntoView({ behavior: "auto", block: "start" });
  }, [initial, inPanel]);

  useEffect(() => {
    if (!scrollNext.current || !selected) return;
    scrollNext.current = false;
    scrollTo(document.getElementById("country-dossier"));
  }, [selected]);

  // Back/Forward and the site search (pushState + popstate on this page):
  // show the country the address names, or none.
  useEffect(() => {
    const onPopState = () => {
      const asked = new URLSearchParams(window.location.search)
        .get("country")
        ?.toUpperCase();
      const code = asked && countries[asked] ? asked : null;
      opener.current = null;
      scrollNext.current = code !== null && !inPanel;
      setChosen(code);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [countries, inPanel]);

  function select(code: string) {
    const active = document.activeElement;
    opener.current =
      active instanceof HTMLElement && active !== document.body ? active : null;
    setChosen(code);
    scrollNext.current = !inPanel;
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
        aria-label="A shared UN plan in each country, agreed with the government"
        className="scroll-mt-24"
      >
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,21rem)] lg:items-end">
          <div>
            <p className="max-w-2xl text-lg leading-relaxed font-light text-foreground/80">
              {entry ? (
                <>
                  In each country, the UN organizations work to one shared plan:
                  a few priorities, the change they want to see, and what each
                  organization delivers. This page shows where the plans are and
                  their expenditure. Each country team reports its own results:
                  find a country, then follow its links to UN INFO, the UNSDG
                  and the team’s website.
                </>
              ) : (
                <>
                  In each country, the UN organizations work to one shared plan:
                  a few priorities, the change they want to see, and what each
                  organization delivers. Find a country to open its plan and its
                  expenditure; for some, also its indicators.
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
                expenditure through these plans in {annual.year}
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

        <div
          ref={mapRegion}
          role="region"
          aria-label="Map of the country teams"
          tabIndex={-1}
          className="mt-4 rounded-[var(--radius-band)] bg-[var(--surface-warm)] p-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)] sm:p-6"
        >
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

        <p className="mt-4 text-xs text-muted-foreground">
          Source: UN INFO, {annual.year} expenditure retrieved{" "}
          {new Date(annual.retrieved_at).toLocaleDateString("en-GB", {
            month: "long",
            year: "numeric",
          })}
          . A shared plan has one total for all its countries.
        </p>
      </section>

      {!selected && !inPanel && (
        <p
          id="country-dossier"
          className="mt-14 rounded-[var(--radius-band)] bg-[var(--surface-warm)] px-5 py-8 text-lg leading-relaxed font-light sm:px-10 sm:py-10"
        >
          Select a country above — in the search or on the map — to see its plan
          here.
        </p>
      )}
      {selected && inPanel && (
        <CountryPanel
          key={selected}
          code={selected}
          manifest={manifest}
          onClose={() => {
            setChosen(null);
            const url = new URL(window.location.href);
            url.searchParams.delete("country");
            window.history.replaceState(window.history.state, "", url);
          }}
          onCloseAutoFocus={(event) => {
            // Back to the element that opened the panel (the search field,
            // without opening its list). A map click or a link leaves no
            // such element: then the map.
            event.preventDefault();
            const target = opener.current;
            if (target?.isConnected) {
              if (target.getAttribute("role") === "combobox")
                target.dataset.quietFocus = "";
              target.focus();
            } else mapRegion.current?.focus();
          }}
        />
      )}
      {selected && results && entry && !inPanel && (
        <CountryGateway
          key={selected}
          code={selected}
          manifest={manifest}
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
          onSelect={select}
          onChangeCountry={() => scrollTo(explorer.current)}
        />
      )}
    </div>
  );
}
