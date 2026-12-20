import type { Indicator } from "@/lib/peacekeeping";
import { actualNumbers, printed } from "@/lib/peacekeeping";
import styles from "./peacekeeping.module.css";

/** The actual years of an indicator as small bars, the latest year dark.
 * Only years with a printed number; text values get no bar. Planning
 * figures are never drawn here: they are assumptions, not goals (review
 * of 20 Dec 2026). */
export function MiniBars({
  indicator,
  size = "small",
}: {
  indicator: Indicator;
  size?: "small" | "large";
}) {
  const bars = actualNumbers(indicator);
  if (bars.length < 2) return null;
  const max = Math.max(...bars.map((b) => b.value), 0);
  // Large bars carry year ticks ("22/23"); small ones only a tooltip.
  const large = size === "large";
  const height = large ? 48 : 30;
  const width = large ? 30 : 12;
  const gap = large ? 6 : 4;
  const ticks = large ? 14 : 0;
  const total = bars.length * width + (bars.length - 1) * gap;
  return (
    <figure className={styles.bars} aria-hidden>
      <svg
        width={total}
        height={height + ticks}
        viewBox={`0 0 ${total} ${height + ticks}`}
      >
        {bars.map((b, i) => {
          const h = max > 0 ? Math.max(2, (b.value / max) * height) : 2;
          const x = i * (width + gap);
          const last = i === bars.length - 1;
          return (
            <g key={b.period}>
              <title>{`${b.period}: ${printed(b)}`}</title>
              <rect
                x={x}
                y={height - h}
                width={width}
                height={h}
                rx={2}
                className={last ? styles.barLatest : styles.bar}
              />
              {large && (
                <text
                  x={x + width / 2}
                  y={height + 11}
                  textAnchor="middle"
                  className={styles.barTick}
                >
                  {b.period.slice(2)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </figure>
  );
}
