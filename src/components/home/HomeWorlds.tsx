import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { formatBudget } from "@un-eosg/ui/format-budget";
import { Eyebrow } from "@/components/look/primitives";
import {
  cebSecretariatNote,
  formatMoney,
  moneyScope,
} from "@/components/variants/shared/money";
import type { HomeData } from "./home-data";
import { deliverablesText } from "./labels";
import styles from "./home.module.css";

/** Official colours of the 17 Sustainable Development Goals (as on the
 * Results by organization page). */
const goalColors: Record<number, string> = {
  1: "#e5243b",
  2: "#dda63a",
  3: "#4c9f38",
  4: "#c5192d",
  5: "#ff3a21",
  6: "#26bde2",
  7: "#fcc30b",
  8: "#a21942",
  9: "#fd6925",
  10: "#dd1367",
  11: "#fd9d24",
  12: "#bf8b2e",
  13: "#3f7e44",
  14: "#0a97d9",
  15: "#56c02b",
  16: "#00689d",
  17: "#19486a",
};
const notByGoalColor = "#c9c4bb";

/* Neutral data ink for Secretariat money (UN blue is kept for links,
 * selection and focus). Switch to the look tokens when they exist. */
const fundingColors = {
  regular: "#3b3936",
  otherAssessed: "#8a8580",
  voluntary: "#cfc8bc",
};

function Stat({
  value,
  label,
  accent,
}: {
  value: string;
  label: string;
  accent?: string;
}) {
  return (
    <div className="flex flex-col-reverse justify-end">
      <dt className="mt-1.5 text-sm leading-snug text-muted-foreground">
        {label}
      </dt>
      <dd
        className={`${styles.number} text-[2rem] leading-none font-light sm:text-[2.5rem]`}
        style={accent ? { color: accent } : undefined}
      >
        {value}
      </dd>
    </div>
  );
}

function Entry({
  href,
  title,
  text,
  primary = false,
}: {
  href: string;
  title: string;
  text: string;
  primary?: boolean;
}) {
  return (
    <li>
      <Link
        href={href}
        className={`group flex items-center gap-3 rounded-xl px-4 py-3 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-un-blue ${
          primary
            ? "bg-un-blue-text text-white hover:bg-[color-mix(in_oklab,var(--color-un-blue-text)_85%,black)]"
            : "bg-[#f7f5f1] hover:bg-[#efebe4]"
        }`}
      >
        <span className="min-w-0 flex-1">
          <span className="block text-[0.9375rem] leading-snug font-semibold">
            {title}
          </span>
          <span
            className={`block text-sm leading-snug ${primary ? "text-white/85" : "text-muted-foreground"}`}
          >
            {text}
          </span>
        </span>
        <ArrowRight
          aria-hidden
          className="size-4 flex-none transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none"
        />
      </Link>
    </li>
  );
}

/** The two parts of the UN that the site covers, each with real figures
 * and direct ways in. */
export function HomeWorlds({ data }: { data: HomeData }) {
  const { secretariat, system, reportedYear, edition } = data;
  const money = secretariat.money;
  const moneyTotal = money.regular + money.otherAssessed + money.voluntary;
  const funding = [
    { key: "regular", label: "Regular budget", value: money.regular },
    {
      key: "otherAssessed",
      label: "Other assessed",
      value: money.otherAssessed,
    },
    {
      key: "voluntary",
      label: "Voluntary contributions",
      value: money.voluntary,
    },
  ] as const;
  const goalTotal = system.goals.reduce((sum, goal) => sum + goal.spending, 0);
  const barTotal = goalTotal + system.notByGoal;
  const topGoals = [...system.goals]
    .sort((a, b) => b.spending - a.spending)
    .slice(0, 3);
  const teams = system.countryTeams;

  return (
    <section aria-labelledby="home-worlds" className="mt-20 sm:mt-28">
      <h2 id="home-worlds" className={styles.sectionTitle}>
        <strong>Two ways in:</strong> the Secretariat, and the whole UN System
      </h2>
      <p className={`${styles.lead} mt-4 max-w-3xl text-muted-foreground`}>
        The Secretariat serves the General Assembly and the Security Council and
        reports to them through one programme budget. The wider UN System brings
        together funds, programmes and specialized agencies, each with its own
        board and budget.
      </p>
      <div className="mt-10 grid gap-5 lg:grid-cols-2">
        {/* ---------------- UN Secretariat ---------------- */}
        <article
          aria-labelledby="home-secretariat"
          className={`${styles.card} flex flex-col p-6 sm:p-8`}
        >
          <Eyebrow>UN Secretariat</Eyebrow>
          <h3
            id="home-secretariat"
            className="mt-3 text-[1.75rem] leading-tight font-light tracking-tight sm:text-[2rem]"
          >
            <strong className="font-bold">
              {secretariat.achieved.toLocaleString("en")} results achieved
            </strong>{" "}
            in {reportedYear}, reported by {secretariat.offices} offices,
            departments and missions
          </h3>
          <dl className="mt-7 grid grid-cols-2 gap-5">
            <Stat
              value={secretariat.planned.toLocaleString("en")}
              label={`results planned for ${edition}`}
            />
            <Stat
              value={secretariat.results.toLocaleString("en")}
              label={`results in the ${edition} budget, achieved and planned`}
            />
          </dl>

          <figure className="mt-8 border-t pt-6">
            <figcaption className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <span
                className={`${styles.number} text-[2rem] leading-none font-light`}
              >
                {formatMoney(money.usd, money.chf)}
              </span>
              <span className="text-sm text-muted-foreground">
                {moneyScope.all}
              </span>
            </figcaption>
            <div
              className={`${styles.bar} mt-4`}
              role="img"
              aria-label={funding
                .map((part) => `${part.label} ${formatBudget(part.value)}`)
                .join(", ")}
            >
              {funding.map((part) => (
                <span
                  key={part.key}
                  style={{
                    flexGrow: part.value / moneyTotal,
                    background: fundingColors[part.key],
                  }}
                />
              ))}
            </div>
            <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
              {funding.map((part) => (
                <li key={part.key} className="leading-snug">
                  <span
                    aria-hidden
                    className={`${styles.swatch} me-2 align-[-0.05em]`}
                    style={{ background: fundingColors[part.key] }}
                  />
                  {part.label}
                  <span
                    className={`${styles.number} ms-1.5 font-semibold whitespace-nowrap`}
                  >
                    {part.key === "voluntary"
                      ? formatMoney(part.value, money.chf)
                      : formatBudget(part.value)}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
              Reported expenditure. Swiss francs (ITC) are shown as reported,
              not converted.
            </p>
          </figure>

          <ul className="mt-auto grid gap-2 pt-8">
            <Entry
              primary
              href="/secretariat/results/?view=n6-stories"
              title="Read the stories"
              text="Nine areas of work: what was achieved, for whom, by which programmes"
            />
            <Entry
              href="/secretariat/results/?view=n5-finder"
              title="Find results"
              text="Ask by topic, group of people, place or office"
            />
            <Entry
              href="/secretariat/deliverables"
              title="Deliverables"
              text={deliverablesText(secretariat.deliverables)}
            />
          </ul>
        </article>

        {/* ---------------- UN System ---------------- */}
        <article
          aria-labelledby="home-system"
          className={`${styles.card} flex flex-col p-6 sm:p-8`}
        >
          <Eyebrow>UN System</Eyebrow>
          <h3
            id="home-system"
            className="mt-3 text-[1.75rem] leading-tight font-light tracking-tight sm:text-[2rem]"
          >
            <strong className="font-bold">
              {system.organizations} organizations
            </strong>{" "}
            working towards the 17 Sustainable Development Goals
          </h3>
          <dl className="mt-7 grid grid-cols-2 gap-5">
            <Stat
              value={teams.plans.toLocaleString("en")}
              label="country-team plans in UN INFO"
            />
            <Stat
              value={teams.countries.toLocaleString("en")}
              label="countries and territories with a plan"
            />
          </dl>

          <figure className="mt-8 border-t pt-6">
            <figcaption className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <span
                className={`${styles.number} text-[2rem] leading-none font-light`}
              >
                {formatBudget(system.spending)}
              </span>
              <span className="text-sm text-muted-foreground">
                spent by the UN System in {system.year}, by Goal.{" "}
                {moneyScope.ceb}
              </span>
            </figcaption>
            <div
              className={`${styles.bar} mt-4`}
              role="img"
              aria-label={`${system.goals
                .map(
                  (goal) =>
                    `Goal ${goal.number} ${formatBudget(goal.spending)}`,
                )
                .join(
                  ", ",
                )}, not linked to a Goal ${formatBudget(system.notByGoal)}`}
            >
              {system.goals.map((goal) => (
                <span
                  key={goal.number}
                  title={`Goal ${goal.number} · ${goal.name}: ${formatBudget(goal.spending)}`}
                  style={{
                    flexGrow: goal.spending / barTotal,
                    background: goalColors[goal.number],
                  }}
                />
              ))}
              <span
                title={`Not linked to a Goal: ${formatBudget(system.notByGoal)}`}
                style={{
                  flexGrow: system.notByGoal / barTotal,
                  background: notByGoalColor,
                }}
              />
            </div>
            <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
              {topGoals.map((goal) => (
                <li key={goal.number} className="leading-snug">
                  <span
                    aria-hidden
                    className={`${styles.swatch} me-2 align-[-0.05em]`}
                    style={{ background: goalColors[goal.number] }}
                  />
                  {goal.number} {goal.name}
                  <span
                    className={`${styles.number} ms-1.5 font-semibold whitespace-nowrap`}
                  >
                    {formatBudget(goal.spending)}
                  </span>
                </li>
              ))}
              <li className="leading-snug">
                <span
                  aria-hidden
                  className={`${styles.swatch} me-2 align-[-0.05em]`}
                  style={{ background: notByGoalColor }}
                />
                Not linked to a Goal
                <span
                  className={`${styles.number} ms-1.5 font-semibold whitespace-nowrap`}
                >
                  {formatBudget(system.notByGoal)}
                </span>
              </li>
            </ul>
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
              All funding sources. The UN Secretariat is included;{" "}
              {cebSecretariatNote}
            </p>
            <p className="mt-3 text-sm leading-snug">
              Country teams reported{" "}
              <strong className="font-semibold">
                {formatBudget(teams.reported)}
              </strong>{" "}
              of this spending in UN INFO for {teams.reportedYear}, in{" "}
              {teams.reportingCountries} countries.
            </p>
          </figure>

          <ul className="mt-auto grid gap-2 pt-8">
            <Entry
              primary
              href="/system/organizations"
              title="Organizations by Goal"
              text="Who works on which Goal, with their strategic plans and results"
            />
            <Entry
              href="/system/country-teams"
              title="Country teams"
              text="What the UN plans and reports, country by country"
            />
          </ul>
        </article>
      </div>
    </section>
  );
}
