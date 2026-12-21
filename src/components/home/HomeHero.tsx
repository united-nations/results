import { ResultFlow } from "./ResultFlow";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Info } from "lucide-react";
import { withBasePath } from "@/lib/paths";
import { priorityAreaPhotoReport } from "@/lib/priority-area-context";
import { homeResultsFigure } from "@/lib/result-counts";
import type { HomeData } from "./home-data";
import { HomeEntry } from "./HomeEntry";
import { HomeHeroGrid } from "./HomeHeroVersions";
import "@/components/look/tokens.css";
import styles from "./home.module.css";
import { srcAttrs } from "@/lib/sources/attrs";
import { HOME_COPY, HOME_DATA } from "./sources";

const priorityAreas = "/secretariat/results/";

const intro =
  "The results that the UN Secretariat and UN organizations plan and report, by area of work, group of people and place.";

/** Opening: what the site is, the ways in (results, deliverables, the
 * Secretary-General's Annual Report), and the areas of work of the UN
 * Secretariat as a photo mosaic (Annual Report photos; each credit behind
 * an info mark, owner 18 Dec 2026). Each tile
 * opens the default results view on that area. */
export function HomeHero({ data }: { data: HomeData }) {
  const { secretariat } = data;
  // One results figure (owner, 15 Dec 2026): the results achieved in
  // 2025, the shared count of src/lib/result-counts.ts (the "Achieved in
  // 2025" filter gives the same).
  const resultsFigure = homeResultsFigure({
    achieved: secretariat.achieved,
    reportedYear: data.reportedYear,
  });
  // One story: what the budget promises (results), what it produces
  // (deliverables), and who reports them (offices).
  const figures = [
    [
      "data/ppb-2027.json (results achieved in 2025: src/lib/result-counts.ts)",
      resultsFigure.value,
      resultsFigure.label,
    ],
    [
      "public/data/secretariat-deliverables-2027.json → records.length",
      secretariat.deliverables.toLocaleString("en"),
      "deliverables: reports, meetings, training and more",
    ],
    [
      "data/ppb-2027.json + deliverables: distinct entity ids (home-data.ts)",
      secretariat.offices.toLocaleString("en"),
      "offices, departments and missions that report results or deliverables",
    ],
  ];
  const heading = (
    <h1
      id="home-title"
      className="max-w-5xl text-3xl font-bold tracking-tight text-balance md:text-4xl"
    >
      See what the UN achieves.
    </h1>
  );
  return (
    <section aria-labelledby="home-title">
      <HomeHeroGrid
        opening={
          <div className={styles.opening}>
            <div
              className={styles.introduction}
              {...srcAttrs("repo", HOME_COPY)}
            >
              {heading}
              <p>
                Explore what UN Secretariat entities achieved in{" "}
                {data.reportedYear}, and what they produced to get there.
              </p>
              <ul className={styles.actions}>
                <HomeEntry
                  primary
                  href={priorityAreas}
                  title="Explore all results"
                  text="The changes that entities help bring about"
                />
                <HomeEntry
                  href="/secretariat/deliverables/"
                  title="Explore deliverables"
                  text="What entities produce: meetings, reports, training and advice"
                />
              </ul>
              {/* The Annual Report: an entry of its own, outlined and with
                  the external-link arrow, so it reads as a way out of the
                  site (owner, 18 Dec 2026). */}
              <a
                href={priorityAreaPhotoReport.url}
                target="_blank"
                rel="noreferrer"
                className={styles.report}
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-[0.9375rem] leading-snug font-semibold">
                    Read more about the work of the UN
                  </span>
                  <span className="block text-sm leading-snug text-muted-foreground">
                    In the Secretary-General’s Annual Report{" "}
                    {priorityAreaPhotoReport.year}
                  </span>
                </span>
                <ArrowUpRight aria-hidden />
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </div>
            <ResultFlow
              areas={data.areas.map(({ slug, color, name, count }) => ({
                name,
                count,
                slug,
                color,
              }))}
            />
          </div>
        }
        previous={
          <div className={styles.heroSide}>
            {heading}
            <p className={styles.sisterLead}>{intro}</p>
            <dl
              className={`${styles.heroFigures} grid gap-4 border-t pt-5 sm:grid-cols-3`}
            >
              {figures.map(([from, value, label]) => (
                <div key={label} className={styles.figureItem}>
                  <dt
                    {...srcAttrs(
                      "repo",
                      HOME_COPY,
                      "Sentence from the repo; numbers in it come from home-data.ts.",
                    )}
                  >
                    {label}
                  </dt>
                  <dd className={styles.figure} {...srcAttrs("data", from)}>
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
            <ul
              className={`${styles.heroCtas} grid gap-2`}
              {...srcAttrs("repo", HOME_COPY)}
            >
              <HomeEntry
                primary
                href={priorityAreas}
                title="Explore the results"
                text="By area of work, group of people and place"
              />
              <HomeEntry
                href="/secretariat/deliverables/"
                title="Explore the deliverables"
                text="What each entity produces, year by year"
              />
            </ul>
          </div>
        }
      >
        <div className={styles.heroMosaic}>
          <h2 className={styles.priorityHeading}>
            Explore results of the UN Secretariat by area of work
          </h2>
          <p className={styles.priorityNote}>
            Each dot above is one result, in the colour of its area of work.
            <br />
            Open an area of work below to explore its results, who they help and
            the programmes behind them.
          </p>
          <ul
            className={styles.mosaic}
            aria-label="The nine areas of work of the UN Secretariat"
          >
            {data.areas.map((area) => (
              <li
                key={area.priority}
                data-priority={area.slug}
                className={styles.tile}
                style={{ "--area": area.color } as React.CSSProperties}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- static export, unoptimized images */}
                <img
                  src={withBasePath(area.photo.src)}
                  alt=""
                  className={styles.tileImage}
                  style={{ objectPosition: area.photo.focus }}
                  loading="eager"
                  decoding="async"
                />
                <span className={styles.tileShade} aria-hidden />
                <Link
                  href={`${priorityAreas}?about=${area.slug}`}
                  className={styles.tileLink}
                  aria-label={`${area.name}: ${area.results} results`}
                >
                  <span
                    data-priority-title
                    className={styles.tileName}
                    {...srcAttrs(
                      "data",
                      "data/priority-area-photos.json → photos[].webTitle",
                    )}
                  >
                    {area.name}
                  </span>
                  <span
                    className={styles.tileCount}
                    {...srcAttrs(
                      "data",
                      `${HOME_DATA} areas[].results (data/ppb-2027.json)`,
                    )}
                  >
                    <span>
                      <b>{area.results}</b> results
                    </span>
                    <canvas
                      data-result-grid={area.slug}
                      className={styles.resultGrid}
                      aria-hidden="true"
                    />
                  </span>
                  <ArrowRight aria-hidden className={styles.tileArrow} />
                </Link>
                {/* The photo credit behind an info mark, as on the
                    Results page; the text shows on hover. */}
                <p
                  className={styles.tileCredit}
                  {...srcAttrs(
                    "data",
                    "data/priority-area-photos.json → photos[].credit",
                  )}
                >
                  <Info aria-hidden />
                  <span>{area.photo.credit}</span>
                </p>
              </li>
            ))}
          </ul>
        </div>
      </HomeHeroGrid>
    </section>
  );
}
