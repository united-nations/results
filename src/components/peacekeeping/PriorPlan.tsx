import { ArrowUpRight } from "lucide-react";
import type { Indicator } from "@/lib/peacekeeping";
import { printed } from "@/lib/peacekeeping";
import styles from "./peacekeeping.module.css";

/** Under the 2024/25 value: the planning figure for 2024/25 in last
 * year's report (same indicator wording). */
export function PriorPlanValue({ indicator }: { indicator: Indicator }) {
  const plan = indicator.priorPlan;
  if (!plan) return null;
  return (
    <span className={styles.seriesKind}>
      plan {printed(plan).replace(/^Not /, "not ")}
      {plan.same && " ="}
    </span>
  );
}

/** Where the 2024/25 "actual" prints exactly last year's planning figure:
 * a neutral note with both sources. It may be a result that met the plan,
 * or a plan printed in place of a result; the reports do not say. */
export function SamePlanNote({ indicator }: { indicator: Indicator }) {
  const plan = indicator.priorPlan;
  if (!plan?.same) return null;
  return (
    <span className={styles.sameNote}>
      = The 2024/25 figure is the same as the planning figure in last
      year&apos;s report (
      <a
        href={plan.page ? `${plan.url}#page=${plan.page}` : plan.url}
        target="_blank"
        rel="noreferrer"
      >
        {plan.symbol}
        {plan.page ? `, page ${plan.page}` : ""}
        <ArrowUpRight aria-hidden />
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
      ). It may be a planning figure, not a measured result.
    </span>
  );
}
