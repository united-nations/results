"use client";

import { useId, useState } from "react";
import { TriangleAlert } from "lucide-react";
import type { Indicator, Lead } from "@/lib/peacekeeping";
import {
  actualNumbers,
  aimOf,
  latestActual,
  printed,
} from "@/lib/peacekeeping";
import { cn } from "@/lib/utils";
import { MiniBars } from "./MiniBars";
import styles from "./peacekeeping.module.css";

type Aim = "up" | "down";

const aimText: Record<Aim, string> = {
  up: "The report aims for a higher figure.",
  down: "The report aims for a lower figure.",
};

/** The aim as a small "aim ↑" tag beside the big figure, not beside the
 * bars (there it reads as the trend): a reading aid, not a verdict (no
 * colour for good or bad). Screen readers get the sentence. */
export function AimMark({ aim }: { aim?: Aim }) {
  if (!aim) return null;
  return (
    <span className={styles.aimMark} title={aimText[aim]}>
      <span aria-hidden>aim</span>
      <svg viewBox="0 0 10 12" aria-hidden>
        {aim === "up" ? (
          <path d="M5 1 L9 6 H6.25 V11 H3.75 V6 H1 Z" />
        ) : (
          <path d="M5 11 L9 6 H6.25 V1 H3.75 V6 H1 Z" />
        )}
      </svg>
      <span className="sr-only">{aimText[aim]}</span>
    </span>
  );
}

/** The latest actual figure as printed (2024/25; UNSOS: 2024). A printed
 * text ("1,917 air and 4,019 ground violations") is smaller and wraps. */
function Value({ indicator }: { indicator: Indicator }) {
  const latest = latestActual(indicator);
  // Some reports print a bare number for a "(Average annual) percentage
  // of …" indicator (UNMISS 1.2.2, UNISFA 2.1.1, 2.1.5): the site adds the sign, the data keeps
  // the printed text.
  const bare = latest && /^[\d.,]+$/.test(latest.raw.trim());
  const percent = /^(?:\S+\s+){0,3}percentage\b/i.test(indicator.text);
  const text = latest ? `${printed(latest)}${bare && percent ? "%" : ""}` : "–";
  const numeric = typeof latest?.value === "number";
  return (
    <span
      className={cn(
        styles.figureValue,
        (!numeric || text.length > 9) && styles.figureValueText,
        !latest?.value && latest?.state && styles.figureValueMuted,
      )}
    >
      {text}
    </span>
  );
}

/** A card figure: the big number and the bars. The aim is a detail of
 * the panel. */
export function Figure({ indicator }: { indicator: Indicator }) {
  return (
    <span className={styles.figure}>
      <Value indicator={indicator} />
      <MiniBars indicator={indicator} />
    </span>
  );
}

/** One indicator in the panel: the figure with its aim, the report's
 * words, the bars. The bars (or "Years") are a button: it shows every
 * year as printed, the planning figures included, under the row. The
 * panel links the report once, not per row. */
export function ReportRow({
  indicator,
  lead,
}: {
  indicator: Indicator;
  lead?: Pick<Lead, "direction">;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const hasBars = actualNumbers(indicator).length >= 2;
  return (
    <li className={styles.reportRow}>
      <span className={styles.reportFigure}>
        <Value indicator={indicator} />
      </span>
      <span className={styles.reportText}>
        {indicator.text}
        {indicator.priorPlan?.same && (
          <span className={styles.samePlan}>Same as last year&apos;s plan</span>
        )}
        {indicator.flag && (
          <span className={styles.flagNote}>
            <TriangleAlert aria-hidden className={styles.flagIcon} /> Check in
            the report: {indicator.flag.note}
          </span>
        )}
      </span>
      {/* The aim sits with the trend: it says which way is better. */}
      <span className={styles.reportTrend}>
        <AimMark aim={aimOf(indicator, lead)} />
        <button
          type="button"
          className={styles.yearsButton}
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen(!open)}
        >
          {hasBars ? <MiniBars indicator={indicator} /> : "Years"}
          <span className="sr-only">
            {open ? "Hide" : "Show"} the figures by year: indicator{" "}
            {indicator.id}
          </span>
        </button>
      </span>
      {open && (
        <dl id={id} className={styles.years}>
          {indicator.series.map((e) => (
            <div key={e.period} data-kind={e.kind}>
              <dt>
                {e.period}
                {e.kind !== "actual" && (
                  <span>{e.kind === "planned" ? " plan" : " unclear"}</span>
                )}
              </dt>
              <dd>{printed(e)}</dd>
            </div>
          ))}
          {indicator.priorPlan && (
            <div data-kind="planned">
              <dt>
                2024/25<span> plan a year earlier</span>
              </dt>
              <dd>{printed({ raw: indicator.priorPlan.raw })}</dd>
            </div>
          )}
        </dl>
      )}
    </li>
  );
}
