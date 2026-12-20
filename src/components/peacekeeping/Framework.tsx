import { ArrowUpRight } from "lucide-react";
import type { Mission } from "@/lib/peacekeeping";
import { reportHref } from "@/lib/peacekeeping";
import { IndicatorSeries } from "./IndicatorSeries";
import { MiniBars } from "./MiniBars";
import styles from "./peacekeeping.module.css";

export function componentTitle(c: Mission["components"][number]) {
  const name = c.name.charAt(0).toUpperCase() + c.name.slice(1);
  return c.number ? `Component ${c.number}: ${name}` : name;
}

/** A mission's results framework as the report prints it: component →
 * expected accomplishment → indicators, each with its figures and a link
 * to its page in the report. */
export function Framework({
  mission,
  showPlanned,
  only,
}: {
  mission: Mission;
  showPlanned: boolean;
  /** One component only, without its heading (the panel's disclosures). */
  only?: Mission["components"][number];
}) {
  const components = only ? [only] : mission.components;
  if (!components.length)
    return (
      <p className={styles.noSeries}>
        The report of {mission.acronym} has no results framework for this cycle.
      </p>
    );
  return (
    <div className={styles.framework}>
      {components.map((c) => (
        <section key={`${c.number}-${c.name}`} className={styles.component}>
          {!only && (
            <h3 className={styles.componentTitle}>{componentTitle(c)}</h3>
          )}
          {c.accomplishments.map((a) => (
            <div key={a.id} className={styles.accomplishment}>
              <p className={styles.accomplishmentText}>
                <span className={styles.number}>{a.id}</span> {a.text}
              </p>
              <ul className={styles.indicators}>
                {a.indicators.map((i) => (
                  <li key={i.id} className={styles.indicator}>
                    <div className={styles.indicatorHead}>
                      <p className={styles.indicatorText}>
                        <span className={styles.number}>{i.id}</span> {i.text}
                      </p>
                      <MiniBars indicator={i} />
                    </div>
                    <IndicatorSeries indicator={i} showPlanned={showPlanned} />
                    <a
                      className={styles.pageLink}
                      href={reportHref(mission, i.page)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {mission.symbol}
                      {i.page ? `, page ${i.page}` : ""}
                      <ArrowUpRight aria-hidden />
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
