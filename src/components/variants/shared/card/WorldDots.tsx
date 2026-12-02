import { cn } from "@/lib/utils";
import styles from "./card.module.css";
import { countryDots, countryDotsPath, worldGrid, type Where } from "./world";

/** View box around the lit dots with a 20 % margin, at least a third of
 * the world wide and with the world's aspect ratio. */
function cropBox(codes: string[]) {
  const dots = countryDots(codes);
  const full = { x: -0.5, y: -0.5, w: worldGrid.width, h: worldGrid.height };
  if (!dots.length) return full;
  const xs = dots.map(([x]) => x);
  const ys = dots.map(([, y]) => y);
  const ratio = worldGrid.width / worldGrid.height;
  let w = (Math.max(...xs) - Math.min(...xs) + 1) * 1.4;
  let h = (Math.max(...ys) - Math.min(...ys) + 1) * 1.4;
  w = Math.max(w, h * ratio, worldGrid.width / 3);
  h = w / ratio;
  if (w >= worldGrid.width) return full;
  const cx = (Math.max(...xs) + Math.min(...xs)) / 2;
  const cy = (Math.max(...ys) + Math.min(...ys)) / 2;
  const x = Math.min(Math.max(cx - w / 2, -0.5), worldGrid.width - 0.5 - w);
  const y = Math.min(Math.max(cy - h / 2, -0.5), worldGrid.height - 0.5 - h);
  return { x, y, w, h };
}

/** Dot-grid world. Places of the result are lit in the area colour; a global
 * result lights every land dot softly. With `crop`, the map zooms to the lit
 * places. Decorative: the place names are always written next to it. */
export function WorldDots({
  where,
  crop = false,
  className,
}: {
  where: Where;
  crop?: boolean;
  className?: string;
}) {
  const box =
    crop && where.kind === "places"
      ? cropBox(where.codes)
      : { x: -0.5, y: -0.5, w: worldGrid.width, h: worldGrid.height };
  return (
    <svg
      viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`}
      className={cn(styles.world, className)}
      data-global={where.kind === "global" || undefined}
      aria-hidden
      focusable="false"
    >
      <path d={worldGrid.land} className={styles.land} />
      {where.kind === "places" && (
        <>
          {/* A soft halo keeps one small country visible. */}
          {where.codes.length <= 3 && (
            <path d={countryDotsPath(where.codes)} className={styles.halo} />
          )}
          <path d={countryDotsPath(where.codes)} className={styles.lit} />
        </>
      )}
    </svg>
  );
}
