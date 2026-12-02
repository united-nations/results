"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { ExplorerResult } from "@/lib/result-explorer";
import type { SecretariatContext } from "@/lib/secretariat-context";
import { Eyebrow, SectionTitle } from "@/components/look";
import { ResultCard } from "@/components/variants/shared/card";
import styles from "./home.module.css";

/** A few achieved results with real figures. A card opens the full result
 * in the shared side panel; the links go on to all results. */
export function HomeFeatured({
  results,
  context,
  edition,
  achieved,
}: {
  results: ExplorerResult[];
  context: SecretariatContext;
  edition: number;
  /** Number of achieved results in all. */
  achieved: number;
}) {
  const year = edition - 2;
  return (
    <section aria-labelledby="home-featured" className="mt-20 sm:mt-28">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div className="max-w-3xl">
          <Eyebrow>Achieved in {year}</Eyebrow>
          <SectionTitle
            id="home-featured"
            className="mt-3"
            light=" to show for them"
          >
            Results, with the numbers
          </SectionTitle>
        </div>
        <Link
          href="/secretariat/results/?view=n5-finder&show=achieved"
          className={styles.more}
        >
          All {achieved.toLocaleString("en")} results achieved in {year}
          <ArrowRight aria-hidden />
        </Link>
      </div>
      <ul className="mt-8 grid gap-5 md:grid-cols-3">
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
