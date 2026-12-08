"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { withBasePath } from "@/lib/paths";
import type { UninfoAnnualExpenditure, UninfoManifest } from "@/lib/uninfo";
import {
  fitBox,
  projectWorld,
  withAspect,
  worldView,
  type WorldMap,
} from "./geo";
import {
  money,
  noFrameworkColor,
  noSpendColor,
  regionFrames,
  spendBins,
  spendColor,
  spendingOf,
  type Region,
} from "./data";
import styles from "./country-teams.module.css";

/** Choropleth of the country teams: shade is 2025 spending, stripes mark a
 * shared framework, a ring marks indicator results on this page. Pointer
 * only; the country search and lists give the same choices by keyboard. */
export function CountryMap({
  manifest,
  annual,
  withResults,
  selected,
  region,
  aspect,
  onSelect,
}: {
  manifest: UninfoManifest;
  annual: UninfoAnnualExpenditure;
  /** Countries with indicators on this page (rings). Undefined in the Entry
   * point view, which has no indicators. */
  withResults?: Set<string>;
  selected?: string;
  region: Region | null;
  /** Width / height of the map (wider on desktop, 4:3 on phones). */
  aspect: number;
  onSelect: (code: string) => void;
}) {
  const [map, setMap] = useState<WorldMap>();
  const [failed, setFailed] = useState(false);
  const [hover, setHover] = useState<{
    code: string;
    x: number;
    y: number;
    width: number;
  }>();
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const request = new AbortController();
    fetch(withBasePath("/data/world-map.geojson"), { signal: request.signal })
      .then((response) => {
        if (!response.ok) throw new Error("Could not load the basemap");
        return response.json() as Promise<WorldMap>;
      })
      .then(setMap)
      .catch((error) => {
        if (request.signal.aborted) return;
        console.error(error);
        setFailed(true);
      });
    return () => request.abort();
  }, []);

  const centre = region ? regionFrames[region].centre : 0;
  const shapes = useMemo(
    () => (map ? projectWorld(map, centre) : []),
    [map, centre],
  );
  // The SVG frame has a fixed view box; zooming moves one group inside it.
  const frame = withAspect(worldView, aspect);
  const view = region
    ? fitBox(regionFrames[region].box, centre, aspect)
    : frame;
  const scale = frame.width / view.width;

  const spending = useMemo(() => {
    const result = new Map<string, ReturnType<typeof spendingOf>>();
    for (const code of Object.keys(manifest.countries))
      result.set(code, spendingOf(code, annual));
    return result;
  }, [manifest, annual]);

  const selectedCodes = new Set(
    selected ? (spending.get(selected)?.shared?.codes ?? [selected]) : [],
  );

  if (!map)
    return (
      <div
        className="grid place-items-center rounded-[var(--radius-card)] bg-white/60"
        style={{ aspectRatio: aspect }}
        role={failed ? "alert" : "status"}
      >
        <p className="text-sm text-muted-foreground">
          {failed
            ? "The map could not be loaded. Use the country search."
            : "Loading map…"}
        </p>
      </div>
    );

  const hovered = hover && manifest.countries[hover.code];
  const hoverSpend = hover && spending.get(hover.code);
  const small = shapes.filter(
    (shape) => manifest.countries[shape.iso3] && shape.size * scale < 9,
  );

  return (
    <div
      ref={box}
      className="relative"
      data-testid="uninfo-map"
      onPointerLeave={() => setHover(undefined)}
    >
      <svg
        viewBox={`${frame.x} ${frame.y} ${frame.width} ${frame.height}`}
        className="block h-auto w-full"
        role="img"
        aria-label={`Map of ${Object.keys(manifest.countries).length} countries and territories with a UN country-team framework, shaded by expenditure reported for ${annual.year}${region ? `, zoomed to ${region}` : ""}. Use the country search to choose a country.`}
        onPointerMove={(event) => {
          const target = (event.target as Element).closest("[data-iso]");
          const code = target?.getAttribute("data-iso");
          const rect = box.current?.getBoundingClientRect();
          if (!code || !rect || !manifest.countries[code]) {
            setHover(undefined);
            return;
          }
          setHover({
            code,
            x: event.clientX - rect.left,
            y: event.clientY - rect.top,
            width: rect.width,
          });
        }}
        onClick={(event) => {
          const code = (event.target as Element)
            .closest("[data-iso]")
            ?.getAttribute("data-iso");
          if (code && manifest.countries[code]) onSelect(code);
        }}
      >
        <defs>
          {spendBins.map((bin, index) => (
            <pattern
              key={bin.color}
              id={`ct-shared-${index}`}
              patternUnits="userSpaceOnUse"
              width="2.4"
              height="2.4"
              patternTransform="rotate(45)"
            >
              <rect width="2.4" height="2.4" fill={bin.color} />
              <rect width="0.9" height="2.4" fill="white" fillOpacity="0.75" />
            </pattern>
          ))}
        </defs>
        <g
          className={styles.zoom}
          style={
            {
              transform: `translate(${frame.x - view.x * scale}px, ${frame.y - view.y * scale}px) scale(${scale})`,
            } as CSSProperties
          }
        >
          {shapes.map((shape, index) => {
            const framework = manifest.countries[shape.iso3];
            const spend = spending.get(shape.iso3);
            const binIndex =
              spend?.amount != null
                ? spendBins.findIndex((bin) => spend.amount! < bin.below)
                : -1;
            const fill = !framework
              ? noFrameworkColor
              : spend?.shared && binIndex >= 0
                ? `url(#ct-shared-${binIndex})`
                : spendColor(spend?.amount ?? null);
            return (
              <path
                key={index}
                d={shape.path}
                data-iso={shape.iso3}
                fill={fill}
                className={framework ? styles.country : styles.land}
                data-selected={selectedCodes.has(shape.iso3) || undefined}
                data-hover={hover?.code === shape.iso3 || undefined}
              />
            );
          })}
          {small.map((shape, index) => (
            <circle
              key={`dot-${index}`}
              cx={shape.centre[0]}
              cy={shape.centre[1]}
              r={3.4 / scale}
              data-iso={shape.iso3}
              fill={spendColor(spending.get(shape.iso3)?.amount ?? null)}
              className={styles.dot}
              data-selected={selectedCodes.has(shape.iso3) || undefined}
            />
          ))}
          {/* The selected country (and the rest of a shared plan): a white
              halo under an ink outline, readable on every shade. */}
          {shapes
            .filter((shape) => selectedCodes.has(shape.iso3))
            .map((shape, index) => (
              <g key={`selected-${index}`} className={styles.selection}>
                {shape.size * scale < 9 ? (
                  <circle
                    cx={shape.centre[0]}
                    cy={shape.centre[1]}
                    r={7 / scale}
                  />
                ) : (
                  <path d={shape.path} />
                )}
              </g>
            ))}
          {shapes
            .filter((shape) => withResults?.has(shape.iso3))
            .map((shape, index) => (
              <circle
                key={`ring-${index}`}
                cx={shape.centre[0]}
                cy={shape.centre[1]}
                r={(shape.size * scale < 9 ? 5.6 : 4.4) / scale}
                data-iso={shape.iso3}
                className={styles.ring}
              />
            ))}
        </g>
      </svg>
      {hover && hovered && (
        <div
          role="presentation"
          className={styles.tooltip}
          style={{
            left: Math.min(Math.max(hover.x, 110), hover.width - 110),
            top: hover.y,
          }}
        >
          <p className="font-semibold">{hovered.name}</p>
          <p className="mt-0.5 text-muted-foreground">
            {hoverSpend?.amount != null ? (
              <>
                <span className="font-semibold text-foreground tabular-nums">
                  {money(hoverSpend.amount)}
                </span>{" "}
                expenditure in {annual.year}
                {hoverSpend.shared && (
                  <>
                    <br />
                    shared by {hoverSpend.shared.label}
                  </>
                )}
              </>
            ) : (
              `No ${annual.year} expenditure reported`
            )}
          </p>
          {withResults && (
            <p className="mt-1 font-medium">
              {withResults.has(hover.code)
                ? "Indicators on this page"
                : "Plan and expenditure only; no indicators here yet"}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/** Key of the map colours. */
export function MapLegend({
  year,
  indicators = true,
}: {
  year: number;
  /** Show the key for the indicator rings (Full detail only). */
  indicators?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-xs text-muted-foreground">
      <div className="flex items-center gap-2">
        <span className="font-medium text-foreground">
          Expenditure in {year}
        </span>
        <span className="flex overflow-hidden rounded-full">
          {spendBins.map((bin) => (
            <span
              key={bin.color}
              className="h-2.5 w-7 sm:w-9"
              style={{ background: bin.color }}
              title={bin.label}
            />
          ))}
        </span>
        <span className="tabular-nums">$10M → $500M+</span>
      </div>
      <span className="flex items-center gap-1.5">
        <span
          aria-hidden="true"
          className="size-3 rounded-sm"
          style={{ background: noSpendColor }}
        />
        No {year} amount
      </span>
      <span className="flex items-center gap-1.5">
        <span
          aria-hidden="true"
          className="size-3 rounded-sm"
          style={{
            background:
              "repeating-linear-gradient(45deg, #6a889e 0 3px, #e3e9ed 3px 5px)",
          }}
        />
        Shared plan
      </span>
      {indicators && (
        <span className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="size-3 rounded-full border-[2.5px] border-[var(--data-ink)] bg-white"
          />
          Indicators on this page
        </span>
      )}
      <span className="flex items-center gap-1.5">
        <span
          aria-hidden="true"
          className="size-3 rounded-sm"
          style={{ background: noFrameworkColor }}
        />
        No plan
      </span>
    </div>
  );
}
