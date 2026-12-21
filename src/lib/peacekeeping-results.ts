/* Peacekeeping results for the Secretariat results page (version "With
 * peacekeeping", docs/peacekeeping/PLAN.md §9). Server only: it reads the
 * peacekeeping data (about 0.5 MB). One result = one expected
 * accomplishment (EA) of a substantive component of a mission or support
 * office; the indicators are its measures. Service centres are not in
 * this version. Everything that is not right fails the build. */
import { createHash } from "node:crypto";
import { missions, peacekeepingCycle } from "./peacekeeping-data";
import {
  aimOf,
  type Indicator,
  type Mission,
  type PeacekeepingResultInfo,
  type SeriesEntry,
} from "./peacekeeping";
import type { ExplorerOption, ExplorerResult } from "./result-explorer";
import type { ResultHighlight } from "./result-highlight";
import { normalizeSearchText } from "./search-text";
import { peacekeepingBudgetRoot } from "./peacekeeping-options";
import placesFile from "../../data/peacekeeping-result-places.json";
import tagsFile from "../../data/peacekeeping-result-tags-2026-27.json";
import resultLocations from "../../data/result-locations.json";
import { beneficiaryColors } from "./beneficiary-colors";

/** The priority area of missions and support offices. */
export const peacekeepingArea =
  "Maintenance of international peace and security";

/** The result id: the sha256 of what names the EA in its report, as
 * budgetResultId does for the programme budget ("pko-result" keeps the
 * two apart). */
export function peacekeepingResultId(
  symbol: string,
  accomplishment: { id: string; text: string },
) {
  return createHash("sha256")
    .update(
      JSON.stringify([
        "pko-result",
        peacekeepingCycle,
        symbol,
        accomplishment.id,
        accomplishment.text,
      ]),
    )
    .digest("hex");
}

/** "2024/25" → 2024.5 (the July–June year of budget-time-series.ts). */
export function fiscalYear(period: string) {
  const match = period.match(/^(\d{4})\/\d{2}$/);
  if (match) return Number(match[1]) + 0.5;
  // UNSOS reports calendar years.
  if (/^\d{4}$/.test(period)) return Number(period);
  throw new Error(`peacekeeping: unknown period "${period}"`);
}

const decimalsOf = (raw: string) => {
  const match = raw.replace(/,/g, "").match(/\d+\.(\d+)/);
  return match ? match[1].length : 0;
};

/** The card figure of an indicator: its actual years with a number
 * (planning figures and "unclear" years are not results). Null when the
 * latest actual year has no number. */
export function indicatorHighlight(
  indicator: Indicator,
  symbol: string,
  options: { label: string; aim?: "up" | "down" },
): ResultHighlight | null {
  const actual = indicator.series.filter((e) => e.kind === "actual");
  const latest = actual.at(-1);
  if (!latest || typeof latest.value !== "number") return null;
  const numbers = actual.filter(
    (e): e is SeriesEntry & { value: number } => typeof e.value === "number",
  );
  const million = numbers.some((e) => /million/i.test(e.raw));
  const scale = million ? 1e6 : 1;
  const percent =
    latest.unit === "percent" ||
    /^(?:\S+\s+){0,3}percentage\b/i.test(indicator.text);
  const measure =
    latest.unit === "days" ||
    /\bnumber of (?:calendar |working )?days\b/i.test(indicator.text)
      ? "days"
      : latest.unit === "hours"
        ? "hours"
        : undefined;
  const points = numbers.map((e) => ({
    year: fiscalYear(e.period),
    period: e.period,
    value: e.value / scale,
    decimals: decimalsOf(e.raw),
  }));
  const last = points.at(-1)!;
  return {
    kind: "figure",
    label: options.label,
    fullLabel: indicator.text,
    percent,
    ...(million ? { scale: "million" as const } : {}),
    digits: Math.max(...points.map((p) => p.decimals)),
    ...(options.aim === "down" ? { lowerIsBetter: true as const } : {}),
    cumulative: false,
    ...(measure ? { measure } : {}),
    value: last.value,
    year: last.year,
    valueType: "actual",
    actual: points,
    planned: [],
    source: `${symbol}, indicator ${indicator.id}`,
  };
}

/** An average time ("average number of days for …"): shorter is better. */
function durationAim(indicator: Indicator): "down" | undefined {
  return /^average number of (?:calendar |working )?days\b/i.test(
    indicator.text,
  )
    ? "down"
    : undefined;
}

type TagEntry = {
  mission: string;
  accomplishment: string;
  startsWith: string;
  beneficiaries: string[];
  reason: string;
  quote: string;
  context: string[];
};

const tags = new Map(
  (tagsFile.accomplishments as TagEntry[]).map((entry) => [
    `${entry.mission} ${entry.accomplishment}`,
    entry,
  ]),
);
const places = placesFile.places as Record<
  string,
  { locations: string[]; reason: string }
>;

/** The missions and support offices of this version. */
const inScope = (mission: Mission) => mission.kind !== "service-centre";

function componentTitle(c: Mission["components"][number]) {
  const name = c.name.charAt(0).toUpperCase() + c.name.slice(1);
  return c.number ? `Component ${c.number}: ${name}` : name;
}

/** The results, the mission entities and the budget filter options of
 * the peacekeeping budget. */
function build() {
  const results: ExplorerResult[] = [];
  const used = new Set<string>();
  const options: ExplorerOption[] = [
    { value: peacekeepingBudgetRoot, label: "Peacekeeping budget" },
  ];
  for (const mission of missions.filter(inScope)) {
    const place = places[mission.id];
    if (!place)
      throw new Error(`peacekeeping places: no row for ${mission.id}`);
    for (const code of place.locations)
      if (!(code in resultLocations))
        throw new Error(
          `peacekeeping places: ${mission.id} has unknown code ${code}`,
        );
    // A support office's framework is its work; a mission's support
    // component is the standard administration (left out).
    const components = mission.components.filter(
      (c) => c.kind === "substantive" || mission.kind === "support-office",
    );
    if (!components.length) continue;
    const reported = components.some((c) =>
      c.accomplishments.some((a) =>
        a.indicators.some((i) => i.series.some((e) => e.kind === "actual")),
      ),
    );
    if (!reported) continue;
    const entityKey = `entity:pk-${mission.id}`;
    options.push({
      value: entityKey,
      label: `${mission.acronym} · ${mission.name}`,
      parent: peacekeepingBudgetRoot,
    });
    const aims: Record<string, "up" | "down"> = {};
    for (const lead of mission.leads)
      if (lead.direction) aims[lead.indicator.id] = lead.direction;
    components.forEach((component, index) => {
      const programmeKey = `programme:pk-${mission.id}:${index + 1}`;
      const title = componentTitle(component);
      options.push({
        value: programmeKey,
        label: `${mission.acronym} / ${title}`,
        parent: entityKey,
        treeLabel: title.replace(/^Component (\d+): /, "Component $1 · "),
      });
      for (const accomplishment of component.accomplishments) {
        // No reported year yet (a new office, e.g. UNSOH): plans only, no
        // result. The Peacekeeping page shows its framework.
        if (
          !accomplishment.indicators.some((i) =>
            i.series.some((e) => e.kind === "actual"),
          )
        )
          continue;
        const key = `${mission.id} ${accomplishment.id}`;
        const tag = tags.get(key);
        if (!tag) throw new Error(`peacekeeping tags: no entry for ${key}`);
        used.add(key);
        if (!accomplishment.text.startsWith(tag.startsWith))
          throw new Error(
            `peacekeeping tags: ${key} now reads "${accomplishment.text.slice(0, 60)}", not "${tag.startsWith}…"`,
          );
        if (!tag.beneficiaries.length || tag.beneficiaries.length > 2)
          throw new Error(`peacekeeping tags: ${key} needs 1 or 2 groups`);
        for (const group of tag.beneficiaries)
          if (!(group in beneficiaryColors) || group === "Unclassified")
            throw new Error(
              `peacekeeping tags: ${key} has unknown group "${group}"`,
            );
        const ids = new Set(accomplishment.indicators.map((i) => i.id));
        for (const id of tag.context)
          if (!ids.has(id))
            throw new Error(`peacekeeping tags: ${key} has no indicator ${id}`);
        const results_ = accomplishment.indicators.filter(
          (i) => !tag.context.includes(i.id),
        );
        // Only context: the EA describes the situation, not a result.
        if (!results_.length) continue;
        const lead = mission.leads.find(
          (l) =>
            l.role === "result" &&
            results_.some((i) => i.id === l.indicator.id),
        );
        const candidates = lead
          ? [lead.indicator, ...results_.filter((i) => i !== lead.indicator)]
          : results_;
        let highlight: ResultHighlight | null = null;
        let headline: string | undefined;
        for (const indicator of candidates) {
          const curated = lead?.indicator === indicator ? lead : undefined;
          const aim = aimOf(indicator, curated) ?? durationAim(indicator);
          highlight = indicatorHighlight(indicator, mission.symbol, {
            label: curated?.short ?? indicator.text,
            aim,
          });
          // A zero is no headline (no bill adopted, no site certified),
          // unless lower is better.
          if (
            highlight?.kind === "figure" &&
            highlight.value === 0 &&
            aim !== "down"
          )
            highlight = null;
          if (highlight) {
            headline = indicator.id;
            break;
          }
        }
        const info: PeacekeepingResultInfo = {
          mission: {
            id: mission.id,
            acronym: mission.acronym,
            name: mission.name,
            kind: mission.kind,
            place: mission.place,
            symbol: mission.symbol,
            url: mission.url,
          },
          component: title,
          accomplishment: { id: accomplishment.id, text: accomplishment.text },
          indicators: accomplishment.indicators,
          context: tag.context,
          ...(headline ? { headline } : {}),
          aims,
        };
        const id = peacekeepingResultId(mission.symbol, accomplishment);
        const firstPage = accomplishment.indicators.find((i) => i.page)?.page;
        results.push({
          id,
          reference: {
            id,
            entity: `pk-${mission.id}`,
            title: accomplishment.text,
            source: firstPage
              ? `${mission.url}#page=${firstPage}`
              : mission.url,
            context: {
              entity: {
                id: `pk-${mission.id}`,
                name: mission.name,
                code: mission.acronym,
              },
            },
          },
          title: accomplishment.text,
          organization: mission.name,
          component: title,
          priority: peacekeepingArea,
          beneficiaries: tag.beneficiaries,
          locations: place.locations,
          ...(highlight ? { highlight } : {}),
          peacekeeping: info,
          budgetKeys: [peacekeepingBudgetRoot, entityKey, programmeKey],
          searchText: normalizeSearchText(
            [
              accomplishment.text,
              mission.acronym,
              mission.name,
              mission.place,
              title,
              "Peacekeeping",
              ...accomplishment.indicators.map((i) => i.text),
            ].join(" "),
          ),
        });
      }
    });
  }
  for (const key of tags.keys())
    if (!used.has(key))
      throw new Error(`peacekeeping tags: ${key} is not a result in scope`);
  const ids = new Set(results.map((r) => r.id));
  if (ids.size !== results.length)
    throw new Error("peacekeeping results: duplicate ids");
  return { results, options };
}

let built: ReturnType<typeof build> | undefined;

/** The results and budget options; built on first use, so only the
 * preview build (which calls it) runs the checks above. */
export function peacekeepingResultData() {
  built ??= build();
  return built;
}
