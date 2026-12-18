"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { ExplorerResult } from "@/lib/result-explorer";
import type { SecretariatContext } from "@/lib/secretariat-context";
import { SubTitle } from "@/components/look";
import { ResultCard, resultRowCell } from "@/components/variants/shared/card";
import styles from "./home.module.css";
import { srcAttrs } from "@/lib/sources/attrs";
import { HOME_COPY, HOME_DATA } from "./sources";

/** One lead result per priority area (home-data.ts), each achieved in
 * the reported year: examples, under the priority areas of the UN
 * Secretariat (one section with them, so an h3). A card opens the full
 * result in the shared side panel; the link goes on to all results. */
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
    <section aria-labelledby="home-featured" className="mt-12 sm:mt-16">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div className="max-w-3xl">
          <SubTitle id="home-featured" {...srcAttrs("repo", HOME_COPY)}>
            Selected results achieved in {year}
          </SubTitle>
        </div>
        <Link
          href="/secretariat/results/"
          className={styles.more}
          {...srcAttrs("data", `${HOME_DATA} secretariat.results (count)`)}
        >
          Explore all {total.toLocaleString("en")} results
          <ArrowRight aria-hidden />
        </Link>
      </div>
      <ul
        className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-3"
        {...srcAttrs(
          "data",
          `${HOME_DATA} featured (data/ppb-2027.json; order: data/featured-results-2027.json)`,
          "Titles and figures from the programme budget; cards not marked inside.",
        )}
      >
        {results.map((result) => (
          <li key={result.id} className={resultRowCell}>
            <ResultCard
              featured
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
