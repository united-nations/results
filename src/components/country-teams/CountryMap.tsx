"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { withBasePath } from "@/lib/paths";
import type { UninfoManifest } from "@/lib/uninfo";
import {
  fitBox,
  projectWorld,
  withAspect,
  worldView,
  type WorldMap,
} from "./geo";
import {
  frameworkColor,
  noFrameworkColor,
  planKind,
  planYears,
  regionFrames,
  sharedPlanOf,
  unName,
  type Region,
} from "./data";
import styles from "./country-teams.module.css";

/** Map of the countries and territories with a UN country team plan on UN
 * INFO: one colour, stripes mark a framework shared by several countries, a
 * ring marks indicator results on this page. No money (owner, 15 Dec 2026).
 * Pointer only; the country search gives the same choices by keyboard. */
export function CountryMap({
  manifest,
  withResults,
  selected,
  region,
  aspect,
  onSelect,
}: {
  manifest: UninfoManifest;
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

  const shared = useMemo(() => {
    const result = new Map<string, ReturnType<typeof sharedPlanOf>>();
    for (const code of Object.keys(manifest.countries))
      result.set(code, sharedPlanOf(code, manifest));
    return result;
  }, [manifest]);

  const selectedCodes = new Set(
    selected ? (shared.get(selected)?.codes ?? [selected]) : [],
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
  // A country that the team of another country covers, without a plan of
  // its own (Brunei Darussalam, Singapore): a note, nothing to open.
  const hoverCovered = hover && !hovered && manifest.covered?.[hover.code];
  const hoverShared = hover && shared.get(hover.code);
  const hoverPlan = hovered && manifest.plans[String(hovered.latest_plan_id)];
  // The tooltip shows on hover only, so the date is the reader's.
  const hoverEnded =
    hoverPlan?.end && hoverPlan.end < new Date().toISOString().slice(0, 10)
      ? hoverPlan.end.slice(0, 4)
      : null;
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
        aria-label={`Map of ${Object.keys(manifest.countries).length} countries and territories with a UN country team plan on UN INFO${region ? `, zoomed to ${region}` : ""}. Use the country search to choose a country.`}
        onPointerMove={(event) => {
          const target = (event.target as Element).closest("[data-iso]");
          const code = target?.getAttribute("data-iso");
          const rect = box.current?.getBoundingClientRect();
          if (
            !code ||
            !rect ||
            !(manifest.countries[code] || manifest.covered?.[code])
          ) {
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
          <pattern
            id="ct-shared"
            patternUnits="userSpaceOnUse"
            width="2.4"
            height="2.4"
            patternTransform="rotate(45)"
          >
            <rect width="2.4" height="2.4" fill={frameworkColor} />
            <rect width="0.9" height="2.4" fill="white" fillOpacity="0.75" />
          </pattern>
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
            const fill = !framework
              ? noFrameworkColor
              : shared.get(shape.iso3)
                ? "url(#ct-shared)"
                : frameworkColor;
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
              fill={frameworkColor}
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
      {hover && hoverCovered && (
        <div
          role="presentation"
          className={styles.tooltip}
          style={{
            left: Math.min(Math.max(hover.x, 110), hover.width - 110),
            top: hover.y,
          }}
        >
          <p className="font-semibold">{unName(hoverCovered.name)}</p>
          <p className="mt-0.5 text-muted-foreground">
            No plan of its own on UN INFO. The UN country team in{" "}
            {hoverCovered.covered_by
              .map((code) => manifest.countries[code]?.name ?? code)
              .join(" and ")}{" "}
            covers it.
          </p>
        </div>
      )}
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
          {hoverPlan && (
            <p className="mt-0.5 text-muted-foreground">
              {planKind(hoverPlan)} {planYears(hoverPlan)}
              {hoverEnded && (
                <>
                  <br />
                  The latest on UN INFO; it ended in {hoverEnded}
                </>
              )}
              {hoverShared && (
                <>
                  <br />
                  One framework for {hoverShared.codes.length} countries and
                  territories
                </>
              )}
            </p>
          )}
          {withResults && (
            <p className="mt-1 text-muted-foreground">
              {withResults.has(hover.code)
                ? "Indicators on this page"
                : "No indicators on this page yet"}
            </p>
          )}
          <p className="mt-1.5 font-medium text-[var(--link)]">
            Click to see its{" "}
            {hoverPlan ? planKind(hoverPlan) : "Cooperation Framework"}
          </p>
        </div>
      )}
    </div>
  );
}

/** Key of the map colours. The colour says only what the data says: the
 * country or territory has a plan on UN INFO (not whether it has a team). */
export function MapLegend({
  indicators = true,
}: {
  /** Show the key for the indicator rings (Full detail only). */
  indicators?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-xs text-muted-foreground">
      <span className="flex items-center gap-1.5">
        <span
          aria-hidden="true"
          className="size-3 rounded-sm"
          style={{ background: frameworkColor }}
        />
        UN country team plan on UN INFO
      </span>
      <span className="flex items-center gap-1.5">
        <span
          aria-hidden="true"
          className="size-3 rounded-sm"
          style={{
            background: `repeating-linear-gradient(45deg, ${frameworkColor} 0 3px, #e3e9ed 3px 5px)`,
          }}
        />
        Plan for several countries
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
        No plan on UN INFO
      </span>
    </div>
  );
}
