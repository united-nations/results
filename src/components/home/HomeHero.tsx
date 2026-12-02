import Link from "next/link";
import { formatBudget } from "@un-eosg/ui/format-budget";
import { withBasePath } from "@/lib/paths";
import { priorityAreaPhotoReport } from "@/lib/priority-area-context";
import { DisplayTitle, Eyebrow } from "@/components/look";
import type { HomeData } from "./home-data";
import "@/components/look/tokens.css";
import styles from "./home.module.css";

const stories = "/secretariat/results/?view=n6-stories";

/** Opening: what the site is, and the nine priority areas of the UN
 * Secretariat as a photo mosaic (annual report photos, credits shown). Each
 * tile opens the Stories view on that area. */
export function HomeHero({ data }: { data: HomeData }) {
  const { secretariat, system, reportedYear } = data;
  const figures = [
    [
      secretariat.achieved.toLocaleString("en"),
      `Secretariat results achieved in ${reportedYear}`,
    ],
    [
      secretariat.offices.toLocaleString("en"),
      "offices, departments and missions with results",
    ],
    [
      formatBudget(system.spending),
      `spent by the UN System in ${system.year} (CEB)`,
    ],
  ];
  return (
    <section aria-labelledby="home-title">
      <Eyebrow>United Nations · Results</Eyebrow>
      <DisplayTitle
        as="h1"
        id="home-title"
        size="hero"
        lead="What the UN does,"
        className="mt-4 max-w-5xl"
      >
        {" "}
        for whom, and what it achieves
      </DisplayTitle>
      <div className="mt-6 grid gap-8 sm:gap-10 lg:mt-12 lg:grid-cols-12 lg:grid-rows-[auto_1fr] lg:gap-x-12 lg:gap-y-0">
        <p className={`${styles.lead} max-w-xl lg:col-span-4`}>
          What the UN Secretariat achieved in {reportedYear}, and what the{" "}
          {system.organizations} organizations of the UN System spend, Goal by
          Goal.
        </p>
        <dl className="grid max-w-md grid-cols-3 gap-4 border-t pt-5 lg:col-span-4 lg:col-start-1 lg:row-start-2 lg:mt-8 lg:grid-cols-1 lg:content-start lg:gap-5">
          {figures.map(([value, label]) => (
            <div key={label} className="flex flex-col-reverse justify-end">
              <dt className="mt-1.5 text-[0.8125rem] leading-snug text-muted-foreground">
                {label}
              </dt>
              <dd className={`${styles.figure}`}>{value}</dd>
            </div>
          ))}
        </dl>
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
                <span className={styles.tileCredit} aria-hidden>
                  {area.photo.credit}
                </span>
                <Link
                  href={`${stories}&about=${area.slug}`}
                  className={styles.tileLink}
                  aria-label={`${area.name}: ${area.results} results, ${area.achieved} achieved in ${reportedYear}. Photo: ${area.photo.caption} ${area.photo.credit}`}
                >
                  <span className={styles.tileName}>{area.name}</span>
                  <span className={styles.tileCount}>
                    <b>{area.results}</b> results · {area.achieved} achieved in{" "}
                    {reportedYear}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <figcaption className="mt-3 text-xs leading-relaxed text-muted-foreground">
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
