import Link from "next/link";
import { withBasePath } from "@/lib/paths";
import { priorityAreaPhotoReport } from "@/lib/priority-area-context";
import { homeResultsFigure } from "@/lib/result-counts";
import { DisplayTitle } from "@/components/look";
import type { HomeData } from "./home-data";
import { HomeEntry } from "./HomeEntry";
import "@/components/look/tokens.css";
import styles from "./home.module.css";
import { srcAttrs } from "@/lib/sources/attrs";
import { HOME_COPY, HOME_DATA } from "./sources";

const priorityAreas = "/secretariat/results/";

const intro =
  "What the UN Secretariat set out to do in its nine priority areas, and what it achieved, year by year.";

/** Opening: what the site is, and the nine priority areas of the UN
 * Secretariat as a photo mosaic (annual report photos, credits shown). Each
 * tile opens the default results view on that area. */
export function HomeHero({ data }: { data: HomeData }) {
  const { secretariat } = data;
  // All results and those achieved in 2025: the shared counts of
  // src/lib/result-counts.ts (the results filter gives the same).
  const resultsFigure = homeResultsFigure({
    results: secretariat.results,
    achieved: secretariat.achieved,
    edition: data.edition,
    reportedYear: data.reportedYear,
  });
  // One story: what the budget promises (results), what it produces
  // (deliverables), and who reports them (offices).
  const figures = [
    [
      "data/ppb-2027.json (all results; achieved in 2025: src/lib/result-counts.ts)",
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
  return (
    <section aria-labelledby="home-title">
      <DisplayTitle
        as="h1"
        id="home-title"
        size="hero"
        lead="What the UN does,"
        className={`${styles.homeTitle} max-w-5xl`}
        {...srcAttrs("repo", HOME_COPY)}
      >
        {" "}
        for whom, and what it achieves
      </DisplayTitle>
      {/* Two header versions (?home=, HomeVersion.tsx): the large title
          with the intro beside the figures, or the sister-site title with
          the intro under it. CSS shows one of the two intros. */}
      <p
        className={`${styles.sisterOnly} ${styles.sisterLead}`}
        {...srcAttrs("repo", HOME_COPY)}
      >
        {intro}
      </p>
      <div
        className={`${styles.heroGrid} mt-6 grid gap-8 sm:gap-10 lg:mt-12 lg:grid-cols-12 lg:grid-rows-[auto_1fr] lg:gap-x-12 lg:gap-y-0`}
      >
        <p
          className={`${styles.largeOnly} ${styles.lead} max-w-xl lg:col-span-4`}
          {...srcAttrs("repo", HOME_COPY)}
        >
          {intro}
        </p>
        <div
          className={`${styles.heroAside} max-w-md lg:col-span-4 lg:col-start-1 lg:row-start-2 lg:mt-6`}
        >
          <dl className="grid gap-4 border-t pt-5 sm:grid-cols-3 lg:grid-cols-1 lg:content-start">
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
          <ul className="mt-6 grid gap-2" {...srcAttrs("repo", HOME_COPY)}>
            <HomeEntry
              primary
              href={priorityAreas}
              title="Explore the results"
              text="By priority area, group of people and place"
            />
            <HomeEntry
              href="/secretariat/deliverables"
              title="Explore the deliverables"
              text="What each office produces, year by year"
            />
          </ul>
        </div>
        <figure className="lg:col-span-8 lg:col-start-5 lg:row-span-2 lg:row-start-1">
          <ul
            className={styles.mosaic}
            aria-label="The nine priority areas of the UN Secretariat"
          >
            {data.areas.map((area) => (
              <li
                key={area.priority}
                className={styles.tile}
                style={{ "--area": area.color } as React.CSSProperties}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- static export, unoptimized images */}
                <img
                  src={withBasePath(area.photo.src)}
                  alt=""
                  className={styles.tileImage}
                  loading="eager"
                  decoding="async"
                />
                <span className={styles.tileShade} aria-hidden />
                <span
                  className={styles.tileCredit}
                  aria-hidden
                  {...srcAttrs(
                    "data",
                    "data/priority-area-photos.json → photos[].credit",
                  )}
                >
                  {area.photo.credit}
                </span>
                <Link
                  href={`${priorityAreas}?about=${area.slug}`}
                  className={styles.tileLink}
                  aria-label={`${area.name}: ${area.results} results. Photo: ${area.photo.caption} ${area.photo.credit}`}
                >
                  <span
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
                    <b>{area.results}</b> results
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <figcaption
            className="mt-3 text-xs leading-relaxed text-muted-foreground"
            {...srcAttrs("repo", HOME_COPY)}
          >
            The nine priority areas of the Secretariat. Photos:{" "}
            <a
              href={priorityAreaPhotoReport.url}
              className="underline underline-offset-2 hover:text-foreground"
            >
              Secretary-General’s Annual Report {priorityAreaPhotoReport.year}
            </a>
            .
            <details className={`${styles.credits} mt-1`}>
              <summary>Photo credits</summary>
              <p className="mt-1">
                {data.areas
                  .map((area) => `${area.name} ${area.photo.credit}`)
                  .join(" · ")}
              </p>
            </details>
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
