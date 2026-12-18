import { GoalTiles } from "@/components/goals/GoalTiles";
import { goalShortNames } from "@/components/system-orgs/model";
import type { HomeData } from "./home-data";
import { HomeEntry } from "./HomeEntry";
import styles from "./home.module.css";
import { srcAttrs } from "@/lib/sources/attrs";
import { HOME_COPY } from "./sources";
import { SHOW_ORG_RESULTS } from "@/lib/site-variant";

/** Under the hero: the UN System in one warm band. First the big numbers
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
  return (
    <section aria-labelledby="home-system-band" className={`mt-14 sm:mt-20`}>
      <h2
        id="home-system-band"
        className="text-2xl leading-[1.2] font-bold tracking-[-0.015em]"
        {...srcAttrs("repo", HOME_COPY)}
      >
        Explore results across the UN system by SDG
      </h2>
      <div className={`${styles.band} mt-5 px-4 py-6 sm:px-9 sm:pb-9`}>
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
              "The plan count in the second entry comes from the UN INFO manifest.",
            )}
          >
            <HomeEntry
              primary
              href="/system/organizations/"
              {...(SHOW_ORG_RESULTS
                ? {
                    title: "Organizations and their results",
                    text: `What each organization reports it achieved in ${system.year}, with its annual report`,
                  }
                : {
                    title: "Organizations and their reports",
                    text: "What each organization does, with its annual report and plans",
                  })}
            />
            <HomeEntry
              href="/system/country-teams"
              title="Country-team plans"
              text={`${teams.latestPlans} latest plans: what the UN sets out to do, country by country`}
            />
          </ul>
        </div>
        <GoalTiles
          className="mt-8"
          label="The 17 Sustainable Development Goals"
          hrefFor={(goal) => `/system/organizations/?group=sdg-${goal}`}
          goals={system.goals.map((goal) => ({
            number: goal.number,
            title: `${goal.organizations} organizations report expenditure or budget for this Goal in ${system.year} (CEB data)`,
            label: `Goal ${goal.number}, ${goalShortNames[goal.number]}: ${goal.organizations} organizations report expenditure or budget for this Goal in ${system.year}`,
          }))}
        />
      </div>
    </section>
  );
}
