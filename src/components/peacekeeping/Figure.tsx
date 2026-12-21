import { TriangleAlert } from "lucide-react";
import type { Indicator, Lead } from "@/lib/peacekeeping";
import { aimOf, latestActual, printed } from "@/lib/peacekeeping";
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

/** The key of the aim tags, once per view. */
export function AimKey() {
  return (
    <p className={styles.aimKey}>
      <span>
        <AimMark aim="up" /> The report aims for a higher figure
      </span>
      <span>
        <AimMark aim="down" /> for a lower figure
      </span>
      <span>No tag: no aim in the report</span>
    </p>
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

/** A card figure: the big number, then the bars with the aim. */
export function Figure({
  indicator,
  lead,
}: {
  indicator: Indicator;
  lead?: Lead;
}) {
  return (
    <span className={styles.figure}>
      <span className={styles.figureHead}>
        <Value indicator={indicator} />
        <AimMark aim={aimOf(indicator, lead)} />
      </span>
      <MiniBars indicator={indicator} />
    </span>
  );
}

/** One indicator in the panel: the figure, the report's words, the bars.
 * No planning figures and no page link per row: the panel links the
 * report once. */
export function ReportRow({
  indicator,
  lead,
}: {
  indicator: Indicator;
  lead?: Lead;
}) {
  return (
    <li className={styles.reportRow}>
      <span className={styles.reportFigure}>
        <Value indicator={indicator} />
        <AimMark aim={aimOf(indicator, lead)} />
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
      <MiniBars indicator={indicator} />
    </li>
  );
}
