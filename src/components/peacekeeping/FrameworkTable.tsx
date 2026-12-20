import { ArrowUpRight, TriangleAlert } from "lucide-react";
import type { Indicator, Mission } from "@/lib/peacekeeping";
import { printed, reportHref } from "@/lib/peacekeeping";
import { cn } from "@/lib/utils";
import { componentTitle } from "./Framework";
import { MiniBars } from "./MiniBars";
import { PriorPlanValue, SamePlanNote } from "./PriorPlan";
import styles from "./peacekeeping.module.css";

/** True when an actual year has a figure (not "not applicable"). */
export function hasActual(indicator: Indicator) {
  return indicator.series.some(
    (e) =>
      e.kind === "actual" &&
      e.state !== "not-applicable" &&
      e.state !== "not-available",
  );
}

/** The periods of a mission's framework, in order: the five fiscal years,
 * or the calendar years where a framework uses them (UNSOS for UNTMIS). */
function periodsOf(indicators: Indicator[], showPlanned: boolean) {
  const all = new Map<string, Indicator["series"][number]["kind"]>();
  for (const i of indicators)
    for (const e of i.series)
      if (!all.has(e.period) || e.kind === "actual") all.set(e.period, e.kind);
  return [...all.entries()]
    .filter(([, kind]) => showPlanned || kind !== "planned")
    .map(([period]) => period)
    .sort();
}

/** A mission's framework as a table per component: one row per
 * indicator, one column per year, so years and indicators compare at a
 * glance. The expected accomplishment heads its group of rows. */
export function FrameworkTable({
  mission,
  showPlanned,
  hideEmpty,
}: {
  mission: Mission;
  showPlanned: boolean;
  /** Leave out indicators without any actual figure (new indicators). */
  hideEmpty: boolean;
}) {
  if (!mission.components.length)
    return (
      <p className={styles.noSeries}>
        The report of {mission.acronym} has no results framework for this cycle.
      </p>
    );
  return (
    <div className={styles.framework}>
      <p className={styles.key}>
        – no figure in the report (“not applicable”) · * printed with ≥ or ≤ in
        a past year, so it may be a target, not an actual figure ·{" "}
        <TriangleAlert aria-hidden className={styles.flagIcon} /> see the note
        under the indicator
      </p>
      {mission.components.map((c) => {
        const accomplishments = c.accomplishments
          .map((a) => ({
            ...a,
            indicators: hideEmpty
              ? a.indicators.filter(hasActual)
              : a.indicators,
          }))
          .filter((a) => a.indicators.length);
        if (!accomplishments.length) return null;
        const indicators = accomplishments.flatMap((a) => a.indicators);
        const periods = periodsOf(indicators, showPlanned);
        const kindOf = new Map(
          indicators.flatMap((i) => i.series.map((e) => [e.period, e.kind])),
        );
        return (
          <section key={`${c.number}-${c.name}`} className={styles.component}>
            <h3 className={styles.componentTitle}>{componentTitle(c)}</h3>
            <div className={styles.tableWrap}>
              <table className={styles.frameworkTable}>
                <caption className="sr-only">{componentTitle(c)}</caption>
                <colgroup>
                  <col className={styles.colIndicator} />
                  {periods.map((p) => (
                    <col key={p} className={styles.colYear} />
                  ))}
                  <col className={styles.colTrend} />
                </colgroup>
                <thead>
                  <tr>
                    <th scope="col">Indicator</th>
                    {periods.map((p) => (
                      <th
                        key={p}
                        scope="col"
                        className={cn(
                          kindOf.get(p) === "planned" && styles.plannedCol,
                        )}
                      >
                        {p}
                        {kindOf.get(p) === "planned" && (
                          <span className={styles.seriesKind}>
                            Planning figure
                          </span>
                        )}
                      </th>
                    ))}
                    <th scope="col">
                      <span className="sr-only">Trend and source</span>
                    </th>
                  </tr>
                </thead>
                {accomplishments.map((a) => (
                  <tbody key={a.id}>
                    <tr className={styles.accomplishmentRow}>
                      <th scope="colgroup" colSpan={periods.length + 2}>
                        <span className={styles.number}>{a.id}</span> {a.text}
                      </th>
                    </tr>
                    {a.indicators.map((i) => (
                      <tr key={i.id}>
                        <th scope="row" className={styles.indicatorCell}>
                          <span className={styles.number}>{i.id}</span> {i.text}
                          <SamePlanNote indicator={i} />
                          {i.flag && (
                            <span className={styles.flagNote}>
                              <TriangleAlert
                                aria-hidden
                                className={styles.flagIcon}
                              />{" "}
                              Check in the report: {i.flag.note}
                            </span>
                          )}
                        </th>
                        {periods.map((p) => {
                          const e = i.series.find((x) => x.period === p);
                          return (
                            <td
                              key={p}
                              className={cn(
                                e && e.kind !== "actual" && styles.plannedCol,
                                e &&
                                  !("value" in e) &&
                                  !e.state &&
                                  styles.textCell,
                              )}
                              title={
                                e?.kind === "unclear"
                                  ? "Printed with ≥ or ≤ in a past year: it may be a target"
                                  : undefined
                              }
                            >
                              {e?.state === "not-applicable" ? (
                                <span
                                  className={styles.na}
                                  title="Not applicable"
                                >
                                  –
                                </span>
                              ) : e ? (
                                printed(e)
                              ) : (
                                ""
                              )}
                              {e?.kind === "unclear" && "*"}
                              {i.flag?.periods.includes(p) && (
                                <TriangleAlert
                                  className={styles.flagIcon}
                                  aria-label="See the note"
                                />
                              )}
                              {p === "2024/25" && (
                                <PriorPlanValue indicator={i} />
                              )}
                              {e?.planned && (
                                <span className={styles.seriesKind}>
                                  planned {printed(e.planned)}
                                </span>
                              )}
                            </td>
                          );
                        })}
                        <td>
                          <div className={styles.trendCell}>
                            <MiniBars indicator={i} />
                            <a
                              className={styles.pageLink}
                              href={reportHref(mission, i.page)}
                              target="_blank"
                              rel="noreferrer"
                            >
                              {i.page ? `p. ${i.page}` : "Report"}
                              <ArrowUpRight aria-hidden />
                              <span className="sr-only">
                                {" "}
                                {mission.symbol} (opens in a new tab)
                              </span>
                            </a>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                ))}
              </table>
            </div>
          </section>
        );
      })}
    </div>
  );
}
