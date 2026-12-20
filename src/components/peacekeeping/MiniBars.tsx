import type { Indicator } from "@/lib/peacekeeping";
import { printed } from "@/lib/peacekeeping";
import styles from "./peacekeeping.module.css";

/** The actual years of an indicator as small bars on a baseline, the
 * latest year dark. Every actual year keeps its slot: a year without a
 * number (not applicable, text) stays empty, so two bars never look like
 * a two-year trend. A zero is the baseline alone (large: with a "0").
 * Planning figures are never drawn: they are assumptions, not goals. */
export function MiniBars({
  indicator,
  size = "small",
}: {
  indicator: Indicator;
  size?: "small" | "large";
}) {
  const years = indicator.series.filter((e) => e.kind === "actual");
  const numbers = years.filter((e) => typeof e.value === "number");
  if (numbers.length < 2) return null;
  const max = Math.max(...numbers.map((e) => e.value as number), 0);
  const large = size === "large";
  const height = large ? 48 : 30;
  const width = large ? 30 : 12;
  const gap = large ? 6 : 4;
  const ticks = large ? 14 : 0;
  const total = years.length * width + (years.length - 1) * gap;
  return (
    <figure className={styles.bars} aria-hidden>
      <svg
        width={total}
        height={height + ticks + 1}
        viewBox={`0 0 ${total} ${height + ticks + 1}`}
      >
        {years.map((e, i) => {
          const x = i * (width + gap);
          const last = i === years.length - 1;
          const value = typeof e.value === "number" ? e.value : null;
          const h = value && max > 0 ? (value / max) * height : 0;
          return (
            <g key={e.period}>
              <title>{`${e.period}: ${printed(e)}`}</title>
              {h > 0 && (
                <rect
                  x={x}
                  y={height - h}
                  width={width}
                  height={h}
                  rx={2}
                  className={last ? styles.barLatest : styles.bar}
                />
              )}
              {large && value === 0 && (
                <text
                  x={x + width / 2}
                  y={height - 3}
                  textAnchor="middle"
                  className={styles.barTick}
                >
                  0
                </text>
              )}
              {large && value === null && (
                <text
                  x={x + width / 2}
                  y={height - 3}
                  textAnchor="middle"
                  className={styles.barTick}
                >
                  –
                </text>
              )}
              {large && (
                <text
                  x={x + width / 2}
                  y={height + ticks}
                  textAnchor="middle"
                  className={styles.barTick}
                >
                  {e.period.slice(2)}
                </text>
              )}
            </g>
          );
        })}
        <line
          x1={0}
          x2={total}
          y1={height + 0.5}
          y2={height + 0.5}
          className={styles.baseline}
        />
      </svg>
    </figure>
  );
}
