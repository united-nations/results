import m49 from "../../../data/m49-subregions.json";
import type {
  UninfoFrameworkNode,
  UninfoManifest,
  UninfoPlanSummary,
} from "@/lib/uninfo";

/* ---------- UN place names ---------- */

// UN INFO uses ISO-style names. Show the UN M49 names instead (as the
// rest of the site and the map do; "occupied Palestinian territory" is the
// name of the UN INFO workspace, the M49 name is "State of Palestine").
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
  "occupied Palestinian territory": "State of Palestine",
  "Tanzania, United Republic of": "United Republic of Tanzania",
  Turkiye: "Türkiye",
  "Venezuela, Bolivarian Republic of": "Venezuela (Bolivarian Republic of)",
  "Virgin Islands, British": "British Virgin Islands",
};

export function unName(name: string) {
  return unNames[name] ?? name;
}

/* UN style puts "the" before these names ("the UN team in the
 * Philippines"); the names as unName() gives them. */
const withArticle = new Set([
  "Bahamas",
  "British Virgin Islands",
  "Cayman Islands",
  "Central African Republic",
  "Comoros",
  "Congo",
  "Cook Islands",
  "Democratic Republic of the Congo",
  "Dominican Republic",
  "Gambia",
  "Lao People's Democratic Republic",
  "Maldives",
  "Marshall Islands",
  "Niger",
  "Philippines",
  "Republic of Moldova",
  "Solomon Islands",
  "State of Palestine",
  "Syrian Arab Republic",
  "Turks and Caicos Islands",
  "United Republic of Tanzania",
]);

/** A UN place name in a sentence: "the Philippines", "Kenya". `start`:
 * at the start of a sentence ("The Philippines"). */
export function inSentence(name: string, start = false) {
  return withArticle.has(name) ? `${start ? "The" : "the"} ${name}` : name;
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

/* ---------- Map colours ---------- */

/** One shade of SDG 17 navy (--data-navy), not UN blue: UN blue is for
 * links, selection and focus only. Hex values because SVG patterns need
 * them. No money on the map (owner, 15 Dec 2026). */
export const frameworkColor = "#6a889e";
export const noFrameworkColor = "#e6e2da";

/** The countries a plan is for: the reviewed plan scope, else (older
 * manifests) the UN INFO workspace. */
export function planCountries(plan: UninfoPlanSummary): string[] {
  return plan.plan_countries ?? plan.workspace_countries ?? [];
}

/** The countries and territories of a country's latest plan, when that
 * plan is for several (the Pacific, the Caribbean). From the UN INFO plan
 * list and the reviewed plan scope, not the money file. */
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

/** The year a plan ended, when it ended before `today` (YYYY-MM-DD; the
 * reader's date on the page). */
export function endedYear(
  plan: UninfoPlanSummary,
  today = new Date().toISOString().slice(0, 10),
) {
  return plan.end && plan.end < today ? plan.end.slice(0, 4) : null;
}

/** Labels of a country's period choice: the years, and where two plans
 * have the same years, also whether the plan is shared. */
export function periodLabels(plans: readonly UninfoPlanSummary[]) {
  const years = plans.map(planYears);
  return plans.map((plan, index) =>
    years.indexOf(years[index]) === years.lastIndexOf(years[index])
      ? years[index]
      : `${years[index]} · ${planCountries(plan).length > 1 ? "shared plan" : "own plan"}`,
  );
}

/** Plain name of a framework: most are "Cooperation Framework". */
export function planKind(plan: UninfoPlanSummary) {
  const name = plan.name ?? "";
  if (/interim/i.test(name)) return "Interim Cooperation Framework";
  // Viet Nam's "One Strategic Framework for Sustainable Development
  // Cooperation" is its Cooperation Framework; mission settings (AFG) have
  // a UN Strategic Framework.
  if (/strategic framework/i.test(name) && !/cooperation/i.test(name))
    return "UN Strategic Framework";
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

/* Kept in capitals when an all-capitals title is lowercased. */
const acronyms = /\b(un|sdgs?|unsdcf|undaf|drr|hiv|aids)\b/gi;
/* Proper names in the all-capitals titles of the plans; a test checks
 * that no country name of the manifest is lowercased. */
const properNames = ["Bhutan", "Aral Sea"];

/** "OUTCOME 1.1: BY 2026, PEOPLE…" → "By 2026, people…". */
export function displayTitle(text: string) {
  let title = text
    .trim()
    .replace(/\s+/g, " ")
    // Quote marks around a whole title are typing, not quotation.
    .replace(/^["“”'‘’](.*)["“”'‘’]$/u, "$1")
    .trim();
  // All capitals, or nearly ("By 2028, BHUTAN HAS…").
  const letters = title.match(/\p{L}/gu) ?? [];
  const lower = letters.filter(
    (letter) => letter !== letter.toLocaleUpperCase(),
  ).length;
  if (letters.length > 0 && lower <= Math.max(0, letters.length * 0.1 - 1)) {
    title = title
      .toLocaleLowerCase()
      .replace(/^\p{L}/u, (letter) => letter.toLocaleUpperCase())
      .replace(acronyms, (word) => word.toUpperCase());
    for (const name of properNames)
      title = title.replace(new RegExp(`\\b${name}\\b`, "giu"), name);
  }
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
