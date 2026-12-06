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
      system.organizations.toLocaleString("en"),
      "UN System organizations: funds, programmes, specialized agencies and the Secretariat",
    ],
    [
      teams.countries.toLocaleString("en"),
      "countries and territories with a UN country-team plan",
    ],
  ];
  return (
    <section
      aria-labelledby="home-system-band"
      className={`${styles.band} mt-14 px-4 py-6 sm:mt-20 sm:px-8 sm:py-8`}
    >
      <Eyebrow>And across the UN System</Eyebrow>
      <h2
        id="home-system-band"
        className="mt-2 text-[1.375rem] leading-tight font-light tracking-tight sm:text-[1.625rem]"
      >
        <strong className="font-bold">The UN System</strong> and the 17 Goals
      </h2>
      <div className="mt-6 grid gap-6 lg:grid-cols-12 lg:items-start lg:gap-x-12">
        <dl className="grid gap-4 border-t pt-5 sm:grid-cols-2 lg:col-span-7">
          {figures.map(([value, label]) => (
            <div key={label} className={styles.figureItem}>
              <dt>{label}</dt>
              <dd className={styles.figure}>{value}</dd>
            </div>
          ))}
        </dl>
        <ul className="grid gap-2 lg:col-span-5">
          <HomeEntry
            primary
            href="/system/"
            title="Organizations by Goal"
            text="Which organizations work on each Goal, and how much they spend"
          />
          <HomeEntry
            href="/system/results/"
            title="Results and annual reports"
            text="Highlights from 2024 annual reports, and links to the organizations’ annual reports"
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
                href={`/system/?group=sdg-${goal.number}`}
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
                <span className={styles.goalNumber}>{goal.number}</span>
                <span className={styles.goalName}>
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
