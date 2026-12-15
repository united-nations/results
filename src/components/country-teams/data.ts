import { formatBudget } from "@un-eosg/ui/format-budget";
import m49 from "../../../data/m49-subregions.json";
import type {
  UninfoAnnualExpenditure,
  UninfoFrameworkNode,
  UninfoManifest,
  UninfoPlanSummary,
  UninfoResources,
} from "@/lib/uninfo";

export const money = (value: number) => formatBudget(value);

/* ---------- UN place names ---------- */

// UN INFO uses ISO-style names. Show the UN M49 names instead.
const unNames: Record<string, string> = {
  "Anguilla (United Kingdom)": "Anguilla",
  "Bolivia, Plurinational State of": "Bolivia (Plurinational State of)",
  "Congo, The Democratic Republic of the": "Democratic Republic of the Congo",
  "Iran, Islamic Republic of": "Iran (Islamic Republic of)",
  "Korea, Democratic People's Republic of":
    "Democratic People's Republic of Korea",
  Kosovo: "Kosovo (under UNSC resolution 1244)",
  "Micronesia, Federated States of": "Micronesia (Federated States of)",
  "Moldova, Republic of": "Republic of Moldova",
  "North Macedonia, Republic of": "North Macedonia",
  "Tanzania, United Republic of": "United Republic of Tanzania",
  Turkiye: "Türkiye",
  "Venezuela, Bolivarian Republic of": "Venezuela (Bolivarian Republic of)",
  "Virgin Islands, British": "British Virgin Islands",
};

export function unName(name: string) {
  return unNames[name] ?? name;
}

/** The manifest with UN place names. */
export function withUnNames(manifest: UninfoManifest): UninfoManifest {
  return {
    ...manifest,
    countries: Object.fromEntries(
      Object.entries(manifest.countries).map(([code, country]) => [
        code,
        { ...country, name: unName(country.name) },
      ]),
    ),
  };
}

/* ---------- Regions ---------- */

export const regions = [
  "Africa",
  "Americas",
  "Asia",
  "Europe",
  "Oceania",
] as const;
export type Region = (typeof regions)[number];

const regionOf = new Map<string, Region>();
for (const entry of Object.values(m49.subregions))
  for (const code of entry.countries)
    regionOf.set(code, entry.region as Region);
// Kosovo (UNSCR 1244) has no own M49 row; UN statistics list it under Serbia.
regionOf.set("XKX", "Europe");

export function countryRegion(code: string): Region | undefined {
  return regionOf.get(code);
}

/** Map frames for the region chips: [west, south, east, north] and the
 * centre meridian (the Pacific needs a map centred on it). */
export const regionFrames: Record<
  Region,
  { box: [number, number, number, number]; centre: number }
> = {
  Africa: { box: [-20, -36, 55, 38], centre: 0 },
  Americas: { box: [-118, -56, -34, 33], centre: 0 },
  Asia: { box: [26, -11, 146, 52], centre: 0 },
  Europe: { box: [10, 38, 44, 58], centre: 0 },
  Oceania: { box: [128, -26, 200, 12], centre: 170 },
};

/* ---------- 2025 spending ---------- */

export type Spending = {
  /** 2025 expenditure of the country's workspace; null when not reported. */
  amount: number | null;
  /** Other countries in the same shared framework (empty for one country). */
  shared: { codes: string[]; names: string[]; label: string } | null;
};

function sharedLabel(codes: string[]) {
  const counts = new Map<string, number>();
  for (const code of codes) {
    const region = regionOf.get(code);
    const name =
      region === "Oceania"
        ? "Pacific"
        : (Object.entries(m49.subregions).find(([, entry]) =>
            entry.countries.includes(code),
          )?.[0] ?? "Shared");
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  const [name] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  return `${name} · ${codes.length} countries`;
}

export function spendingOf(
  code: string,
  annual: UninfoAnnualExpenditure,
): Spending {
  const record = annual.countries[code];
  const workspace = record && annual.workspaces[String(record.workspace_id)];
  if (!workspace) return { amount: null, shared: null };
  const shared =
    workspace.codes.length > 1
      ? {
          codes: workspace.codes,
          names: workspace.countries.map(unName),
          label: sharedLabel(workspace.codes),
        }
      : null;
  return {
    amount:
      workspace.expenditure != null && workspace.expenditure > 0
        ? workspace.expenditure
        : null,
    shared,
  };
}

/* ---------- Map colours ---------- */

/** One shade of SDG 17 navy (--data-navy), not UN blue: UN blue is for
 * links, selection and focus only. Hex values because SVG patterns need
 * them. No money on the map (owner, 15 Dec 2026). */
export const frameworkColor = "#6a889e";
export const noFrameworkColor = "#e6e2da";

/** The other countries and territories of a country's latest plan, when
 * that plan covers several (the Pacific, the Caribbean, Malaysia with
 * Brunei and Singapore). From the UN INFO plan list, not the money file. */
export function sharedPlanOf(
  code: string,
  manifest: UninfoManifest,
): { codes: string[] } | null {
  const planId = manifest.countries[code]?.latest_plan_id;
  if (planId === undefined) return null;
  const codes = Object.entries(manifest.countries)
    .filter(([, country]) => country.latest_plan_id === planId)
    .map(([other]) => other);
  return codes.length > 1 ? { codes } : null;
}

/* ---------- Plans ---------- */

/** The plan that covers the given year, else the latest. */
export function planForYear(
  manifest: UninfoManifest,
  code: string,
  year: number,
) {
  const country = manifest.countries[code];
  return (
    country.plan_ids.find((id) => {
      const plan = manifest.plans[String(id)];
      return (
        plan.start &&
        plan.end &&
        plan.start <= `${year}-12-31` &&
        plan.end >= `${year}-01-01`
      );
    }) ?? country.latest_plan_id
  );
}

export function planYears(plan: UninfoPlanSummary) {
  if (!plan.start || !plan.end) return "Dates not published";
  const start = plan.start.slice(0, 4);
  const end = plan.end.slice(0, 4);
  return start === end ? start : `${start}–${end}`;
}

/** Labels of a country's period choice: the years, and where two plans
 * have the same years (Seychelles: its own plan and the one shared with
 * Mauritius), also whether the plan is shared. */
export function periodLabels(plans: readonly UninfoPlanSummary[]) {
  const years = plans.map(planYears);
  return plans.map((plan, index) =>
    years.indexOf(years[index]) === years.lastIndexOf(years[index])
      ? years[index]
      : `${years[index]} · ${(plan.workspace_countries?.length ?? 1) > 1 ? "shared plan" : "own plan"}`,
  );
}

/** Plain name of a framework: most are "Cooperation Framework". */
export function planKind(plan: UninfoPlanSummary) {
  const name = plan.name ?? "";
  if (/interim/i.test(name)) return "Interim Cooperation Framework";
  if (/strategic framework/i.test(name)) return "UN Strategic Framework";
  if (/transitional|transition/i.test(name)) return "Transitional Framework";
  if (
    /cooperation|cooperaci[oó]n|coop[ée]ration|UNSDCF|UNSCDF|\bCF\b/i.test(name)
  )
    return "Cooperation Framework";
  if (/UNDAF|development assistance|aide au d[ée]veloppement/i.test(name))
    return "Development Assistance Framework";
  if (/sustainable development framework|UNSDF/i.test(name))
    return "Sustainable Development Framework";
  return "Results framework";
}

/** "OUTCOME 1.1: BY 2026, PEOPLE…" → "By 2026, people…". */
export function displayTitle(text: string) {
  let title = text
    .trim()
    .replace(/\s+/g, " ")
    // Quote marks around a whole title are typing, not quotation.
    .replace(/^["“”'‘’](.*)["“”'‘’]$/u, "$1")
    .trim();
  if (title === title.toLocaleUpperCase() && /\p{L}/u.test(title))
    title = title
      .toLocaleLowerCase()
      .replace(/^\p{L}/u, (letter) => letter.toLocaleUpperCase())
      .replace(/\b(un|sdg|sdgs)\b/gi, (word) => word.toUpperCase());
  return title;
}

export function stripLevel(text: string) {
  const stripped = displayTitle(text).replace(
    /^(strategic priority|strategic priorities|priority|outcome|output|sub[- ]?output|sp)\s*[\d.]*\s*[:.\-–)]?\s*/i,
    "",
  );
  const clean = displayTitle(stripped);
  return clean
    ? clean[0].toLocaleUpperCase() + clean.slice(1)
    : displayTitle(text);
}

/** "11. Number of revised policies" → "Number of revised policies". */
export function indicatorTitle(text: string) {
  return displayTitle(text.replace(/^\s*\d+(\.\d+)*\s*[.)]\s+/, ""));
}

/** The first sentence of official text, and whether more follows. Splits
 * at ". ", "; ", ": " or a dash clause after `minimum` characters, and cuts
 * at a word before `maximum` characters; a cut lead ends with "…". */
export function firstSentence(text: string, minimum = 60, maximum = 180) {
  const clean = text.trim().replace(/\s+/g, " ");
  const match = clean.slice(minimum).match(/[.;:](\s|$)|\s[–—-]\s/);
  let end =
    match && match.index !== undefined
      ? minimum + match.index + (match[0].trim() === "." ? 1 : 0)
      : clean.length;
  if (end > maximum) {
    const space = clean.lastIndexOf(" ", maximum);
    end = space > minimum ? space : maximum;
  }
  if (end >= clean.length - 1) return { lead: clean, more: false };
  let lead = clean.slice(0, end).replace(/[\s;:,(–—-]+$/, "");
  if (!lead.endsWith(".")) lead += "…";
  return { lead, more: true };
}

/** Required / available / spent of a framework node; null when the source
 * reports no amount for that metric. */
export function resourcesOf(node: UninfoFrameworkNode): UninfoResources {
  const value = (metric: keyof UninfoResources) =>
    node.reported_metrics
      ? node.reported_metrics.includes(metric)
        ? node[metric]
        : null
      : node.has_financial_data === false
        ? null
        : node[metric];
  return {
    required: value("required"),
    available: value("available"),
    spent: value("spent"),
  };
}

export function countNodes(
  nodes: readonly UninfoFrameworkNode[],
  level: number,
) {
  let count = 0;
  const walk = (items: readonly UninfoFrameworkNode[], depth: number) => {
    for (const item of items) {
      if (depth === level) count++;
      else walk(item.children ?? [], depth + 1);
    }
  };
  walk(nodes, 0);
  return count;
}
