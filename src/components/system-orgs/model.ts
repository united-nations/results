import type { CSSProperties } from "react";
import { programmePageHref } from "@/lib/programme-backbone";
import {
  Boxes,
  Building2,
  Globe2,
  GraduationCap,
  Handshake,
  HeartHandshake,
  Landmark,
  Leaf,
  LifeBuoy,
  Link2,
  Shapes,
  ShieldCheck,
  Sprout,
  TrendingUp,
  Users,
  type LucideIcon,
} from "lucide-react";
import { formatBudget } from "@un-eosg/ui/format-budget";
import { normalizeSearchText } from "@/lib/search-text";
import snapshot from "../../../data/system-entities.json";
import functionSnapshot from "../../../data/system-entity-functions-2025.json";
import orgLogos from "../../../data/sources/org-logos.json";

export { snapshot, functionSnapshot };
export const money = formatBudget;

export type Entity = (typeof snapshot.entities)[number];
export type Goal = (typeof snapshot.goals)[number];
export type Lens = "goal" | "function" | "system";

export const year = snapshot.year;
export const total = snapshot.totalSpending;

/** Shares of the UN system total: always one decimal ("39.0%",
 * "11.9%"), so that tiles compare at the same precision. */
export const percent = (share: number) =>
  share > 0 && share < 0.001
    ? "<0.1%"
    : new Intl.NumberFormat("en", {
        style: "percent",
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      }).format(share);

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

/* CEB code X00 ("Non-SDG"): spending on programmes that an organization
 * does not align with one of the 17 Goals (the CEB data standard on SDGs
 * offers this code to such programmes). It is mandated work like the
 * rest, so the site names it for what it is, not for what it lacks. */
export const nonGoalName = "Other mandated work";
export const nonGoalDescription =
  "Mandated work that organizations do not align with one of the 17 Goals (CEB reports it as Non-SDG, code X00). IAEA, UPU, UN Tourism and UNV report all of their spending here.";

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

const functionLooks: Record<
  string,
  { color: string; icon: LucideIcon; short: string }
> = {
  humanitarian: { color: "#d0342c", icon: LifeBuoy, short: "Humanitarian" },
  development: { color: "#1f7a4c", icon: Sprout, short: "Development" },
  global: { color: "#a86400", icon: Globe2, short: "Global agenda" },
  peace: { color: "#0a6fb0", icon: ShieldCheck, short: "Peace operations" },
};

const categoryLooks: Record<
  string,
  { color: string; icon: LucideIcon; short: string; one: string }
> = {
  "UN Secretariat": {
    color: "#0a6fb0",
    icon: Landmark,
    short: "UN Secretariat",
    one: "UN Secretariat",
  },
  "Funds and Programmes": {
    color: "#1f7a4c",
    icon: Boxes,
    short: "Funds & programmes",
    one: "Fund or programme",
  },
  "Specialized Agencies": {
    color: "#8a3b8f",
    icon: Building2,
    short: "Specialized agencies",
    one: "Specialized agency",
  },
  "Related Organizations": {
    color: "#a86400",
    icon: Link2,
    short: "Related organizations",
    one: "Related organization",
  },
  "Other Entities": {
    color: "#4b6475",
    icon: Shapes,
    short: "Other entities",
    one: "Other entity",
  },
  "Research and Training": {
    color: "#b03a5b",
    icon: GraduationCap,
    short: "Research & training",
    one: "Research and training",
  },
};

export const categoryLabel = (key: string) => categoryLooks[key]?.one ?? key;

/* Plain names for official names that are long or opaque. The official
 * name stays visible in the side panel. */
const plainNames: Record<string, string> = {
  UNHCR: "UN Refugee Agency",
  UNRWA: "UN agency for Palestine refugees",
  UNESCO: "UN agency for education, science and culture",
  "UN Women": "UN agency for gender equality",
  UNFCCC: "UN Climate Change secretariat",
  CTBTO: "Nuclear-Test-Ban Treaty Organization",
  UNAIDS: "Joint UN Programme on HIV/AIDS",
  UNICRI: "UN crime and justice research institute",
  IRMCT: "Mechanism for the criminal tribunals",
  OPCW: "Organisation for the Prohibition of Chemical Weapons",
  UNOPS: "UN Office for Project Services",
  UNCCD: "UN Convention to Combat Desertification",
  "UN-Habitat": "UN Human Settlements Programme",
  "UN Secretariat": "Departments and offices",
  "Peacekeeping Operations": "UN peacekeeping operations",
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

/** Title of a card and of the side panel: the acronym, or a short name
 * where CEB uses a long one. The URL (?org=) keeps the CEB code. */
const titles: Record<string, string> = {
  "Peacekeeping Operations": "Peacekeeping",
};
export const entityTitle = (entity: Entity) =>
  titles[entity.code] ?? entity.code;

/** Acronym monogram of the cards. "UN" for the Secretariat ("US" would
 * read as United States). */
const monograms: Record<string, string> = {
  "UN Secretariat": "UN",
  "Peacekeeping Operations": "PKO",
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

export const goalAllocation = (entity: Entity, goal: number) =>
  entity.sdgSpending[String(goal) as keyof Entity["sdgSpending"]] ?? 0;

type FunctionRecord = {
  primaryFunction: string | null;
  spending: Record<string, number>;
};
/* UNODC is part of the UN Secretariat: the directory shows them as one
 * "UN Secretariat" (see scripts/prepare-system-entities.mjs), so their CEB
 * function amounts are added up here as well. */
const mergedInto: Record<string, string> = { UNODC: "UN Secretariat" };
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
export const functionAllocation = (entity: Entity, key: string) =>
  functionsByEntity[entity.code]?.spending[key] ?? 0;
export const primaryFunction = (entity: Entity) =>
  functionsByEntity[entity.code]?.primaryFunction ?? null;

/** Goals of an entity with spending, largest first (Non-SDG included). */
export function goalSplit(entity: Entity) {
  return snapshot.goals
    .map((goal) => ({
      goal,
      amount: goalAllocation(entity, goal.number),
    }))
    .filter((item) => item.amount > 0)
    .sort((a, b) => b.amount - a.amount);
}

export function functionSplit(entity: Entity) {
  return functionSnapshot.functions
    .map((item) => ({
      item,
      look: functionLooks[item.key],
      amount: functionAllocation(entity, item.key),
    }))
    .filter((entry) => entry.amount > 0)
    .sort((a, b) => b.amount - a.amount);
}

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
  "--tone-tint-strong": string;
  "--tone-on": string;
};
/** Custom properties of a group colour, like areaStyle() of the
 * Secretariat views: marks, tints, AA ink on white/tints, text on fill. */
export function toneStyle(color: string): ToneStyle {
  return {
    "--tone": color,
    "--tone-ink": `color-mix(in oklab, ${color} 72%, black)`,
    "--tone-tint": `color-mix(in oklab, ${color} 10%, white)`,
    "--tone-tint-strong": `color-mix(in oklab, ${color} 22%, white)`,
    "--tone-on": inkOn(color),
  };
}

/** One group of the mosaic: a goal, a CEB function or a System Chart
 * group. `members`: for goals and functions every organization with
 * spending there, largest amount first; for the System Chart its
 * members. */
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
  spending: number;
  share: number;
  /** Amount of an organization's spending that counts toward this group. */
  amountOf: (entity: Entity) => number;
  members: Entity[];
};

const byAmount =
  (amountOf: (entity: Entity) => number) => (a: Entity, b: Entity) =>
    amountOf(b) - amountOf(a);

function goalGroups(): Group[] {
  return snapshot.goals.map((goal) => {
    const amountOf = (entity: Entity) => goalAllocation(entity, goal.number);
    return {
      id: `sdg-${goal.number}`,
      lens: "goal",
      name: goal.number === 0 ? nonGoalName : goal.name,
      short: goalShortNames[goal.number],
      kicker: goal.number === 0 ? "" : `Goal ${goal.number}`,
      description: goal.number === 0 ? nonGoalDescription : goal.description,
      color: goalColors[goal.number],
      icon: goal.number === 0 ? Globe2 : undefined,
      goal,
      spending: goal.spending,
      share: goal.share,
      amountOf,
      members: snapshot.entities
        .filter((entity) => amountOf(entity) > 0)
        .sort(byAmount(amountOf)),
    };
  });
}

function functionGroups(): Group[] {
  return functionSnapshot.functions.map((item) => {
    const look = functionLooks[item.key];
    const amountOf = (entity: Entity) => functionAllocation(entity, item.key);
    return {
      id: `function-${item.key}`,
      lens: "function",
      name: item.label,
      short: look?.short ?? item.label,
      kicker: "CEB function",
      description: item.description,
      color: look?.color ?? "#625f5a",
      icon: look?.icon,
      spending: item.spending,
      share: item.share,
      amountOf,
      members: snapshot.entities
        .filter((entity) => amountOf(entity) > 0)
        .sort(byAmount(amountOf)),
    };
  });
}

function systemGroups(): Group[] {
  return snapshot.categories.map((category) => {
    const look = categoryLooks[category.key];
    const amountOf = (entity: Entity) =>
      entity.category === category.key ? entity.spending : 0;
    const members = snapshot.entities
      .filter((entity) => entity.category === category.key)
      .sort(byAmount(amountOf));
    const rest =
      category.spending -
      members.reduce((sum, entity) => sum + entity.spending, 0);
    const secretariat = category.key === "UN Secretariat";
    return {
      id: `system-${category.key.toLowerCase().replace(/\W+/g, "-")}`,
      lens: "system",
      name: secretariat
        ? "UN Secretariat and peacekeeping"
        : category.label.replace("&", "and"),
      short: secretariat
        ? "UN Secretariat and peacekeeping"
        : (look?.short ?? category.label),
      kicker: "Type of organization (UN System Chart)",
      description: `This group: ${members
        .map((entity) =>
          secretariat
            ? `${entity.code === "Peacekeeping Operations" ? "UN peacekeeping operations" : entity.code} (${money(entity.spending)})`
            : entity.code,
        )
        .join(secretariat ? " and " : ", ")}${
        rest > 1e6
          ? `, and ${money(rest)} from organizations without a card`
          : ""
      }.`,
      color: look?.color ?? "#625f5a",
      icon: look?.icon,
      spending: category.spending,
      share: category.spending / total,
      amountOf,
      members,
    };
  });
}

export const groupsByLens: Record<Lens, Group[]> = {
  goal: goalGroups(),
  function: functionGroups(),
  system: systemGroups(),
};

/** Primary colour of an organization: its largest goal. */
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

export const entities = [...snapshot.entities].sort(
  (a, b) => b.spending - a.spending,
);

/** "27 organizations spend on this Goal" style phrase for a group. */
export function countPhrase(group: Group) {
  const count = group.members.length;
  const noun = count === 1 ? "organization" : "organizations";
  if (group.lens === "system") return `${count} ${noun}`;
  const what =
    group.lens === "function"
      ? "this function"
      : group.goal?.number === 0
        ? "it"
        : "this Goal";
  return `${count} ${noun} report spending on ${what}`;
}

/** Accessible and tooltip name of a group: "Goal 3: Good Health…". */
/** Open UN (UN Transparency Portal): the page that shows this CEB data,
 * and the data file itself. */
export const openUnPage = "https://open.un-two-zero.org/system/goals/";

export const groupLabel = (group: Group) =>
  group.kicker ? `${group.kicker}: ${group.name}` : group.name;

/** Links to this site's Secretariat pages for organizations that are
 * (also) part of the UN Secretariat programme budget. */
const resultsFor = (id: string) => `/secretariat/results/?by=entity:${id}`;
/** The shared programme page (mandates, resources, results) of the
 * Secretariat budget entity, when the backbone snapshot has it. */
const programmeFor = (id: string) => {
  const href = programmePageHref(id);
  return href ? [{ href, label: "Full programme page" }] : [];
};
export const secretariatLinks: Record<
  string,
  { href: string; label: string }[]
> = {
  "UN Secretariat": [
    { href: "/secretariat/results/", label: "Secretariat results" },
    { href: "/secretariat/deliverables/", label: "Secretariat deliverables" },
  ],
  UNHCR: [
    { href: resultsFor("unhcr"), label: "Results in the Secretariat budget" },
    ...programmeFor("unhcr"),
  ],
  UNRWA: [
    { href: resultsFor("unrwa"), label: "Results in the Secretariat budget" },
    ...programmeFor("unrwa"),
  ],
  UNEP: [
    { href: resultsFor("unep"), label: "Results in the Secretariat budget" },
    ...programmeFor("unep"),
  ],
  "UN-Habitat": [
    {
      href: resultsFor("un-habitat"),
      label: "Results in the Secretariat budget",
    },
    ...programmeFor("un-habitat"),
  ],
  "UN Women": [
    {
      href: resultsFor("un-women"),
      label: "Results in the Secretariat budget",
    },
    ...programmeFor("un-women"),
  ],
};

/** Why the Secretariat pages show another total than the UN Secretariat
 * card: they use the programme budget (all sections, all funding sources),
 * which has sections for five organizations that have their own card here
 * (budget sections 14, 15, 17, 25, 26) and which leaves out the separate
 * peacekeeping budget. `programmeBudget` is allSecretariatMoney, formatted. */
export const secretariatScopeNote = (programmeBudget: string) =>
  `The Secretariat pages show ${programmeBudget} for ${year}: the programme budget, which also counts UNHCR, UNRWA, UNEP, UN Women and UN-Habitat (own cards here) and leaves out the separate peacekeeping budget.`;

/** Organizations that are also sections of the Secretariat budget. */
export const alsoSecretariatSection = new Set(["UNHCR", "UNRWA"]);
