import Link from "next/link";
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
  "The results that the UN Secretariat and UN organizations plan and report, by priority area, group of people and place.";

/** Opening: what the site is, and the nine priority areas of the UN
 * Secretariat as a photo mosaic (annual report photos, credits shown). Each
 * tile opens the default results view on that area. */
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
  return (
    <section aria-labelledby="home-title">
      {/* The pageTitle tier of @un-eosg/ui (36/40, 700, tight; 30/36 on
          phones), as on mandates.un.org and transcripts.un.org. */}
      <h1
        id="home-title"
        className="max-w-5xl text-3xl font-bold tracking-tight text-balance md:text-4xl"
        {...srcAttrs("repo", HOME_COPY)}
      >
        See what the UN achieves.
      </h1>
      {/* The sister-site title with the intro under it (owner, 10 Dec
          2026: the only home header). */}
      <p className={styles.sisterLead} {...srcAttrs("repo", HOME_COPY)}>
        {intro}
      </p>
      {/* The layout of the figures and the mosaic depends on the hero
          version (HomeHeroVersions.tsx, home.module.css .hero). */}
      <HomeHeroGrid>
        <div className={styles.heroSide}>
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
              text="By priority area, group of people and place"
            />
            <HomeEntry
              href="/secretariat/deliverables"
              title="Explore the deliverables"
              text="What each office produces, year by year"
            />
          </ul>
        </div>
        <figure className={styles.heroMosaic}>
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
                  style={{ objectPosition: area.photo.focus }}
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
            The nine priority areas of the UN Secretariat. Photos:{" "}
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
      </HomeHeroGrid>
    </section>
  );
}
