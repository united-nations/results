"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import styles from "./card.module.css";
import { countryDots, countryDotsPath, worldGrid, type Where } from "./world";

/** View box around the lit dots with a 20 % margin, at least half of
 * the world wide and with the world's aspect ratio. */
function cropBox(codes: string[]) {
  const dots = countryDots(codes);
  const full = { x: -0.5, y: -0.5, w: worldGrid.width, h: worldGrid.height };
  if (!dots.length || dots.length >= 20) return full;
  const xs = dots.map(([x]) => x);
  const ys = dots.map(([, y]) => y);
  const ratio = worldGrid.width / worldGrid.height;
  let w = (Math.max(...xs) - Math.min(...xs) + 1) * 1.4;
  let h = (Math.max(...ys) - Math.min(...ys) + 1) * 1.4;
  w = Math.max(w, h * ratio, worldGrid.width / 2);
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
  const layer = useRef<SVGGElement>(null);
  const scale = worldGrid.width / box.w;
  const dx = -0.5 - scale * box.x;
  const dy = -0.5 - scale * box.y;
  useEffect(() => {
    const group = layer.current;
    const map = group?.ownerSVGElement;
    const panel = map?.closest('[role="dialog"]');
    if (!group || !map || !panel || scale <= 1) return;
    // Wait for a scroll: the map can briefly be visible while the yearly data loads.
    const zoom = () => {
      const bounds = panel.getBoundingClientRect();
      const rect = map.getBoundingClientRect();
      const visible =
        Math.min(bounds.bottom, rect.bottom) - Math.max(bounds.top, rect.top);
      if (panel.scrollTop <= 0 || visible < rect.height * 0.55) return;
      group.style.transform = `matrix(${scale},0,0,${scale},${dx},${dy})`;
      panel.removeEventListener("scroll", zoom);
    };
    panel.addEventListener("scroll", zoom, { passive: true });
    return () => {
      panel.removeEventListener("scroll", zoom);
      group.style.removeProperty("transform");
    };
  }, [scale, dx, dy]);
  return (
    <svg
      viewBox={`-0.5 -0.5 ${worldGrid.width} ${worldGrid.height}`}
      className={cn(styles.world, className)}
      data-global={where.kind === "global" || undefined}
      aria-hidden
      focusable="false"
    >
      <g ref={layer} className={styles.mapLayer}>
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
      </g>
    </svg>
  );
}
