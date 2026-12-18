"use client";

import {
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import { withBasePath } from "@/lib/paths";
import { ChartOptions } from "./HomeHeroVersions";
import { ArrowRight, X } from "lucide-react";
import type { HomeData, HomePreviews } from "./home-data";
import card from "../variants/shared/card/card.module.css";
import styles from "./home.module.css";

type Area = Pick<
  HomeData["areas"][number],
  "slug" | "color" | "name" | "count"
>;
/** A mark: its area and its place in the area (the index of its text in
 * data/home-previews.json). */
type Picked = {
  slug: string;
  slot: number;
  name: string;
  color: string;
  x: number;
  y: number;
};

/** The preview card of mode "expand" in units of --u, 1/74 of the side of
 * the square (home.module.css, `.graphic[data-mode="expand"]` rules; keep
 * the two in step). The card scales as one, so these hold at each width. */
const previewBox = {
  // 74 less the side padding (2 × 4.25) and the borders.
  width: 74 - 2 * 4.25 - 0.5,
  // 74 less the padding (4.25 + 4), the area name (2.6 × 1.2), three gaps
  // (3 × 1.5), the rule and padding above the fact (1.75), the "See
  // result" button (6.5) and 1.2 for the borders (4px).
  height: 74 - 4.25 - 4 - 2.6 * 1.2 - 3 * 1.5 - 1.75 - 6.5 - 1.2,
  title: { size: 3.8, line: 3.8 * 1.18 },
  text: { size: 3.1, line: 3.1 * 1.22 },
  // The figure and its gap; the period line ("Target 2026") and its gap.
  value: 5.5 * 1.08 + 0.5,
  period: 2.6 * 1.2 + 0.5,
};

/** Lines of a text, wrapped word by word, at 0.5em a character (Roboto
 * runs at about 0.47em, so this errs to more lines). */
function lineCount(text: string, size: number) {
  const perLine = Math.floor(previewBox.width / (0.5 * size));
  let lines = 1;
  let used = 0;
  for (const word of text.split(/\s+/)) {
    if (used && used + 1 + word.length <= perLine) {
      used += 1 + word.length;
      continue;
    }
    if (used) lines++;
    used = word.length;
    while (used > perLine) {
      lines++;
      used -= perLine;
    }
  }
  return lines;
}

/** The line clamps of the title and the statement of a preview: the two
 * share the height of the square, so a short title leaves room for a long
 * statement and the reverse. In turns: the title up to 3 lines, the
 * statement up to 3, the title up to 4, the statement up to 6, the title
 * up to 5, then each in full; room that is left goes to the title, then
 * to the statement, in case a text wraps to more lines than estimated. */
function previewLines(text: HomePreviews[string][number]) {
  const { height, title, text: statement, value, period } = previewBox;
  const room = height - (text.value ? value : 0) - (text.period ? period : 0);
  const need = {
    title: lineCount(text.headline, title.size),
    text: text.detail ? lineCount(text.detail, statement.size) : 0,
  };
  const lines = { title: 0, text: 0 };
  const used = () => lines.title * title.line + lines.text * statement.line;
  const grow = (part: "title" | "text", upTo: number) => {
    const step = part === "title" ? title.line : statement.line;
    while (lines[part] < Math.min(need[part], upTo) && used() + step <= room)
      lines[part]++;
  };
  grow("title", 3);
  grow("text", 3);
  grow("title", 4);
  grow("text", 6);
  grow("title", 5);
  grow("text", Infinity);
  grow("title", Infinity);
  if (used() + title.line <= room) lines.title++;
  if (used() + statement.line <= room) lines.text++;
  return { title: Math.max(lines.title, 1), text: Math.max(lines.text, 1) };
}

/** The texts of the marks, loaded once when the browser is idle (not in
 * the page HTML: about a thousand headlines). A failed load is thrown. */
function usePreviewTexts() {
  const [texts, setTexts] = useState<HomePreviews | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    const load = () =>
      fetch(withBasePath("/data/home-previews.json"), {
        signal: controller.signal,
      })
        .then((response) => {
          if (!response.ok)
            throw new Error(
              `home-previews.json: HTTP ${response.status} ${response.statusText}`,
            );
          return response.json() as Promise<HomePreviews>;
        })
        .then(setTexts, (error: unknown) => {
          if (controller.signal.aborted) return;
          throw error;
        });
    // Safari has no requestIdleCallback: a short timer there.
    const idle = typeof window.requestIdleCallback === "function";
    const handle = idle
      ? window.requestIdleCallback(load, { timeout: 2000 })
      : window.setTimeout(load, 200);
    return () => {
      controller.abort();
      if (idle) window.cancelIdleCallback(handle);
      else window.clearTimeout(handle);
    };
  }, []);
  return texts;
}
const golden = Math.PI * (3 - Math.sqrt(5));
// Stable samples keep each miniature card on the same path after resizing.
function sample(index: number, seed: number) {
  const n = Math.sin(index * 127.1 + seed * 311.7) * 43758.5453;
  return n - Math.floor(n);
}
function ease(value: number) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

/** The graphic shows only where it fits beside the ways in (the two
 * columns of `.opening`, home.module.css). On narrower screens it would
 * take a screen of its own, so it is left out (owner, 18 Dec 2026). Keep
 * the width in step with the `max-width: 900px` rules there. */
const sideBySide = "(min-width: 901px)";
function useSideBySide() {
  return useSyncExternalStore(
    (change) => {
      const query = window.matchMedia(sideBySide);
      query.addEventListener("change", change);
      return () => query.removeEventListener("change", change);
    },
    () => window.matchMedia(sideBySide).matches,
    // The server renders the graphic; the CSS hides it on narrow screens
    // until the client removes it.
    () => true,
  );
}

export function ResultFlow({ areas }: { areas: Area[] }) {
  const { shape, mode } = useContext(ChartOptions);
  if (!useSideBySide()) return null;
  return <Chart key={shape + mode} areas={areas} />;
}
function Chart({ areas }: { areas: Area[] }) {
  const { shape, mode } = useContext(ChartOptions);
  const circle = shape === "circle";
  const dismiss = useRef(() => {});
  const canvas = useRef<HTMLCanvasElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const [preview, setPreview] = useState<Picked | null>(null);
  const clock = useRef(0);
  const total = areas.reduce((sum, a) => sum + a.count, 0);
  const texts = usePreviewTexts();
  const text = preview ? texts?.[preview.slug]?.[preview.slot] : undefined;
  if (texts && preview && !text)
    throw new Error(`No preview text for ${preview.slug} #${preview.slot}`);
  // Mode "expand" only: the other modes set their own clamps.
  const lines = text && mode === "expand" ? previewLines(text) : undefined;
  useEffect(() => {
    const surface = canvas.current;
    const origin = host.current;
    const drawing = surface?.getContext("2d");
    if (!surface || !origin || !drawing) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    // One gesture starts a timed flight. Its duration is independent of
    // scroll distance, even if scrolling stops before the next row.
    const duration = 900;
    let outbound = false;
    let turnY = 0;
    let started = 0;
    let from = 0;
    // Reverse from the current position, even during a short scroll gesture.
    function progress(now: number) {
      const elapsed = Math.max(0, now - started) / duration;
      return outbound
        ? Math.min(1, from + elapsed)
        : Math.max(0, from - elapsed);
    }

    let frame = 0,
      last = 0;
    // A golden-angle sphere gives each result its own position. Each
    // colour occupies a continuous latitude band that ripples as it turns.
    let index = 0;
    const groups = areas.map((area, groupIndex) => {
      const target = document.querySelector<HTMLElement>(
        `[data-priority="${area.slug}"]`,
      )!;
      const grid =
        target.querySelector<HTMLCanvasElement>("[data-result-grid]")!;
      const ink = grid.getContext("2d")!;
      // Fixed columns keep a given number of results visually comparable.
      const rows = 8;
      const cols = Math.max(40, Math.ceil(area.count / rows));
      grid.width = cols * 12;
      grid.height = rows * 12;
      ink.fillStyle = "white";
      const tiles = Array.from({ length: area.count }, (_, i) => {
        const n = index++;
        const latitude = 1 - (2 * (n + 0.5)) / total;
        const phase = n * golden;
        const col = Math.floor(i / rows) + 0.5;
        const row = (i % rows) + 0.5;
        ink.beginPath();
        if (circle) ink.arc(col * 12, row * 12, 4.25, 0, 2 * Math.PI);
        else ink.roundRect(col * 12 - 4, row * 12 - 4.5, 8, 9, 1.6);
        ink.fill();
        return {
          slot: i,
          latitude,
          phase,
          ring: Math.sqrt(1 - latitude ** 2),
          delay: groupIndex * 0.016 + sample(n, 1) * 0.052,
          gridX: col / cols,
          gridY: row / rows,
          lane: sample(n, 2),
          drift: (sample(n, 3) + sample(n, 4) + sample(n, 5) - 1.5) / 1.5,
          weight: sample(n, 6),
        };
      });
      return {
        ...area,
        target,
        grid,
        cols,
        tiles,
        title: target.querySelector("[data-priority-title]")!,
      };
    });

    let pointer: { x: number; y: number } | null = null;
    let focusIndex: number | null = null;
    let pinned = false;
    let timer = 0;
    let expanded = false;
    function onScroll() {
      if (!origin) return;
      const box = origin.getBoundingClientRect();
      // On small displays let the reader reach the graphic first.
      const homeY = Math.max(
        0,
        box.top + window.scrollY + box.height * 0.5 - window.innerHeight * 0.68,
      );
      const y = Math.max(0, window.scrollY);
      turnY = outbound ? Math.max(turnY, y) : Math.min(turnY, y);
      const returning =
        y <= homeY + 1 || (turnY - y >= 12 && box.bottom >= box.height * 0.5);
      const departing =
        y >= homeY + 12 &&
        y - turnY >= 12 &&
        groups[0].target.getBoundingClientRect().top < window.innerHeight - 40;
      if (outbound ? returning : departing) {
        const now = performance.now();
        from = progress(now);
        started = now;
        outbound = !outbound;
        turnY = y;
      }
      clear();
    }
    function selectAt(event: PointerEvent) {
      if (origin?.inert) return;
      if (event.target !== origin) return;
      if (event.type === "pointerdown") {
        pinned = event.pointerType === "touch" || !pinned;
      } else if (pinned) return;
      if (expanded) {
        // Leaving the expanded mark exposes the next result. Wait until
        // the pointer settles before expanding so it can cross the chart.
        expanded = false;
        setPreview(null);
      }
      window.clearTimeout(timer);
      pointer = { x: event.clientX, y: event.clientY };
      focusIndex = null;
      if (mode === "expand" && !pinned) {
        timer = window.setTimeout(() => {
          expanded = true;
          requestDraw();
        }, 145);
      } else expanded = mode === "expand";
      requestDraw();
    }
    function leave(event: PointerEvent) {
      // A tap also fires pointerleave immediately after pointerup.
      if (!pinned && event.pointerType !== "touch" && focusIndex === null)
        clear();
    }
    function clear() {
      window.clearTimeout(timer);
      expanded = false;
      pinned = false;
      pointer = null;
      focusIndex = null;
      setPreview(null);
      requestDraw();
    }
    dismiss.current = clear;
    function blur(event: FocusEvent) {
      if (!origin?.contains(event.relatedTarget as Node | null)) clear();
    }
    function focus() {
      if (!pointer) {
        focusIndex = Math.floor(total / 2);
        requestDraw();
      }
    }
    function key(event: KeyboardEvent) {
      if (event.key === "Escape" && (pointer || focusIndex !== null)) {
        clear();
        return;
      }
      if (!origin?.contains(event.target as Node | null)) return;
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      pointer = null;
      focusIndex =
        ((focusIndex ?? 0) + (event.key === "ArrowLeft" ? -1 : 1) + total) %
        total;
      requestDraw();
    }
    function requestDraw() {
      if (!frame) frame = requestAnimationFrame(draw);
    }
    const draw = (now: number) => {
      frame = 0;
      const box = origin.getBoundingClientRect();
      const w = window.innerWidth,
        h = window.innerHeight;
      const scale = Math.min(window.devicePixelRatio, 2);
      if (
        surface.width !== Math.round(w * scale) ||
        surface.height !== Math.round(h * scale)
      ) {
        surface.width = Math.round(w * scale);
        surface.height = Math.round(h * scale);
        drawing.setTransform(scale, 0, 0, scale, 0, 0);
      }
      drawing.clearRect(0, 0, w, h);
      const still = motion.matches;
      const flight = still ? 0 : progress(now);
      const flying = !still && (outbound || flight > 0);
      origin.toggleAttribute("data-flying", flying);
      origin.inert = flying;
      for (const group of groups) {
        group.grid.style.visibility =
          still || flight === 1 ? "visible" : "hidden";
      }
      if (flight === 1 && outbound) {
        last = 0;
        return;
      }

      const inspecting = !!pointer || focusIndex !== null;
      if (
        box.top > h ||
        (still && box.bottom < 0) ||
        groups.at(-1)!.target.getBoundingClientRect().bottom < 0
      ) {
        last = 0;
        return;
      }
      if (!still && !inspecting && last)
        clock.current += Math.min(50, now - last) * 0.001;
      last = now;
      const time = clock.current;
      const plotHeight = box.height * (mode === "caption" ? 0.69 : 1);
      const radius = Math.min(plotHeight, box.width) * (circle ? 0.423 : 0.46);
      const cx = box.left + box.width * 0.5,
        cy = box.top + plotHeight * 0.5;

      let nearest: Picked | null = null;
      let best = Infinity;
      let ordinal = 0;
      for (const group of groups) {
        const rect = group.grid.getBoundingClientRect();
        for (const tile of group.tiles) {
          const t = ease((flight - tile.delay) / (1 - tile.delay));
          const a = tile.phase + time * 0.24 + tile.latitude * 0.42;
          const wave = Math.sin(3 * a + time * 0.43 + tile.latitude * 4);
          let ox: number, oy: number, depth: number;
          if (shape === "freeform") {
            // A loose current of small cards. Groups overlap along the
            // current while their colours stay in priority-area order.
            const along = tile.lane * 2 - 1;
            const band = tile.latitude * 0.47;
            const bend = Math.sin(along * 3.3 + time * 0.46 + band) * 0.21;
            ox = along + 0.055 * Math.sin(a + time * 0.33);
            oy =
              0.21 +
              band +
              bend -
              0.21 * along +
              tile.drift * 0.66 +
              0.06 * wave;
            // Soften the edges of the current without a hard outline.
            oy = Math.tanh(oy * 1.15);
            depth = tile.weight;
          } else {
            // Rotate in 3D, then map the projected disc to a superellipse.
            // This keeps the rounded-square silhouette stable as the bands turn.
            const x = tile.ring * Math.cos(a);
            const z = tile.ring * Math.sin(a);
            const y = tile.latitude;
            depth = (z + 1) / 2;
            const u = 0.89 * x + 0.456 * y;
            const v = 0.89 * y - 0.456 * x;
            const norm = (u ** 8 + v ** 8) ** 0.125;
            const radial = Math.hypot(u, v);
            const warp = circle ? 1 : norm ? radial / norm : 1;
            const ripple = 0.12 * wave * (1 - u * u - v * v);
            const breathing = 1 + 0.065 * wave + 0.035 * Math.sin(time + 5 * a);
            ox = circle
              ? u * breathing + ripple * 0.45
              : u * warp + ripple * 0.45;
            oy = circle ? v * breathing + ripple : v * warp + ripple;
          }
          // Reserve the centre window for the third hover treatment.
          const distanceFromCenter = circle
            ? Math.hypot(ox, oy)
            : (ox ** 8 + oy ** 8) ** 0.125;
          const spread =
            mode === "center"
              ? (0.7 + 0.3 * Math.min(1, distanceFromCenter)) /
                Math.max(distanceFromCenter, 0.0001)
              : 1;
          const extent =
            mode === "caption"
              ? box.width * (circle ? 0.45 : 0.476)
              : shape === "freeform"
                ? box.width * 0.445
                : radius;
          const x0 = cx + extent * ox * spread;
          const y0 = cy + radius * oy * spread;
          const x1 = rect.left + tile.gridX * rect.width;
          const y1 = rect.top + tile.gridY * rect.height;
          // Each result travels directly to its cell beside the area total.
          const arc = 4 * t * (1 - t);
          const px = x0 + (x1 - x0) * t + arc * (x1 - cx) * 0.14;
          const py = y0 + (y1 - y0) * t - arc * radius * 0.23;
          if (inspecting) {
            const score = pointer
              ? (pointer.x - px) ** 2 + (pointer.y - py) ** 2
              : Math.abs(ordinal - focusIndex!);
            if (score < best) {
              best = score;
              nearest = {
                slug: group.slug,
                slot: tile.slot,
                name: group.name,
                color: group.color,
                x: px - box.left,
                y: py - box.top,
              };
            }
          }
          ordinal++;
          const restSize =
            radius *
            (shape === "freeform"
              ? 0.013 + 0.046 * depth ** 3
              : 0.018 + 0.027 * depth);
          const size =
            restSize * (1 - t) + (rect.width / group.cols) * 0.67 * t + arc * 3;
          drawing.globalAlpha = Math.min(
            1,
            0.32 + 0.68 * depth + t + arc * 0.42,
          );
          drawing.fillStyle = t > 0.97 ? "white" : group.color;
          drawing.beginPath();
          if (circle) drawing.arc(px, py, size * 0.53, 0, 2 * Math.PI);
          else
            drawing.roundRect(
              px - size * 0.5,
              py - size * 0.6,
              size,
              size * 1.2,
              size * 0.21,
            );
          drawing.fill();
          if (shape === "freeform" && size > 9 && t < 0.25) {
            drawing.fillStyle = "rgb(255 255 255 / .8)";
            drawing.fillRect(
              px - size * 0.31,
              py - size * 0.08,
              size * 0.62,
              1,
            );
            drawing.fillStyle = group.color;
          }
        }
      }
      // A stream can pass a different row on its way to a lower tile.
      // Keep names and result counts clear even while scrolling slowly.
      if (flying) {
        for (const { target, title, grid } of groups) {
          const rect = target.getBoundingClientRect();
          if (rect.top > h || rect.bottom < 0) continue;
          const top = title.getBoundingClientRect().top - 5;
          const landing = grid.getBoundingClientRect();
          drawing.clearRect(rect.left, top, rect.width, landing.top - top);
          drawing.clearRect(
            rect.left,
            landing.top,
            landing.left - rect.left,
            landing.height,
          );
        }
      }
      if (nearest) {
        const { x, y, color } = nearest;
        const px = x + box.left,
          py = y + box.top;
        if (x >= 0 && x <= box.width && y >= 0 && y <= plotHeight) {
          drawing.globalAlpha = 1;
          drawing.fillStyle = color;
          drawing.strokeStyle = "white";
          drawing.lineWidth = 3;
          drawing.beginPath();
          if (circle) drawing.arc(px, py, 11, 0, Math.PI * 2);
          else drawing.roundRect(px - 10, py - 12, 20, 24, 4);
          drawing.fill();
          drawing.stroke();
          if (mode !== "expand" || expanded || focusIndex !== null)
            setPreview(nearest);
        }
      }
      if (!still && (!inspecting || flying)) requestDraw();
      else last = 0;
    };
    const observer = new ResizeObserver(requestDraw);
    observer.observe(origin);
    observer.observe(document.body);
    motion.addEventListener("change", requestDraw);
    origin.addEventListener("pointermove", selectAt);
    origin.addEventListener("pointerdown", selectAt);
    origin.addEventListener("pointerleave", leave);
    origin.addEventListener("focus", focus);
    origin.addEventListener("blur", blur);
    window.addEventListener("keydown", key);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", requestDraw);
    onScroll();
    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
      observer.disconnect();
      origin.removeEventListener("pointermove", selectAt);
      origin.removeEventListener("pointerdown", selectAt);
      origin.removeEventListener("pointerleave", leave);
      origin.removeEventListener("focus", focus);
      origin.removeEventListener("blur", blur);
      window.removeEventListener("keydown", key);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", requestDraw);
      motion.removeEventListener("change", requestDraw);
    };
  }, [areas, total, circle, mode, shape]);
  return (
    <div
      ref={host}
      className={styles.graphic}
      data-shape={shape}
      data-mode={mode}
      tabIndex={0}
      role="group"
      aria-label="Explore result headlines with the left and right arrow keys. Click a result to keep its preview open. Escape closes it."
    >
      <canvas
        ref={canvas}
        className={styles.particles}
        role="img"
        aria-label={`${total} Secretariat results. Each ${circle ? "circle" : "tile"} represents one result, coloured by the area of work it belongs to below.`}
      />
      <div aria-live="polite" className={styles.preview}>
        {preview ? (
          <div
            key={mode === "expand" ? `${preview.slug}-${preview.slot}` : mode}
            className={styles.previewCard}
            style={
              {
                "--area": preview.color,
                "--px": preview.x + "px",
                "--py": preview.y + "px",
                "--title-lines": lines?.title,
                "--text-lines": lines?.text,
              } as React.CSSProperties
            }
          >
            {text ? (
              <a
                href={withBasePath(
                  `/secretariat/results/?result=${encodeURIComponent(text.id)}`,
                )}
                className={`${card.featured} ${styles.previewLink}`}
              >
                <span className={styles.areaName}>{preview.name}</span>
                <span className={`${card.title} ${styles.previewTitle}`}>
                  {text.headline}
                </span>
                {mode !== "caption" && (text.value || text.detail) && (
                  <span className={`${card.fact} ${styles.previewFact}`}>
                    {text.period && <small>{text.period}</small>}
                    {text.value && (
                      <strong className={styles.previewValue}>
                        {text.value}
                      </strong>
                    )}
                    {text.detail && (
                      <span
                        className={`${card.statement} ${styles.previewText}`}
                      >
                        {text.detail}
                      </span>
                    )}
                  </span>
                )}
                <span
                  className={`${card.featuredAction} ${styles.previewAction}`}
                >
                  See result <ArrowRight size={14} aria-hidden />
                </span>
              </a>
            ) : (
              // The texts are still loading (only before the first idle
              // moment after the page load).
              <span className={`${card.featured} ${styles.previewLink}`}>
                <span className={styles.areaName}>{preview.name}</span>
                <span className={`${card.title} ${styles.previewTitle}`}>
                  Loading…
                </span>
              </span>
            )}
            {mode === "expand" && (
              <button
                type="button"
                className={styles.closePreview}
                aria-label="Close result preview"
                onClick={() => dismiss.current()}
              >
                <X size={15} />
              </button>
            )}
          </div>
        ) : (
          mode !== "expand" && (
            <span className={styles.hint}>
              Hover or tap a {circle ? "circle" : "tile"} to explore a result
            </span>
          )
        )}
      </div>
    </div>
  );
}
