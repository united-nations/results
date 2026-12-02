import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { formatBudget } from "@un-eosg/ui/format-budget";
import { Eyebrow, SectionTitle } from "@/components/look";
import {
  cebSecretariatNote,
  moneyScope,
  MoneyFigure,
  MoneySplitBar,
} from "@/components/variants/shared/money";
import {
  goalColors,
  goalShortNames,
  inkOn,
} from "@/components/system-orgs/model";
import type { HomeData } from "./home-data";
import { deliverablesText } from "./labels";
import styles from "./home.module.css";

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-col-reverse justify-end">
      <dt className="mt-1.5 text-sm leading-snug text-muted-foreground">
        {label}
      </dt>
      <dd className={`${styles.figure}`}>{value}</dd>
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
        className={styles.entry}
        data-primary={primary || undefined}
      >
        <span className="min-w-0 flex-1">
          <span className="block text-[0.9375rem] leading-snug font-semibold">
            {title}
          </span>
          <span
            className={`block text-sm leading-snug ${primary ? "text-white/80" : "text-muted-foreground"}`}
          >
            {text}
          </span>
        </span>
        <ArrowRight aria-hidden />
      </Link>
    </li>
  );
}

type Box = { x: number; y: number; w: number; h: number };
type GoalTile = { number: number; spending: number };

/** Proportional partition of a box (alternating binary split, largest
 * first), in percent of the box. */
function partition(tiles: GoalTile[], box: Box): (GoalTile & Box)[] {
  if (tiles.length === 1) return [{ ...tiles[0], ...box }];
  const total = tiles.reduce((sum, tile) => sum + tile.spending, 0);
  let split = 1;
  let first = tiles[0].spending;
  while (split < tiles.length - 1 && first < total / 2) {
    first += tiles[split].spending;
    split++;
  }
  const share = first / total;
  // Boxes are in percent of a wide frame (about 3.5:1), so compare widths
  // at that ratio.
  const wide = box.w * 3.5 >= box.h;
  const a: Box = wide
    ? { ...box, w: box.w * share }
    : { ...box, h: box.h * share };
  const b: Box = wide
    ? { ...box, x: box.x + a.w, w: box.w - a.w }
    : { ...box, y: box.y + a.h, h: box.h - a.h };
  return [
    ...partition(tiles.slice(0, split), a),
    ...partition(tiles.slice(split), b),
  ];
}

/** The two parts of the UN that the site covers, each with real figures
 * and direct ways in. */
export function HomeWorlds({ data }: { data: HomeData }) {
  const { secretariat, system, edition, areas } = data;
  const money = secretariat.money;
  const teams = system.countryTeams;
  const tiles = partition(
    [
      ...system.goals.map((goal) => ({
        number: goal.number,
        spending: goal.spending,
      })),
      { number: 0, spending: system.notByGoal },
    ].sort((a, b) => b.spending - a.spending),
    { x: 0, y: 0, w: 100, h: 100 },
  );
  const labelled = new Set(tiles.slice(0, 4).map((tile) => tile.number));

  return (
    <section aria-labelledby="home-worlds" className="mt-20 sm:mt-28">
      <SectionTitle
        id="home-worlds"
        light=" the Secretariat, and the whole UN System"
      >
        Two ways in:
      </SectionTitle>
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
            <strong className="font-bold">{areas.length} areas of work,</strong>{" "}
            from peace and security to human rights and development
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
            <figcaption>
              <MoneyFigure money={money} className={`${styles.figure} block`} />
              <span className="mt-1.5 block text-sm leading-snug text-muted-foreground">
                {moneyScope.all}
              </span>
            </figcaption>
            <MoneySplitBar money={money} className="mt-4 text-sm" />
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
              text="What was achieved in each area, for whom, by which programmes"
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
            <figcaption>
              <span className={`${styles.figure} block`}>
                {formatBudget(system.spending)}
              </span>
              <span className="mt-1.5 block text-sm leading-snug text-muted-foreground">
                Spent by the UN System in {system.year}, by Goal.{" "}
                {moneyScope.ceb}.
              </span>
            </figcaption>
            <div
              className={`${styles.treemap} mt-4`}
              role="img"
              aria-label={tiles
                .map(
                  (tile) =>
                    `${tile.number ? `Goal ${tile.number} ` : ""}${goalShortNames[tile.number]}: ${formatBudget(tile.spending)}`,
                )
                .join(", ")}
            >
              {tiles.map((tile) => {
                const color = goalColors[tile.number];
                const light = inkOn(color) !== "#ffffff";
                return (
                  <span
                    key={tile.number}
                    data-light={light || undefined}
                    title={`${tile.number ? `Goal ${tile.number} · ` : ""}${goalShortNames[tile.number]}: ${formatBudget(tile.spending)}`}
                    style={{
                      left: `${tile.x}%`,
                      top: `${tile.y}%`,
                      width: `${tile.w}%`,
                      height: `${tile.h}%`,
                      background: color,
                    }}
                  >
                    {labelled.has(tile.number) && (
                      <span className={styles.treemapLabel}>
                        {tile.number
                          ? `${tile.number} ${goalShortNames[tile.number]}`
                          : goalShortNames[0]}
                        <b>{formatBudget(tile.spending)}</b>
                      </span>
                    )}
                  </span>
                );
              })}
            </div>
            {/* Small screens: the labels of the largest tiles as a list. */}
            <ul className={`${styles.treemapLegend} mt-3 text-sm`} aria-hidden>
              {tiles
                .filter((tile) => labelled.has(tile.number))
                .map((tile) => (
                  <li key={tile.number}>
                    <span
                      className={`${styles.swatch} me-2`}
                      style={{ background: goalColors[tile.number] }}
                    />
                    {tile.number
                      ? `${tile.number} ${goalShortNames[tile.number]}`
                      : goalShortNames[0]}{" "}
                    <span className="font-semibold whitespace-nowrap">
                      {formatBudget(tile.spending)}
                    </span>
                  </li>
                ))}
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
              {teams.reportingCountries} of the {teams.countries} countries and
              territories with a plan.
            </p>
          </figure>

          <ul className="mt-auto grid gap-2 pt-8">
            <Entry
              primary
              href="/system/"
              title="Organizations by Goal"
              text="Money by goal, with links to plans"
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
