import Link from "next/link";
import { Eyebrow } from "@/components/look";
import {
  goalColors,
  goalShortNames,
  inkOn,
} from "@/components/system-orgs/model";
import type { HomeData } from "./home-data";
import { HomeEntry } from "./HomeEntry";
import styles from "./home.module.css";
import { srcAttrs } from "@/lib/sources/attrs";
import { HOME_COPY } from "./sources";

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
      "UN System organizations: funds, programmes, specialized agencies and the Secretariat",
    ],
    [
      "public/data/uninfo/plans/manifest.json (latest plan per country)",
      teams.countries.toLocaleString("en"),
      "countries and territories with a UN country-team plan",
    ],
  ];
  return (
    <section
      aria-labelledby="home-system-band"
      className={`${styles.band} mt-14 px-4 py-6 sm:mt-20 sm:px-8 sm:py-8`}
    >
      <Eyebrow {...srcAttrs("repo", HOME_COPY)}>
        And across the UN System
      </Eyebrow>
      <h2
        id="home-system-band"
        className="mt-2 text-[1.375rem] leading-tight font-light tracking-tight sm:text-[1.625rem]"
        {...srcAttrs("repo", HOME_COPY)}
      >
        <strong className="font-bold">The UN System</strong> and the 17 Goals
      </h2>
      <div className="mt-6 grid gap-6 lg:grid-cols-12 lg:items-start lg:gap-x-12">
        <dl className="grid gap-4 border-t pt-5 sm:grid-cols-2 lg:col-span-7">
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
            title="Organizations and their results"
            text="What each organization reports it achieved, how much it spends and on which Goals"
          />
          <HomeEntry
            href="/system/country-teams"
            title="Country-team plans"
            text={`${teams.latestPlans} latest plans: what the UN sets out to do, country by country`}
          />
        </ul>
      </div>
      <ul
        className={`${styles.goals} mt-8`}
        aria-label="The 17 Sustainable Development Goals"
      >
        {system.goals.map((goal) => {
          const color = goalColors[goal.number];
          return (
            <li key={goal.number}>
              <Link
                href={`/system/organizations/?group=sdg-${goal.number}`}
                className={styles.goal}
                style={
                  {
                    "--goal": color,
                    "--goal-ink": inkOn(color),
                  } as React.CSSProperties
                }
                title={`${goal.organizations} organizations spent money on this Goal in ${system.year} (CEB data)`}
                aria-label={`Goal ${goal.number}, ${goalShortNames[goal.number]}: ${goal.organizations} organizations spent money on this Goal in ${system.year}`}
              >
                <span
                  className={styles.goalNumber}
                  {...srcAttrs(
                    "data",
                    "data/system-entities.json → goals[].number",
                  )}
                >
                  {goal.number}
                </span>
                <span
                  className={styles.goalName}
                  {...srcAttrs("repo", "system-orgs/model.ts goalShortNames")}
                >
                  {goalShortNames[goal.number]}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
