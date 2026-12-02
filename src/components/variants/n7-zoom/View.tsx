"use client";

import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { VariantProps } from "../types";
import {
  buildTree,
  crumbLabel,
  measureTree,
  nodeLabels,
  onlyChild,
  peaceArea,
  peekResults,
  resolvePath,
  unmatchedChildren,
  type LabelMode,
  type Measure,
  type Shown,
  type SizeBy,
  type ZoomNode,
} from "./model";
import { PillToggle, SortMenu } from "@/components/look";
import { SentenceFilter, useSentenceFilter } from "../shared/sentence";
import { ResultsLevel } from "./ResultsLevel";
import { FigureText, keyFigure, ResultLine } from "./Tiles";
import {
  allSecretariatMoney,
  formatMoney,
  moneyScope,
  moneySplit,
  MoneySplitBar,
  resultsScopeNote,
  selectionMoney,
} from "../shared/money";
import {
  readZoomOptions,
  readZoomPath,
  writeZoomOptions,
  writeZoomPath,
} from "./url-state";
import { findPlacement, layoutLevel, TileLevel } from "./TileLevel";
import type { Rect } from "./treemap";
import styles from "./zoom.module.css";

/** Smallest tile, in square pixels, before it is folded into "More". */
const minTileArea = 104 * 72;
const mobileBelow = 640;

type Anim = { other: string[]; rect: Rect; dir: "in" | "out"; id: number };

/** Room for the site header and the sticky controls above the map. */
function canvasHeight() {
  return Math.round(Math.min(820, Math.max(440, window.innerHeight - 215)));
}

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function Peek({
  shown,
  rect,
  width,
  height,
  match,
  measure,
  labels,
  sizeBy,
  edition,
}: {
  shown: Shown;
  rect: Rect;
  width: number;
  height: number;
  match: Set<string> | null;
  measure: Measure;
  labels: LabelMode;
  sizeBy: SizeBy;
  edition: number;
}) {
  const node = shown.node;
  const peek = peekResults(node, match, measure, 2);
  const [main, secondary] = nodeLabels(node, labels);
  const [figure, words] = keyFigure(shown, sizeBy, match !== null, edition);
  const boxWidth = 320;
  // Beside the tile, so it covers no neighbour; inside a very wide tile, in
  // its top corner (the words of photo tiles are at the bottom).
  const right = rect.x + rect.w + 12;
  const left = rect.x - boxWidth - 12;
  const x =
    right + boxWidth <= width
      ? right
      : left >= 0
        ? left
        : Math.min(rect.x + rect.w - boxWidth - 12, width - boxWidth - 8);
  const inside = right + boxWidth > width && left < 0;
  const y = Math.max(8, Math.min(inside ? rect.y + 12 : rect.y, height - 260));
  const fullName =
    node.kind === "unit" && node.unit?.subprogrammeId
      ? node.unit.entity.name
      : null;
  return (
    <div
      role="tooltip"
      className={styles.peek}
      style={
        {
          left: x,
          top: y,
          width: boxWidth,
          ...node.area?.style,
        } as CSSProperties
      }
    >
      <p className={styles.peekTitle}>{main}</p>
      {(secondary || fullName) && (
        <p className={styles.peekMeta}>{fullName ?? secondary}</p>
      )}
      <p className={styles.peekFigure}>
        {figure && (
          <strong>
            <FigureText text={figure} />
          </strong>
        )}{" "}
        {words}
      </p>
      {sizeBy !== "results" &&
        node.money &&
        (match === null || node.kind === "unit") && (
          <p className={styles.peekMeta}>{moneySplit(node.money)}</p>
        )}
      {peek.length > 0 && (
        <ul className={styles.peekResults}>
          {peek.map((result) => (
            <li key={result.id}>
              <span
                aria-hidden="true"
                className={
                  result.kind === "performance"
                    ? styles.dotAchieved
                    : styles.dotPlanned
                }
              />
              <ResultLine result={result} />
            </li>
          ))}
        </ul>
      )}
      {node.kind === "more" && (
        <p className={styles.peekMeta}>
          {node.children
            .slice(0, 5)
            .map((child) => nodeLabels(child, labels)[0])
            .join(" · ")}
          {node.children.length > 5 ? " …" : ""}
        </p>
      )}
      {node.kind === "area" && node.area?.photo && (
        <p className={styles.peekCredit}>
          Photo:{" "}
          {[node.area.photo.placeAndDate, node.area.photo.credit]
            .filter(Boolean)
            .join(" · ")}
        </p>
      )}
      <p className={styles.peekHint}>Click or press Enter to zoom in</p>
    </div>
  );
}

export default function View({
  results,
  filterOptions,
  context,
  budget,
  mandates,
  edition,
}: VariantProps) {
  const root = useMemo(
    () => buildTree(results, context, budget),
    [results, context, budget],
  );
  const allMoney = useMemo(() => allSecretariatMoney(budget), [budget]);
  const [sizeBy, setSizeBy] = useState<SizeBy>("results");
  const [labels, setLabels] = useState<LabelMode>("names");
  const filter = useSentenceFilter({
    results,
    filterOptions,
    context,
    edition,
  });
  // Tiles are sized and dimmed by the results that fit the sentence.
  const match = useMemo(
    () =>
      filter.isSet ? new Set(filter.matches.map((result) => result.id)) : null,
    [filter.isSet, filter.matches],
  );
  const measure = useMemo(
    () => measureTree(root, sizeBy, match),
    [root, sizeBy, match],
  );

  // Canvas size: the full content width, about three quarters of the screen.
  const frame = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  useLayoutEffect(() => {
    const element = frame.current!;
    const update = () => {
      const w = element.clientWidth;
      const h = canvasHeight();
      setSize((old) => (old && old.w === w && old.h === h ? old : { w, h }));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
    };
  }, []);
  const list = size ? size.w < mobileBelow : false;
  const minShare = size && !list ? minTileArea / (size.w * size.h) : 0;

  const [pathIds, setPathIds] = useState<string[]>(["root"]);
  const [anim, setAnim] = useState<Anim | null>(null);
  const [peek, setPeek] = useState<{ shown: Shown; rect: Rect } | null>(null);
  const pendingFocus = useRef<string | null>(null);
  const animCount = useRef(0);
  const controls = useRef<HTMLDivElement>(null);
  // The sticky controls set --sentence-sticky-offset (header plus their
  // height), as the sticky sentence band does in the other views.
  useLayoutEffect(() => {
    const element = controls.current!;
    const root = document.documentElement.style;
    const update = () =>
      root.setProperty(
        "--sentence-sticky-offset",
        `calc(var(--site-header-height, 0px) + ${Math.round(element.offsetHeight)}px)`,
      );
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => {
      observer.disconnect();
      root.removeProperty("--sentence-sticky-offset");
    };
  }, []);
  const nodes = resolvePath(root, pathIds, measure, minShare);
  const ids = nodes.map((node) => node.id);
  const current = nodes[nodes.length - 1];

  // After a zoom, no peek until the pointer moves: the pointer may rest
  // over a new tile that the reader did not point at.
  const peekArmed = useRef(true);
  useEffect(() => {
    const arm = () => {
      peekArmed.current = true;
    };
    window.addEventListener("pointermove", arm, { passive: true });
    return () => window.removeEventListener("pointermove", arm);
  }, []);

  const zoomIn = (shown: Shown, rect: Rect) => {
    peekArmed.current = false;
    setPeek(null);
    pendingFocus.current = "first";
    if (size && !list && !prefersReducedMotion())
      setAnim({ other: ids, rect, dir: "in", id: ++animCount.current });
    // Skip steps with a single choice (Disarmament → its one office).
    const path = [...ids, shown.node.id];
    for (
      let next = onlyChild(shown.node, measure);
      next;
      next = onlyChild(next, measure)
    )
      path.push(next.id);
    setPathIds(path);
    writeZoomPath(path);
  };

  const zoomOut = (target: number) => {
    if (target < 0 || target >= ids.length - 1) return;
    // Also skip back over steps with a single choice.
    let depth = target;
    while (depth > 0 && onlyChild(nodes[depth], measure)) depth--;
    peekArmed.current = false;
    setPeek(null);
    const childId = ids[depth + 1];
    pendingFocus.current = childId;
    if (size && !list && !prefersReducedMotion()) {
      const tile = findPlacement(
        layoutLevel(nodes[depth], measure, minShare, size.w, size.h),
        childId,
      );
      if (tile)
        setAnim({
          other: ids,
          rect: tile,
          dir: "out",
          id: ++animCount.current,
        });
    }
    setPathIds(ids.slice(0, depth + 1));
    writeZoomPath(ids.slice(0, depth + 1));
  };

  // The zoom path, size and labels live in the URL: read them at start and
  // on Back/Forward.
  useEffect(() => {
    const read = () => {
      setAnim(null);
      setPeek(null);
      setPathIds(readZoomPath());
      const options = readZoomOptions();
      setSizeBy(options.sizeBy);
      setLabels(options.labels);
    };
    read();
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, []);

  // Toggles keep the map where it is on screen (no jump).
  const anchor = useRef<number | null>(null);
  function rememberPlace() {
    anchor.current = frame.current?.getBoundingClientRect().top ?? null;
  }
  useLayoutEffect(() => {
    const before = anchor.current;
    anchor.current = null;
    const element = frame.current;
    if (before === null || !element) return;
    window.scrollBy(0, element.getBoundingClientRect().top - before);
  }, [sizeBy, labels]);

  // Escape zooms out, unless a dialog (result panel) is open: listen in the
  // capture phase on window, before the dialog closes itself.
  const escape = useRef<(() => void) | null>(null);
  useEffect(() => {
    escape.current = ids.length < 2 ? null : () => zoomOut(ids.length - 2);
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !escape.current) return;
      if (document.querySelector('[role="dialog"]')) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select")) return;
      escape.current();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  // Zoom animation: the clicked tile grows into the next level (in), or the
  // level shrinks back into its tile (out).
  const topLayer = useRef<HTMLDivElement>(null);
  const underLayer = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!anim || !size) return;
    const top = topLayer.current;
    const under = underLayer.current;
    if (!top || !under) return;
    const { x, y, w, h } = anim.rect;
    const tile = `inset(${y}px ${size.w - x - w}px ${size.h - y - h}px ${x}px round 14px)`;
    const full = "inset(0px 0px 0px 0px round 16px)";
    const origin = `${x + w / 2}px ${y + h / 2}px`;
    under.style.transformOrigin = origin;
    const timing: KeyframeAnimationOptions = {
      duration: 400,
      easing: "cubic-bezier(0.22, 0.8, 0.24, 1)",
      fill: "both",
    };
    const grow = [{ clipPath: tile }, { clipPath: full }];
    const back = [
      { transform: "scale(1)", opacity: 1, filter: "blur(0px)" },
      { transform: "scale(1.12)", opacity: 0.25, filter: "blur(2px)" },
    ];
    const inn = anim.dir === "in";
    const animations = [
      top.animate(inn ? grow : grow.toReversed(), timing),
      under.animate(inn ? back : back.toReversed(), timing),
    ];
    const content = top.firstElementChild;
    if (content)
      animations.push(
        content.animate(
          inn
            ? [{ opacity: 0 }, { opacity: 0, offset: 0.3 }, { opacity: 1 }]
            : [{ opacity: 1 }, { opacity: 0, offset: 0.5 }, { opacity: 0 }],
          timing,
        ),
      );
    animations[0].onfinish = () =>
      setAnim((old) => (old?.id === anim.id ? null : old));
    return () => animations.forEach((animation) => animation.cancel());
  }, [anim, size]);

  // Focus: the first tile after zooming in, the tile we came from after out.
  const pathKey = ids.join(">");
  useEffect(() => {
    const target = pendingFocus.current;
    if (!target) return;
    pendingFocus.current = null;
    const container = frame.current;
    if (!container) return;
    const layer = container.querySelector<HTMLElement>("[data-layer=current]");
    if (!layer) return;
    const element =
      target === "first"
        ? (layer.querySelector<HTMLElement>("[data-level-heading]") ??
          layer.querySelector<HTMLElement>("[data-tile-id]"))
        : layer.querySelector<HTMLElement>(
            `[data-tile-id="${CSS.escape(target)}"]`,
          );
    element?.focus({ preventScroll: true });
    // The top of the map must not lie under the sticky controls.
    const bar = controls.current;
    if (!bar) return;
    const stuckBottom =
      parseFloat(getComputedStyle(bar).top) + bar.offsetHeight + 8;
    const top = container.getBoundingClientRect().top;
    if (top < stuckBottom)
      window.scrollBy({
        top: top - stuckBottom,
        behavior: prefersReducedMotion() ? "auto" : "smooth",
      });
  }, [pathKey]);

  const officeOf = (unit: ZoomNode) =>
    root.children
      .flatMap((area) => area.children)
      .find((office) => office.children.includes(unit));

  const renderLevel = (levelNodes: ZoomNode[]) => {
    if (!size) return null;
    const node = levelNodes[levelNodes.length - 1];
    if (node.kind === "unit")
      return (
        <ResultsLevel
          node={node}
          match={match}
          labels={labels}
          list={list}
          grow={!list && !anim}
          office={
            nodes.at(-2)?.kind === "office" ? nodes.at(-2) : officeOf(node)
          }
          edition={edition}
          budget={budget}
          mandates={mandates}
          context={context}
        />
      );
    return (
      <TileLevel
        node={node}
        measure={measure}
        match={match}
        sizeBy={sizeBy}
        labels={labels}
        edition={edition}
        width={size.w}
        height={size.h}
        minShare={minShare}
        list={list}
        onZoom={zoomIn}
        onPeek={(shown, rect) =>
          setPeek(shown && rect && peekArmed.current ? { shown, rect } : null)
        }
      />
    );
  };

  const layer = (levelNodes: ZoomNode[], role: "current" | "under" | "top") => {
    const node = levelNodes[levelNodes.length - 1];
    const levelKey = levelNodes.map((entry) => entry.id).join(">");
    // While zooming in, the old level lies under; while zooming out, the
    // destination lies under and the old level shrinks on top.
    const passive =
      role === "under"
        ? anim?.dir === "in"
        : role === "top" && anim?.dir === "out";
    return (
      <div
        key={levelKey}
        ref={role === "under" ? underLayer : topLayer}
        data-layer={passive ? undefined : "current"}
        inert={passive}
        className={cn(
          styles.layer,
          node.kind === "root" ? styles.layerRoot : styles.layerArea,
          (list || (grow && role === "current")) && styles.layerList,
        )}
        style={node.area?.style}
      >
        <div className={styles.layerContent}>{renderLevel(levelNodes)}</div>
      </div>
    );
  };

  // A programme's results grow with the page: no scroll box inside the map.
  const grow = !list && !anim && current.kind === "unit";
  let layers;
  if (anim && !list) {
    const other = resolvePath(root, anim.other, measure, minShare);
    layers =
      anim.dir === "in"
        ? [layer(other, "under"), layer(nodes, "top")]
        : [layer(nodes, "under"), layer(other, "top")];
  } else layers = [layer(nodes, "current")];

  const area = current.area;
  const depth = nodes.length - 1;
  const year = edition - 2;
  const peace =
    nodes.some((node) => node.area?.name === peaceArea) ||
    current.kind === "root";
  const legend =
    sizeBy === "results"
      ? `Tile area: number of ${match ? "matching " : ""}results, achieved in ${year} and planned for ${edition}.${depth > 0 ? " Shades separate the offices." : ""}`
      : `Tile area: ${sizeBy === "money" ? `${year} expenditure from all funding sources (regular budget, other assessed, voluntary)` : `${year} expenditure from the regular budget only`}${match ? ", of programmes with matching results (where spending is reported only for a whole office, the whole office counts)" : ""}.${peace ? " Peacekeeping operations have their own budget and are not included." : ""}${sizeBy === "money" ? " Swiss francs (ITC) are shown as printed and sized at par." : ""}${depth > 0 ? " Darker: more money per result." : ""}`;
  const unmatched = unmatchedChildren(current, measure);
  // Root, area and office levels: the money of the level, its scope (C1)
  // and its funding split. Under a filter, the root and an area count the
  // programmes with matching results (the shared money rule); an office
  // shows its whole line, and says so.
  const levelMoney =
    current.kind === "office"
      ? current.money
      : current.kind === "area" || current.kind === "root"
        ? match
          ? selectionMoney({
              budget,
              results: current.results.filter((result) => match.has(result.id)),
              universe: current.results,
              filtered: true,
            })
          : current.money
        : null;
  const levelScope =
    current.kind === "root"
      ? match
        ? moneyScope.matching
        : moneyScope.results
      : current.kind === "office"
        ? `Spent by the office in ${year}`
        : match
          ? `Spent by its programmes with matching results in ${year}`
          : `Spent by its offices with results in ${year}`;

  const toggles = current.kind !== "unit" && (
    <div className={styles.toggles}>
      <span className={styles.toggleLabel} aria-hidden="true">
        Size
      </span>
      <PillToggle
        label="Size tiles by"
        value={sizeBy}
        onChange={(value) => {
          rememberPlace();
          setSizeBy(value);
          writeZoomOptions({ sizeBy: value });
        }}
        options={[
          { value: "results", label: "Results" },
          { value: "money", label: "All funds" },
          { value: "regular", label: "Regular budget" },
        ]}
      />
      {!list && (
        // One toggle per row (E2): the names choice is a small text menu.
        <SortMenu
          className={styles.labelsToggle}
          label="Tile labels"
          lead="Labels:"
          value={labels}
          onChange={(value) => {
            rememberPlace();
            setLabels(value);
            writeZoomOptions({ labels: value });
          }}
          options={[
            { value: "names", label: "full names" },
            { value: "acronyms", label: "acronyms" },
          ]}
        />
      )}
    </div>
  );

  return (
    <section
      aria-label="Zoom map of the Secretariat"
      className={styles.view}
      style={area?.style}
    >
      {/* Sticky: the sentence and one row with the path and the size
          toggle. The legend scrolls with the page. */}
      <div ref={controls} className={styles.controls}>
        <SentenceFilter
          filter={filter}
          variant="compact"
          className={styles.sentenceBar}
        />
        <div className={styles.toolbar}>
          <nav aria-label="Zoom level" className={styles.crumbs}>
            {depth > 0 && (
              <button
                type="button"
                className={styles.back}
                onClick={() => zoomOut(depth - 1)}
                aria-label="Zoom out (Escape)"
                title="Zoom out (Escape)"
              >
                <ArrowLeft aria-hidden="true" className="size-4" />
              </button>
            )}
            <ol>
              {nodes.map((node, index) => {
                const label = crumbLabel(node, labels, index === depth);
                const full =
                  index === 0
                    ? "All priority areas"
                    : nodeLabels(node, labels)[0];
                return (
                  <li key={node.id}>
                    {index > 0 && (
                      <ChevronRight
                        aria-hidden="true"
                        className="size-3.5 shrink-0 text-muted-foreground"
                      />
                    )}
                    {index === depth ? (
                      <span
                        aria-current="location"
                        className={styles.crumbNow}
                        title={full === label ? undefined : full}
                      >
                        {label}
                      </span>
                    ) : (
                      <button
                        type="button"
                        className={styles.crumb}
                        onClick={() => zoomOut(index)}
                        title={full === label ? undefined : full}
                      >
                        {label}
                      </button>
                    )}
                  </li>
                );
              })}
            </ol>
          </nav>
          {!list && toggles}
        </div>
      </div>
      <div className={styles.below}>
        {levelMoney && (
          <div className={styles.levelMoney}>
            <p>
              {levelScope}:{" "}
              <strong>
                <FigureText
                  text={formatMoney(levelMoney.usd, levelMoney.chf)}
                />
              </strong>
              , all funding sources
              {current.kind === "office" && match
                ? ". The whole office, not only the programmes with matching results."
                : "."}
              {current.kind === "root" && allMoney && (
                <span className={styles.levelNote}>
                  {" "}
                  {resultsScopeNote(allMoney)}
                </span>
              )}
            </p>
            <MoneySplitBar money={levelMoney} />
          </div>
        )}
        {list && toggles}
        <p className={styles.legend}>
          {current.kind === "unit"
            ? "Select a result to read it in full."
            : legend}
          {current.kind !== "unit" && !list && (
            <span className={styles.legendNote}>
              {" "}
              Striped corner: tile kept at a minimum size.
            </span>
          )}
        </p>
      </div>
      <div
        ref={frame}
        className={cn(styles.frame, (list || grow) && styles.frameList)}
        style={size && !list && !grow ? { height: size.h } : undefined}
      >
        <div className={styles.canvas}>{layers}</div>
        {peek && size && !anim && !list && (
          <Peek
            shown={peek.shown}
            rect={peek.rect}
            width={size.w}
            height={size.h}
            match={match}
            measure={measure}
            labels={labels}
            sizeBy={sizeBy}
            edition={edition}
          />
        )}
      </div>
      {unmatched.length > 0 && current.kind !== "unit" && (
        <p className={styles.unmatched}>
          No matching results:{" "}
          {unmatched.map((node) => nodeLabels(node, labels)[0]).join(" · ")}
        </p>
      )}
    </section>
  );
}
