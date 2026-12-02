import { cn } from "@/lib/utils";
import type { StripSegment } from "./identity";
import styles from "./site.module.css";

/** A row of equal colour segments: the nine priority areas or the 17 SDGs.
 * Decorative by default; give it a `label` to make it an image with a name
 * (each segment then also carries its name as a tooltip). */
export function ColorStrip({
  segments,
  label,
  gap = true,
  className,
}: {
  segments: readonly StripSegment[];
  label?: string;
  /** Hairline gaps between segments (off for very thin strips). */
  gap?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(styles.strip, className)}
      data-gap={gap || undefined}
      {...(label
        ? { role: "img", "aria-label": label }
        : { "aria-hidden": true })}
    >
      {segments.map((segment) => (
        <span
          key={segment.name}
          style={{ background: segment.color }}
          title={label ? segment.name : undefined}
        />
      ))}
    </span>
  );
}
