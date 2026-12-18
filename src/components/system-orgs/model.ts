import type { CSSProperties } from "react";
import {
  Boxes,
  Building2,
  Globe2,
  GraduationCap,
  Handshake,
  HeartHandshake,
  Landmark,
  Leaf,
  Link2,
  Map as MapIcon,
  Shapes,
  TrendingUp,
  Users,
  type LucideIcon,
} from "lucide-react";
import { formatBudget } from "@un-eosg/ui/format-budget";
import { normalizeSearchText } from "@/lib/search-text";
import snapshot from "../../../data/system-entities.json";
import { contributesToGoal } from "@/lib/goal-floor";
import functionSnapshot from "../../../data/system-entity-functions-2025.json";
import orgLogos from "../../../data/sources/org-logos.json";

export { snapshot, functionSnapshot };
export const money = formatBudget;

export type Entity = (typeof snapshot.entities)[number];
export type Goal = (typeof snapshot.goals)[number];
/** How the page groups organizations: by Goal (CEB membership) or by
 * type of organization (UN System Chart). */
export type Lens = "goal" | "system";

export const year = snapshot.year;

/* Official SDG colours. 0 = expenditure reported as Non-SDG (a warm
 * neutral, apart from every goal colour). */
export const goalColors: Record<number, string> = {
  1: "#e5243b",
  2: "#dda63a",
  3: "#4c9f38",
  4: "#c5192d",
  5: "#ff3a21",
  6: "#26bde2",
  7: "#fcc30b",
  8: "#a21942",
  9: "#fd6925",
  10: "#dd1367",
  11: "#fd9d24",
  12: "#bf8b2e",
  13: "#3f7e44",
  14: "#0a97d9",
  15: "#56c02b",
  16: "#00689d",
  17: "#19486a",
  0: "#625f5a",
};

/* CEB code X00 ("Non-SDG"): expenditure on programmes that an organization
 * does not align with one of the 17 Goals (the CEB data standard on SDGs
 * offers this code to such programmes). It is mandated work like the
 * rest, so the site names it for what it is, not for what it lacks. */
const nonGoalName = "Other mandated work";

/** Short goal names for tiles and chips (the official icon wording). */
export const goalShortNames: Record<number, string> = {
  1: "No poverty",
  2: "Zero hunger",
  3: "Good health",
  4: "Education",
  5: "Gender equality",
  6: "Clean water",
  7: "Clean energy",
  8: "Decent work",
  9: "Industry",
  10: "Reduced inequalities",
  11: "Sustainable cities",
  12: "Responsible consumption",
  13: "Climate action",
  14: "Life below water",
  15: "Life on land",
  16: "Peace and justice",
  17: "Partnerships",
  0: nonGoalName,
};

/* The five Ps (People, Planet, Prosperity, Peace, Partnership) are named
 * in the preamble of the 2030 Agenda (A/RES/70/1). The resolution does not
 * assign Goals to them; this Goal → P grouping is a common reading, not an
 * official UN list (the "About these numbers" list says so). */
export type Pillar = { name: string; goals: number[]; icon: LucideIcon };
export const pillars: Pillar[] = [
  { name: "People", goals: [1, 2, 3, 4, 5], icon: Users },
  { name: "Planet", goals: [6, 12, 13, 14, 15], icon: Leaf },
  { name: "Prosperity", goals: [7, 8, 9, 10, 11], icon: TrendingUp },
  { name: "Peace", goals: [16], icon: HeartHandshake },
  { name: "Partnership", goals: [17], icon: Handshake },
  { name: nonGoalName, goals: [0], icon: Globe2 },
];

/* Types of organization, as the UN System Chart groups them: colour,
 * icon, names and a one-line definition for the section heading. */
const categoryLooks: Record<
  string,
  {
    color: string;
    icon: LucideIcon;
    short: string;
    one: string;
    definition: string;
  }
> = {
  "UN Secretariat": {
    color: "#0a6fb0",
    icon: Landmark,
    short: "UN Secretariat",
    one: "UN Secretariat",
    definition:
      "The departments and offices of the UN Secretariat, including UN peacekeeping operations.",
  },
  "Regional Commissions": {
    color: "#2b6f77",
    icon: MapIcon,
    short: "Regional commissions",
    one: "Regional commission",
    definition:
      "Five commissions, each working with the countries of one region on economic and social development. They are part of the UN Secretariat.",
  },
  "Funds and Programmes": {
    color: "#1f7a4c",
    icon: Boxes,
    short: "Funds & programmes",
    one: "Fund or programme",
    definition:
      "Set up by the General Assembly for development and humanitarian work; most are funded by voluntary contributions.",
  },
  "Specialized Agencies": {
    color: "#8a3b8f",
    icon: Building2,
    short: "Specialized agencies",
    one: "Specialized agency",
    definition:
      "Independent organizations that work with the UN through agreements, each with its own members and budget.",
  },
  "Related Organizations": {
    color: "#a86400",
    icon: Link2,
    short: "Related organizations",
    one: "Related organization",
    definition:
      "Organizations with their own treaties or agreements that work closely with the UN.",
  },
  "Other Entities": {
    color: "#4b6475",
    icon: Shapes,
    short: "Other entities",
    one: "Other entity",
    definition: "Other UN bodies and offices, each with its own mandate.",
  },
  "Other Bodies": {
    color: "#7a5c3e",
    icon: Users,
    short: "Other bodies",
    one: "Other body",
    definition:
      "Bodies that report to the Economic and Social Council (UN System Chart: Other Bodies and Committees).",
  },
  "Research and Training": {
    color: "#b03a5b",
    icon: GraduationCap,
    short: "Research & training",
    one: "Research and training",
    definition:
      "UN institutes, a college and a university for research and training.",
  },
};

export const categoryLabel = (key: string) => categoryLooks[key]?.one ?? key;

/* Plain names for official names that are long or opaque. The side
 * panel shows the official name behind an info icon next to the plain
 * name, when it says more (system-orgs/names.ts). */
const plainNames: Record<string, string> = {
  UNHCR: "UN Refugee Agency",
  UNRWA: "UN agency for Palestine refugees",
  UNESCO: "UN agency for education, science and culture",
  "UN Women": "UN agency for gender equality",
  CTBTO: "Nuclear-Test-Ban Treaty Organization",
  UNAIDS: "Joint UN Programme on HIV/AIDS",
  UNICRI: "UN crime and justice research institute",
  OPCW: "Organisation for the Prohibition of Chemical Weapons",
  UNOPS: "UN Office for Project Services",
  "UN-Habitat": "UN Human Settlements Programme",
  "UN Secretariat": "Departments, offices and peacekeeping operations",
  UNCTAD: "UN Trade and Development",
};

export const plainName = (entity: Entity) =>
  plainNames[entity.code] ??
  entity.name.replace(/^United Nations\b/, "UN").replace(/'/g, "’");

/* Logos researched for organizations without a UN System Chart logo
 * (data/sources/org-logos.json: source, licence or terms, date). */
const researchedLogos = new Map(
  orgLogos.logos.flatMap((entry) =>
    entry.status === "researched" && entry.file
      ? [[entry.entity, entry.file] as const]
      : [],
  ),
);
/** Logo of an organization: the UN System Chart logo (in the snapshot),
 * else a researched one, else null (the card shows a monogram). */
export const logoOf = (entity: Entity): string | null =>
  entity.logo ?? researchedLogos.get(entity.code) ?? null;

/** Title of a card and of the side panel: the code (an acronym or a
 * short name, as on Mandates). The URL (?org=) uses it too. */
export const entityTitle = (entity: Entity) => entity.code;

/** Acronym monogram of the cards. "UN" for the Secretariat ("US" would
 * read as United States). */
const monograms: Record<string, string> = {
  "UN Secretariat": "UN",
};
export const monogram = (entity: Entity) =>
  monograms[entity.code] ??
  (entity.code.length <= 6
    ? entity.code
    : entity.code
        .split(/[\s-]+/)
        .map((word) => word[0])
        .join("")
        .toUpperCase());

const goalAllocation = (entity: Entity, goal: number) =>
  entity.sdgSpending[String(goal) as keyof Entity["sdgSpending"]] ?? 0;

type FunctionRecord = {
  primaryFunction: string | null;
  spending: Record<string, number>;
};
/* UNODC and Peacekeeping Operations are part of the UN Secretariat: the
 * page shows them as one "UN Secretariat" (snapshot.mergedInto, see
 * scripts/lib/organization-scope.mjs), so their CEB function amounts are
 * added up here as well. */
const mergedInto: Record<string, string> = snapshot.mergedInto;
const functionsByEntity = (() => {
  const raw = functionSnapshot.entities as Record<string, FunctionRecord>;
  const out: Record<string, FunctionRecord> = {};
  for (const [code, record] of Object.entries(raw)) {
    const target = mergedInto[code] ?? code;
    const spending = { ...(out[target]?.spending ?? {}) };
    for (const [key, value] of Object.entries(record.spending))
      spending[key] = (spending[key] ?? 0) + value;
    out[target] = { primaryFunction: null, spending };
  }
  for (const record of Object.values(out)) {
    const ranked = Object.entries(record.spending)
      .filter(([, value]) => value > 0)
      .sort((a, b) => b[1] - a[1]);
    record.primaryFunction = ranked[0]?.[0] ?? null;
  }
  return out;
})();
export const primaryFunction = (entity: Entity) =>
  functionsByEntity[entity.code]?.primaryFunction ?? null;

/* Colour helpers: text colour with the better WCAG contrast on a fill. */
function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((index) => {
    const channel = parseInt(hex.slice(index, index + 2), 16) / 255;
    return channel <= 0.03928
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** White on the fill when it reaches 4.5:1, else near-black. */
export function inkOn(hex: string) {
  return 1.05 / (luminance(hex) + 0.05) >= 4.5 ? "#ffffff" : "#1b1a18";
}

export type ToneStyle = CSSProperties & {
  "--tone": string;
  "--tone-ink": string;
  "--tone-tint": string;
};
/** Custom properties of a group colour, like areaStyle() of the
 * Secretariat views: marks, a tint, AA ink on white and on the tint. */
export function toneStyle(color: string): ToneStyle {
  return {
    "--tone": color,
    "--tone-ink": `color-mix(in oklab, ${color} 72%, black)`,
    "--tone-tint": `color-mix(in oklab, ${color} 10%, white)`,
  };
}

/** One group of organizations: a Goal or a type of organization.
 * `members`, largest 2025 expenditure first (CEB data; no amounts show):
 * for a Goal every organization that reports expenditure (or budget) on
 * it to CEB,
 * ordered by its expenditure on that Goal; for a type its members in the
 * UN System Chart, ordered by their total expenditure. */
export type Group = {
  id: string;
  lens: Lens;
  name: string;
  short: string;
  kicker: string;
  description?: string;
  color: string;
  icon?: LucideIcon;
  goal?: Goal;
  members: Entity[];
};

/** A–Z by the title on the card ("UN Secretariat", "UNDP"). */
export const byTitle = (a: Entity, b: Entity) =>
  entityTitle(a).localeCompare(entityTitle(b), "en");

/** Largest 2025 expenditure first (CEB data; owner, 8 Dec 2026), A–Z on a
 * tie. The page shows the order only, never the amounts. */
const byExpenditure = (a: Entity, b: Entity) =>
  b.spending - a.spending || byTitle(a, b);

/** Largest 2025 expenditure on one Goal first (the absolute amount in the
 * CEB data), A–Z on a tie. */
const byGoalExpenditure = (goal: number) => (a: Entity, b: Entity) =>
  goalAllocation(b, goal) - goalAllocation(a, goal) || byTitle(a, b);

/* The 17 Goals. "Other mandated work" (CEB code X00) is not a Goal, so it
 * has no tile and no group. */
function goalGroups(): Group[] {
  return snapshot.goals
    .filter((goal) => goal.number !== 0)
    .map((goal) => ({
      id: `sdg-${goal.number}`,
      lens: "goal",
      name: goal.name,
      short: goalShortNames[goal.number],
      kicker: `Sustainable Development Goal ${goal.number}`,
      description: goal.description,
      color: goalColors[goal.number],
      goal,
      members: snapshot.entities
        .filter((entity) => contributesToGoal(entity.sdgSpending, goal.number))
        .sort(byGoalExpenditure(goal.number)),
    }));
}

function systemGroups(): Group[] {
  return [...snapshot.categories]
    .sort((a, b) => a.order - b.order)
    .map((category) => {
      const look = categoryLooks[category.key];
      if (!look) throw new Error(`No look for type ${category.key}`);
      return {
        id: `system-${category.key.toLowerCase().replace(/\W+/g, "-")}`,
        lens: "system",
        name: category.label.replace("&", "and"),
        short: look.short,
        kicker: "Type of organization (UN System Chart)",
        description: look.definition,
        color: look.color,
        icon: look.icon,
        members: snapshot.entities
          .filter((entity) => entity.category === category.key)
          .sort(byExpenditure),
      };
    });
}

export const groupsByLens: Record<Lens, Group[]> = {
  goal: goalGroups(),
  system: systemGroups(),
};

/** Primary colour of an organization: its largest Goal by CEB
 * expenditure (primarySdg). No amount shows; the About text says so. */
export const entityColor = (entity: Entity) =>
  goalColors[entity.primarySdg ?? 0] ?? goalColors[0];

/** Search text: names, description and the names of its goal, function
 * and System Chart group, so "health" or "humanitarian" find
 * organizations. */
export function entitySearchText(entity: Entity) {
  const goal = snapshot.goals.find((item) => item.number === entity.primarySdg);
  const fn = functionSnapshot.functions.find(
    (item) => item.key === primaryFunction(entity),
  );
  return normalizeSearchText(
    [
      entity.code,
      entity.name,
      plainName(entity),
      entity.description ?? "",
      goal ? `${goal.name} SDG ${goal.number} goal ${goal.number}` : "",
      fn?.label ?? "",
      entity.category,
    ].join(" "),
  );
}

/** All organizations, A–Z by the title on the card. */
export const entities = [...snapshot.entities].sort(byTitle);

/** "21 organizations report expenditure or budget for this Sustainable
 * Development Goal" (the membership rule, in words; seven organizations
 * report budget by Goal, entities[].goalAmounts) or "8 organizations" for
 * a type. */
export function countPhrase(group: Group) {
  const count = group.members.length;
  const noun = count === 1 ? "organization" : "organizations";
  if (group.lens === "system") return `${count} ${noun}`;
  return `${count} ${noun} ${count === 1 ? "reports" : "report"} expenditure or budget for this Sustainable Development Goal`;
}

/** Organizations without their own CEB expenditure row (entities[].ceb,
 * scripts/lib/organization-scope.mjs cebNotes): one sentence instead of
 * an amount. Null for organizations with their own row. */
export const cebNote = (entity: Entity): string | null =>
  entity.ceb === "secretariat"
    ? "Spending is part of the UN Secretariat figure"
    : entity.ceb === "not-reported"
      ? "Not reported to CEB"
      : null;

/** Links to this site's UN Secretariat pages for organizations that are
 * (also) part of the UN Secretariat programme budget. */
const resultsFor = (id: string) => [
  {
    href: `/secretariat/results/?by=entity:${id}`,
    label: "Results in the UN Secretariat budget",
  },
];
export const secretariatLinks: Record<
  string,
  { href: string; label: string }[]
> = {
  "UN Secretariat": [
    { href: "/secretariat/results/", label: "UN Secretariat results" },
    {
      href: "/secretariat/deliverables/",
      label: "UN Secretariat deliverables",
    },
  ],
  UNHCR: resultsFor("unhcr"),
  UNRWA: resultsFor("unrwa"),
  UNEP: resultsFor("unep"),
  "UN-Habitat": resultsFor("un-habitat"),
  "UN Women": resultsFor("un-women"),
  UNCTAD: resultsFor("unctad"),
  ITC: resultsFor("itc"),
  ECA: resultsFor("eca"),
  ECE: resultsFor("ece"),
  ECLAC: resultsFor("eclac"),
  ESCAP: resultsFor("escap"),
  ESCWA: resultsFor("escwa"),
};

/** Why the Secretariat pages show another total than the UN Secretariat
 * card: they use the programme budget (all sections, all funding sources),
 * which has sections for five organizations that have their own card here
 * (budget sections 14, 15, 17, 25, 26) and which leaves out the separate
 * peacekeeping budget. `programmeBudget` is allSecretariatMoney, formatted. */
export const secretariatScopeNote = (programmeBudget: string) =>
  `The UN Secretariat pages show ${programmeBudget} for ${year}: the programme budget, which also counts UNHCR, UNRWA, UNEP, UN Women and UN-Habitat (own cards here) and leaves out the separate peacekeeping budget. The CEB figure here includes peacekeeping operations and UNODC.`;

/** Organizations that are also sections of the Secretariat budget. */
export const alsoSecretariatSection = new Set(["UNHCR", "UNRWA"]);

/** The one phrase for 2024 highlights that stand in for the 2025 results
 * (card label and panel note). */
export const placeholderText = (count = 1) =>
  `${count === 1 ? "2024 highlight" : "2024 highlights"} — placeholder until we add the ${year} results`;
