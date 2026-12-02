"use client";

import {
  useId,
  useMemo,
  useState,
  type CSSProperties,
  type PointerEvent,
} from "react";
import { Check, ChevronDown, Globe2 } from "lucide-react";
import { globalLocation, unclassified } from "@/lib/result-explorer";
import type { SecretariatContext } from "@/lib/secretariat-context";
import { areaColor, areaShortName, formatValue } from "@/components/look";
import { countryDotsPath, locationName, worldGrid } from "../shared/card";
import type { SentenceFilterState } from "../shared/sentence";
import styles from "./finder.module.css";

type Filter = SentenceFilterState;

/** One slim band under the sentence: the topic strip, the achieved/planned
 * split and a small map. Every mark is a button that refines the sentence.
 * "For whom" and "by which office" live in the sentence popovers. */
export function Portrait({
  filter,
  context,
}: {
  filter: Filter;
  context: SecretariatContext;
}) {
  // Narrow screens show only the topic strip until the reader asks.
  const [open, setOpen] = useState(false);
  const moreId = useId();
  const topicColor = filter.state.topic
    ? areaColor(filter.state.topic, context)
    : undefined;
  return (
    <section
      aria-label="This selection at a glance"
      className={styles.portrait}
    >
      <div className={styles.portraitMain}>
        <AreaStrip filter={filter} context={context} />
        <button
          type="button"
          className={styles.overviewToggle}
          aria-expanded={open}
          aria-controls={moreId}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? "Hide overview" : "Show status and map"}
          <ChevronDown aria-hidden data-open={open || undefined} />
        </button>
        <div
          id={moreId}
          className={styles.portraitMore}
          data-open={open || undefined}
        >
          <StatusSplit filter={filter} topicColor={topicColor} />
        </div>
      </div>
      <div className={styles.portraitMap} data-open={open || undefined}>
        <WorldMap filter={filter} context={context} topicColor={topicColor} />
      </div>
    </section>
  );
}

function Head({
  label,
  value,
  onClear,
  clearLabel,
}: {
  label: string;
  value?: string;
  onClear?: () => void;
  clearLabel: string;
}) {
  return (
    <div className={styles.head}>
      <p className={styles.headLabel}>{label}</p>
      {value && <p className={styles.headValue}>{value}</p>}
      {onClear && (
        <button type="button" className={styles.clear} onClick={onClear}>
          {clearLabel}
        </button>
      )}
    </div>
  );
}

// ---- Topic strip -------------------------------------------------------------------

function AreaStrip({
  filter,
  context,
}: {
  filter: Filter;
  context: SecretariatContext;
}) {
  const selected = filter.state.topic;
  const areas = filter.options.topic
    .filter((option) => option.value !== null && option.count > 0)
    .map((option) => ({
      value: option.value!,
      label: areaShortName(option.value!, context),
      color: areaColor(option.value!, context),
      count: option.count,
    }));
  const total = areas.reduce((sum, area) => sum + area.count, 0);
  // Middle of each segment along the strip (0–1), for the tip position.
  const middles = areas.map(
    (area, index) =>
      (areas.slice(0, index).reduce((sum, entry) => sum + entry.count, 0) +
        area.count / 2) /
      total,
  );

  return (
    <div>
      <Head
        label="About"
        value={selected ? filter.display.topic : "Any topic"}
        onClear={selected ? () => filter.set({ topic: null }) : undefined}
        clearLabel="All topics"
      />
      {total > 0 ? (
        <div className={styles.strip} role="group" aria-label="Topics">
          {areas.map((area, index) => {
            const share = Math.round((area.count / total) * 100);
            const pressed = selected === area.value;
            // Tips of the outer segments stay inside the strip.
            const middle = middles[index];
            const edge =
              middle < 0.2 ? "start" : middle > 0.8 ? "end" : undefined;
            return (
              <button
                key={area.value}
                type="button"
                className={styles.segment}
                style={
                  {
                    "--area": area.color,
                    flexGrow: area.count,
                  } as CSSProperties
                }
                data-dim={(selected && !pressed) || undefined}
                aria-pressed={pressed}
                aria-label={`${area.label}: ${formatValue(area.count)} results (${share}%)`}
                onClick={() =>
                  filter.set({ topic: pressed ? null : area.value })
                }
              >
                <span className={styles.segmentText} aria-hidden>
                  <span className={styles.segmentCount}>
                    {pressed && <Check />}
                    {formatValue(area.count)}
                  </span>
                  <span className={styles.segmentName}>{area.label}</span>
                </span>
                <span
                  className={styles.segmentTip}
                  data-edge={edge}
                  aria-hidden
                >
                  {area.label} · {formatValue(area.count)}
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <div className={styles.stripEmpty}>
          No topic fits the other choices.
        </div>
      )}
    </div>
  );
}

// ---- Achieved or planned ------------------------------------------------------------

function StatusSplit({
  filter,
  topicColor,
}: {
  filter: Filter;
  topicColor?: string;
}) {
  const kind = filter.state.kind;
  const achieved = filter.counts.kind.map.get("performance") ?? 0;
  const planned = filter.counts.kind.map.get("planned") ?? 0;
  const options = [
    {
      value: "performance" as const,
      count: achieved,
      label: `achieved in ${filter.achievedYear}`,
    },
    {
      value: "planned" as const,
      count: planned,
      label: `planned for ${filter.edition}`,
    },
  ];
  return (
    <div
      className={styles.status}
      style={
        {
          "--status": topicColor ?? "var(--data-ink)",
        } as CSSProperties
      }
    >
      <div className={styles.statusRow} role="group" aria-label="Status">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            className={styles.statusButton}
            data-kind={option.value}
            aria-pressed={kind === option.value}
            disabled={option.count === 0 && kind !== option.value}
            onClick={() =>
              filter.set({ kind: kind === option.value ? null : option.value })
            }
          >
            <span className={styles.statusNumber}>
              {formatValue(option.count)}
            </span>
            <span className={styles.statusLabel}>{option.label}</span>
          </button>
        ))}
        {kind && (
          <button
            type="button"
            className={styles.clear}
            onClick={() => filter.set({ kind: null })}
          >
            Both
          </button>
        )}
      </div>
      {achieved + planned > 0 && (
        <div className={styles.statusBar} aria-hidden>
          {options.map((option) =>
            option.count > 0 ? (
              <span
                key={option.value}
                data-kind={option.value}
                data-dim={(kind && kind !== option.value) || undefined}
                style={{ flexGrow: option.count }}
              />
            ) : null,
          )}
        </div>
      )}
    </div>
  );
}

// ---- Where ------------------------------------------------------------------------------

/** Upper bounds of the five colour steps (results per country). */
const steps = [
  { max: 1, label: "1" },
  { max: 4, label: "2–4" },
  { max: 9, label: "5–9" },
  { max: 19, label: "10–19" },
  { max: Infinity, label: "20+" },
];
const stepOf = (count: number) => steps.findIndex((step) => count <= step.max);
const stepMix = (index: number) => `${35 + index * 16.25}%`;

function WorldMap({
  filter,
  context,
  topicColor,
}: {
  filter: Filter;
  context: SecretariatContext;
  topicColor?: string;
}) {
  const [tip, setTip] = useState<{ code: string; x: number; y: number }>();
  const where = filter.state.where;
  const counts = filter.counts.where.map;
  const lit = topicColor ?? "var(--data-ink)";

  const countries = useMemo(() => {
    const list: { code: string; count: number; path: string }[] = [];
    for (const [key, count] of counts) {
      if (key.includes(":") || key.startsWith("__") || count === 0) continue;
      const path = countryDotsPath([key]);
      if (path) list.push({ code: key, count, path });
    }
    return list;
  }, [counts]);

  const inSelection = (code: string) => {
    if (!where) return true;
    if (where === globalLocation || where === unclassified) return false;
    if (where.startsWith("region:"))
      return context.countryRegions[code]?.region === where.slice(7);
    if (where.startsWith("subregion:"))
      return context.countryRegions[code]?.subregion === where.slice(10);
    return code === where;
  };

  const chosenLabel = !where
    ? "Anywhere"
    : where === globalLocation
      ? "Global coverage"
      : where === unclassified
        ? "No location tags"
        : where.includes(":")
          ? where.replace(/^(sub)?region:/, "")
          : locationName(where);

  const move = (event: PointerEvent<SVGPathElement>, code: string) => {
    const frame = event.currentTarget.closest("svg")!.getBoundingClientRect();
    setTip({
      code,
      x: event.clientX - frame.left,
      y: event.clientY - frame.top,
    });
  };
  const global = counts.get(globalLocation) ?? 0;

  return (
    <div className={styles.where} style={{ "--lit": lit } as CSSProperties}>
      <div className={styles.mapFrame}>
        <svg
          viewBox={`-0.5 -0.5 ${worldGrid.width} ${worldGrid.height}`}
          className={styles.map}
          role="img"
          aria-label={`Map: ${countries.length} countries and territories have results`}
          onPointerLeave={() => setTip(undefined)}
        >
          <path d={worldGrid.land} className={styles.land} />
          {where === globalLocation && (
            <path d={worldGrid.land} className={styles.landGlobal} />
          )}
          {countries.length > 0 && countries.length <= 6 && (
            <path
              d={countries.map((entry) => entry.path).join("")}
              className={styles.halo}
            />
          )}
          {countries.map((entry) => (
            <path
              key={entry.code}
              d={entry.path}
              className={styles.country}
              data-dim={!inSelection(entry.code) || undefined}
              data-on={where === entry.code || undefined}
              style={{ "--mix": stepMix(stepOf(entry.count)) } as CSSProperties}
              onClick={() =>
                filter.set({ where: where === entry.code ? null : entry.code })
              }
              onPointerMove={(event) => move(event, entry.code)}
            />
          ))}
        </svg>
        {tip && (
          <span
            className={styles.mapTip}
            style={{ left: tip.x, top: tip.y }}
            aria-hidden
          >
            {locationName(tip.code)} · {formatValue(counts.get(tip.code) ?? 0)}{" "}
            results
          </span>
        )}
      </div>
      <div className={styles.mapFoot}>
        <p className={styles.mapWhere}>
          <span className={styles.headLabel}>Where</span>
          <span className={styles.mapWhereValue}>{chosenLabel}</span>
          {where ? (
            <button
              type="button"
              className={styles.clear}
              onClick={() => filter.set({ where: null })}
            >
              Anywhere
            </button>
          ) : (
            global > 0 && (
              <button
                type="button"
                className={styles.region}
                onClick={() => filter.set({ where: globalLocation })}
              >
                <Globe2 aria-hidden />
                Global
                <span className={styles.regionCount}>
                  {formatValue(global)}
                </span>
              </button>
            )
          )}
        </p>
        <div className={styles.ramp} aria-hidden>
          <span className={styles.rampSteps}>
            {steps.map((step, index) => (
              <span key={step.label}>
                <i style={{ "--mix": stepMix(index) } as CSSProperties} />
                {step.label}
              </span>
            ))}
          </span>
          <span>results per country</span>
        </div>
      </div>
    </div>
  );
}
