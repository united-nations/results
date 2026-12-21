"use client";

import { useState } from "react";
import { MapBoundaryDisclaimer } from "@/components/country-teams/MapBoundaryDisclaimer";
import type { Mission, MissionKind } from "@/lib/peacekeeping";
import { missionKinds } from "@/lib/peacekeeping";
import type { MapPoint, PeacekeepingMapData } from "@/lib/peacekeeping-map";
import styles from "./peacekeeping.module.css";

/** One point per mission, equal size (the map ranks nothing), the shape
 * the colour by Open UN's kind (mission, support office, service centre). The acronym label is the
 * target (UNIFIL and UNDOF sit 3 units apart). Each mark is a button
 * (Tab, Enter). Hidden on phones, where the cards stand alone. */
export function PeacekeepingMap({
  map,
  missions,
  selected,
  onOpen,
}: {
  map: PeacekeepingMapData;
  missions: Mission[];
  selected?: string;
  onOpen: (id: string) => void;
}) {
  const [hover, setHover] = useState<string | null>(null);
  const byId = new Map(missions.map((m) => [m.id, m]));
  const hovered = hover ? map.points.find((p) => p.id === hover) : undefined;
  return (
    <figure className={styles.mapFigure}>
      <div className={styles.mapFrame}>
        <svg
          viewBox={`0 0 ${map.width} ${map.height}`}
          className={styles.map}
          role="group"
          aria-label={`Map of ${map.points.length} peacekeeping missions, support offices and service centres. Each mark opens its results.`}
        >
          <path d={map.land} className={styles.mapLand} />
          {map.insets.map((inset) => (
            <g key={inset.id}>
              <clipPath id={`pk-inset-${inset.id}`}>
                <rect
                  x={inset.x}
                  y={inset.y}
                  width={inset.width}
                  height={inset.height}
                />
              </clipPath>
              <rect
                x={inset.x}
                y={inset.y}
                width={inset.width}
                height={inset.height}
                className={styles.mapInset}
              />
              <path
                d={inset.land}
                clipPath={`url(#pk-inset-${inset.id})`}
                className={styles.mapLand}
              />
              <text
                x={inset.x + 8}
                y={inset.y + 16}
                className={styles.mapInsetTitle}
              >
                {inset.title}
              </text>
            </g>
          ))}
          {map.points.map((p) => (
            <MapMark
              key={p.id}
              point={p}
              acronym={byId.get(p.id)?.acronym ?? p.id}
              name={byId.get(p.id)?.name ?? p.id}
              active={p.id === selected || p.id === hover}
              onOpen={() => onOpen(p.id)}
              onHover={(on) => setHover(on ? p.id : null)}
            />
          ))}
        </svg>
        <MapBoundaryDisclaimer />
        {hovered && (
          <MapTip point={hovered} mission={byId.get(hovered.id)} map={map} />
        )}
      </div>
      <figcaption className={styles.mapCaption}>
        {missionKinds.map((k) => (
          <span key={k.kind} className={styles.mapKey}>
            <svg viewBox="0 0 12 12" aria-hidden>
              <KindMark kind={k.kind} x={6} y={6} small />
            </svg>
            {k.single}
          </span>
        ))}
        <span>{map.placement.split(". ")[0]}.</span>
      </figcaption>
    </figure>
  );
}

/** About the width of an acronym label (13 px, semibold). */
const labelWidth = (text: string) => text.length * 9;

function MapMark({
  point: p,
  acronym,
  name,
  active,
  onOpen,
  onHover,
}: {
  point: MapPoint;
  acronym: string;
  name: string;
  active: boolean;
  onOpen: () => void;
  onHover: (on: boolean) => void;
}) {
  const lx = p.x + p.label.dx;
  const ly = p.y + p.label.dy;
  return (
    // A button in the SVG: Tab reaches it, Enter and Space open the
    // mission; focus shows the tip as hover does.
    <g
      id={`pk-mark-${p.id}`}
      role="button"
      tabIndex={0}
      aria-label={`${acronym}: ${name}, ${p.area}`}
      className={styles.mapMark}
      data-kind={p.kind}
      data-active={active || undefined}
      onClick={onOpen}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onOpen();
        }
      }}
      onPointerEnter={() => onHover(true)}
      onPointerLeave={() => onHover(false)}
      onFocus={() => onHover(true)}
      onBlur={() => onHover(false)}
    >
      {p.label.leader && (
        <line
          x1={p.x}
          y1={p.y}
          x2={lx + (p.label.anchor === "start" ? -3 : 3)}
          y2={ly - 4}
          className={styles.mapLeader}
        />
      )}
      <KindMark kind={p.kind} x={p.x} y={p.y} />
      <text
        x={lx}
        y={ly}
        dy="0.35em"
        textAnchor={p.label.anchor}
        className={styles.mapLabel}
      >
        {acronym}
      </text>
      {/* Invisible targets: the label box and a small circle at the dot,
          not one box over both (UNDOF's would cover UNIFIL). */}
      <rect
        x={p.label.anchor === "start" ? lx - 2 : lx - labelWidth(acronym) - 2}
        y={ly - 10}
        width={labelWidth(acronym) + 4}
        height={20}
        className={styles.mapHit}
      />
      <circle cx={p.x} cy={p.y} r={7} className={styles.mapHit} />
    </g>
  );
}

function MapTip({
  point,
  mission,
  map,
}: {
  point: MapPoint;
  mission?: Mission;
  map: PeacekeepingMapData;
}) {
  if (!mission) return null;
  const count = mission.components.reduce(
    (n, c) =>
      n + c.accomplishments.reduce((k, a) => k + a.indicators.length, 0),
    0,
  );
  return (
    <div
      className={styles.mapTip}
      // Below the point near the top edge; kept inside the frame at the
      // sides (the frame clips).
      data-below={point.y < map.height * 0.2 || undefined}
      style={{
        left: `${Math.min(88, Math.max(12, (point.x / map.width) * 100))}%`,
        top: `${(point.y / map.height) * 100}%`,
      }}
      aria-hidden
    >
      <strong>{mission.acronym}</strong> · {point.area}
      <span>
        {count
          ? `${count} indicators · select to open`
          : "No results framework · select to open"}
      </span>
    </div>
  );
}

/** One dot; its colour by kind, as on Open UN (missions in navy here:
 * UN blue marks selection on this site). */
function KindMark({
  kind,
  x,
  y,
  small,
}: {
  kind: MissionKind;
  x: number;
  y: number;
  small?: boolean;
}) {
  const r = small ? 4.25 : 5;
  return (
    <circle cx={x} cy={y} r={r} className={styles.mapDot} data-kind={kind} />
  );
}
