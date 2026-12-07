"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { ExplorerResult } from "@/lib/result-explorer";
import type { SecretariatContext } from "@/lib/secretariat-context";
import { Eyebrow, SectionTitle } from "@/components/look";
import { ResultCard } from "@/components/variants/shared/card";
import styles from "./home.module.css";
import { srcAttrs } from "@/lib/sources/attrs";
import { HOME_COPY, HOME_DATA } from "./sources";

/** One lead result per priority area (home-data.ts), each achieved in
 * the reported year. A card opens the full result in the shared side
 * panel; the links go on to all results. */
export function HomeFeatured({
  results,
  context,
  edition,
  total,
}: {
  results: ExplorerResult[];
  context: SecretariatContext;
  edition: number;
  /** Results of the default results view (src/lib/result-counts.ts). */
  total: number;
}) {
  const year = edition - 2;
  return (
    <section aria-labelledby="home-featured" className="mt-20 sm:mt-28">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div className="max-w-3xl">
          <Eyebrow {...srcAttrs("repo", HOME_COPY)}>Achieved in {year}</Eyebrow>
          <SectionTitle
            id="home-featured"
            className="mt-3"
            {...srcAttrs("repo", HOME_COPY)}
          >
            Results in {year}
          </SectionTitle>
        </div>
        <Link
          href="/secretariat/results/"
          className={styles.more}
          {...srcAttrs("data", `${HOME_DATA} secretariat.results (count)`)}
        >
          All {total.toLocaleString("en")} results
          <ArrowRight aria-hidden />
        </Link>
      </div>
      <ul
        className="mt-8 grid gap-5 md:grid-cols-3"
        {...srcAttrs(
          "data",
          `${HOME_DATA} featured (data/ppb-2027.json; order: data/featured-results-2027.json)`,
          "Titles and figures from the programme budget; cards not marked inside.",
        )}
      >
        {results.map((result) => (
          <li key={result.id} className="grid">
            <ResultCard
              result={result}
              context={context}
              edition={edition}
              className="h-full"
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
