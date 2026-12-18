import { GoalTiles } from "@/components/goals/GoalTiles";
import { goalShortNames } from "@/components/system-orgs/model";
import type { HomeData } from "./home-data";
import { HomeEntry } from "./HomeEntry";
import styles from "./home.module.css";
import { srcAttrs } from "@/lib/sources/attrs";
import { HOME_COPY } from "./sources";
import { SHOW_ORG_RESULTS } from "@/lib/site-variant";

/** The second section of the homepage, after the UN Secretariat: the UN
 * System in one warm band, its title inside. First the big numbers
 * and the ways in, then the 17 Goals as square tiles in their official
 * colours (two rows on wide screens), each opening that Goal on the
 * organizations page. The organization count per Goal is only in the
 * tooltip and the accessible name. */
export function HomeSystemBand({ data }: { data: HomeData }) {
  const { system } = data;
  const teams = system.countryTeams;
  const figures = [
    [
      "data/system-entities.json → entities.length",
      system.organizations.toLocaleString("en"),
      "UN organizations, including the UN Secretariat, funds, programmes and specialized agencies",
    ],
    [
      "public/data/uninfo/plans/manifest.json (latest plan per country)",
      teams.countries.toLocaleString("en"),
      "countries and territories with a UN country team plan on UN INFO",
    ],
  ];
  const goalTiles = {
    className: "mt-8",
    label: "The 17 Sustainable Development Goals",
    goals: system.goals.map((goal) => ({
      number: goal.number,
      title: `${goal.organizations} organizations report expenditure or budget for this Goal in ${system.year} (CEB data)`,
      label: `Goal ${goal.number}, ${goalShortNames[goal.number]}: ${goal.organizations} organizations report expenditure or budget for this Goal in ${system.year}`,
    })),
  };
  return (
    <section
      aria-labelledby="home-system-band"
      className={`${styles.band} mt-12 px-4 py-6 sm:mt-16 sm:px-9 sm:py-9`}
    >
      <h2 id="home-system-band" {...srcAttrs("repo", HOME_COPY)}>
        Results across the UN System
      </h2>
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start lg:gap-x-12">
        <dl className="grid gap-4 pt-5 sm:grid-cols-2 lg:col-span-7">
          {figures.map(([from, value, label]) => (
            <div key={label} className={styles.figureItem}>
              <dt {...srcAttrs("repo", HOME_COPY)}>{label}</dt>
              <dd className={styles.figure} {...srcAttrs("data", from)}>
                {value}
              </dd>
            </div>
          ))}
        </dl>
        <ul
          className="grid gap-2 lg:col-span-5"
          {...srcAttrs(
            "repo",
            HOME_COPY,
            "The plan count in the first entry comes from the UN INFO manifest.",
          )}
        >
          {/* Country plans lead: the organizations are still coming
              (owner, 18 Dec 2026). */}
          <HomeEntry
            primary
            href="/system/country-teams"
            title="Country-team plans"
            text={`${teams.latestPlans} latest plans: what the UN sets out to do, country by country`}
          />
          <HomeEntry
            href="/system/organizations/"
            {...(SHOW_ORG_RESULTS
              ? {
                  title: "Organizations and their results",
                  text: `What each organization reports it achieved in ${system.year}, with its annual report`,
                }
              : {
                  // The page shows only "coming soon" outside the
                  // extended profile (owner, 18 Dec 2026).
                  title: "Organizations and their results",
                  text: "Coming soon",
                })}
          />
        </ul>
      </div>
      {/* Links to the organizations page only where it shows them
          (extended); elsewhere plain tiles (owner, 18 Dec 2026). */}
      {SHOW_ORG_RESULTS ? (
        <GoalTiles
          {...goalTiles}
          hrefFor={(goal) => `/system/organizations/?group=sdg-${goal}`}
        />
      ) : (
        <GoalTiles {...goalTiles} />
      )}
    </section>
  );
}
