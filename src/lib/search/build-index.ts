/**
 * Builds the site search files from the same data and keys the pages use
 * (ported from Open UN's scripts/build-search-index.mjs). Static route
 * handlers serve them at build time (src/app/data/search-*.json):
 *
 * - search-index.json: the core, loaded on the first open of the dialog;
 * - search-deliverables.json: one record per deliverable title, loaded
 *   right after the core;
 * - search-texts.json: programme texts, loaded on the first query with
 *   SUBSTRING_MIN characters.
 *
 * Every target is a URL key that its page reads (tests/search.test.mjs
 * checks each one). A join that fails throws: a broken index must stop
 * the build, not show fewer records.
 */
import { siteSections } from "@/components/site/sections";
import { entities, plainName } from "@/components/system-orgs/model";
import { slugify } from "@/components/variants/shared/sentence/sentence-filter";
import { indexedBudgetResults } from "@/lib/budget-result-index";
import { formatBudgetHeading } from "@/lib/budget-text";
import { priorityAreaPhoto } from "@/lib/priority-area-context";
import {
  budgetEdition,
  budgetEntities,
  budgetSectionTexts,
  entityArea,
  findBudgetEntity,
  type BudgetContent,
} from "@/lib/programme-budget";
import {
  buildSecretariatContext,
  programmeUnitKey,
} from "@/lib/secretariat-context";
import { systemResults } from "@/lib/system-results-data";
import secretariatBudget from "../../../data/secretariat-expenditure-2025.json";
import deliverablesFile from "../../../public/data/secretariat-deliverables-2027.json";
import countryManifest from "../../../public/data/uninfo/plans/manifest.json";
import {
  fold,
  type IndexTarget,
  type SearchIndex,
  type SearchRecord,
} from "./index";
import type { TextIndex, TextRecord } from "./text";

const RESULTS = "/secretariat/results/";
const DELIVERABLES = "/secretariat/deliverables/";
const ORGANIZATIONS = "/system/organizations/";
const COUNTRIES = "/system/country-teams/";

const resultsTarget = (key: string, value: string): IndexTarget => [
  RESULTS,
  key,
  value,
  "Results",
];

/** Common names of countries with a UN country team, by the name in the
 * country-team manifest (after Open UN's COMMON_NAMES; the manifest uses
 * the ISO 3166 names, e.g. "Moldova, Republic of"). */
export const COMMON_NAMES: Record<string, string[]> = {
  "Bolivia, Plurinational State of": ["Bolivia"],
  "Côte d'Ivoire": ["Ivory Coast", "Cote d'Ivoire"],
  "Congo, The Democratic Republic of the": [
    "Democratic Republic of the Congo",
    "DR Congo",
    "DRC",
  ],
  "Iran, Islamic Republic of": ["Iran"],
  "Lao People's Democratic Republic": ["Laos"],
  "Micronesia, Federated States of": ["Micronesia"],
  "Moldova, Republic of": ["Republic of Moldova", "Moldova"],
  "Syrian Arab Republic": ["Syria"],
  Turkiye: ["Türkiye", "Turkey"],
  "Tanzania, United Republic of": ["United Republic of Tanzania", "Tanzania"],
  "Venezuela, Bolivarian Republic of": ["Venezuela"],
  "occupied Palestinian territory": ["Palestine", "State of Palestine"],
};

/** What people call a page; search aliases only. */
const PAGE_ALIASES: Record<string, string[]> = {
  "/": ["Home", "Start"],
  "/secretariat/results/": [
    "Secretariat results",
    "Programme budget results",
    "Priority areas",
  ],
  "/secretariat/deliverables/": [
    "Secretariat deliverables",
    "Outputs",
    "Mandated outputs",
  ],
  "/system/organizations/": [
    "UN System",
    "Agencies, funds and programmes",
    "Annual reports",
  ],
  "/system/country-teams/": [
    "UN country teams",
    "UNCT",
    "Cooperation frameworks",
    "UNSDCF",
  ],
};

type Row = ReturnType<typeof resultRows>[number];
function resultRows() {
  return [...indexedBudgetResults.values()].flat();
}

/** One unit of the Results page (a subprogramme, or an office without
 * subprogrammes): the same key and section as its panel. */
type Unit = {
  key: string;
  entity: string;
  subprogrammeId?: string;
  section: string;
};

/** The programme units with results, by key (buildProgrammeUnits groups
 * the results by programmeUnitKey; a unit's section is its first
 * result's section). */
export function resultUnits(rows: readonly Row[] = resultRows()) {
  const units = new Map<string, Unit>();
  for (const row of rows) {
    const unitKey = programmeUnitKey(row);
    if (units.has(unitKey)) continue;
    units.set(unitKey, {
      key: unitKey,
      entity: row.reference.entity,
      subprogrammeId: row.reference.context.subprogramme?.id,
      section: row.location.section,
    });
  }
  return units;
}

/** The section panels of the Results page: every section with money or
 * results (budgetTree), with its name and part from the budget's tree. */
export function resultSections(units: ReadonlyMap<string, Unit>) {
  const ids = new Set([
    ...Object.keys(secretariatBudget.sections).map((id) =>
      id.replace(/^section:/, ""),
    ),
    ...[...units.values()].map((unit) => unit.section),
  ]);
  const nodes = secretariatBudget.openNodes as Record<
    string,
    { label: string; parentId?: string | null }
  >;
  return [...ids].map((number) => {
    const open = nodes[`section-${number}`];
    const part = open?.parentId ? nodes[open.parentId] : undefined;
    if (!open || !part || !open.parentId)
      throw new Error(`Search index: section ${number} has no name or part`);
    return {
      number,
      name: open.label,
      part: open.parentId.replace(/^part-/, ""),
      partName: part.label,
    };
  });
}

function sectionOrder(number: string) {
  const found = number.match(/^(\d+)([A-Z]?)$/);
  if (!found) throw new Error(`Search index: section ${number}`);
  return Number(found[1]) * 100 + (found[2] ? found[2].charCodeAt(0) - 64 : 0);
}

/** The office levels of the Results page: one per office and section of
 * its units. `panel`: the key that opens it (the office panel where the
 * office runs subprogrammes in that section, else the office's own unit). */
export function resultOffices(units: ReadonlyMap<string, Unit>) {
  const offices = new Map<
    string,
    { entity: string; section: string; target: IndexTarget }
  >();
  for (const unit of units.values()) {
    const id = `${unit.section}:${unit.entity}`;
    if (offices.has(id)) continue;
    const programmes = [...units.values()].some(
      (other) =>
        other.entity === unit.entity &&
        other.section === unit.section &&
        other.subprogrammeId,
    );
    const own = `${unit.entity}:entity`;
    if (!programmes && !units.has(own))
      throw new Error(`Search index: no panel for office ${id}`);
    offices.set(id, {
      entity: unit.entity,
      section: unit.section,
      target: programmes
        ? resultsTarget("office", id)
        : resultsTarget("programme", own),
    });
  }
  return offices;
}

function entityOf(id: string) {
  const entity = findBudgetEntity(id);
  if (!entity) throw new Error(`Search index: unknown office ${id}`);
  return entity;
}

const acronym = (entity: { code: string | null; name: string }) =>
  entity.code && entity.code !== entity.name ? entity.code : entity.name;

type DeliverableRecord = (typeof deliverablesFile.records)[number];

/** The text the Deliverables page shows for a line (narrativeBody in
 * src/components/deliverable-variants/shared/data.ts, a client module;
 * tests/search.test.mjs checks that both agree). */
export function deliverableLabel(item: {
  kind: string;
  title: string;
  description: string;
}) {
  if (item.kind !== "narrative") return item.title.trim();
  const text = item.title.trim() || item.description.trim();
  const separator = text.indexOf(":");
  return separator > 0 && separator < 90
    ? text.slice(separator + 1).trim()
    : text;
}

/** True for an office; false for the other budget units that report
 * deliverables (isOffice in src/components/deliverable-variants/shared/
 * data.ts, a client module; tests/search.test.mjs checks both agree). */
export function isDeliverableOffice(entity: { id: string }) {
  return (
    !entity.id.startsWith("source-") &&
    entity.id !== "sectoral-advisory-services" &&
    entity.id !== "regional-and-subregional-advisory-services"
  );
}

/** The short name of the unit of a deliverable line: the office acronym,
 * or the budget section of another unit (their names are long, e.g.
 * "Cross-cutting deliverables for the period 2025–2027, by …"). */
function deliverableUnit(item: DeliverableRecord) {
  return isDeliverableOffice(item.entity)
    ? acronym(item.entity)
    : `Section ${item.budgetSection.number}`;
}

/** The `?q=` of a deliverable: its first words (the page matches every
 * word of the query). */
export function deliverableQuery(label: string) {
  return label.split(/\s+/).slice(0, 10).join(" ");
}

const deliverableOffices = new Set(
  (deliverablesFile.records as DeliverableRecord[]).map(
    (item) => item.entity.id,
  ),
);

export function buildSearchIndex(): SearchIndex {
  const records: SearchRecord[] = [];
  const rows = resultRows();
  const edition = budgetEdition;

  // ---- Secretariat results ---------------------------------------------
  for (const row of rows) {
    const { reference } = row;
    const sub = reference.context.subprogramme;
    records.push({
      id: `result:${reference.id}`,
      type: "result",
      label: formatBudgetHeading(reference.title),
      context: [
        acronym(reference.context.entity),
        sub ? `Subprogramme ${sub.number}` : null,
        row.kind === "performance"
          ? `${edition - 2} result`
          : `Planned for ${edition}`,
      ]
        .filter(Boolean)
        .join(" · "),
      targets: [resultsTarget("result", reference.id)],
    });
  }

  // ---- Budget structure: section → office → subprogramme --------------
  const units = resultUnits(rows);
  const sections = resultSections(units).sort(
    (a, b) => sectionOrder(a.number) - sectionOrder(b.number),
  );
  for (const section of sections)
    records.push({
      id: `section:${section.number}`,
      type: "budget",
      label: formatBudgetHeading(section.name),
      code: `Section ${section.number}`,
      context: `Part ${section.part} · ${formatBudgetHeading(section.partName)}`,
      targets: [resultsTarget("section", section.number)],
    });
  const offices = resultOffices(units);
  for (const [id, office] of offices) {
    const entity = entityOf(office.entity);
    records.push({
      id: `office:${id}`,
      type: "budget",
      label: entity.name,
      code: entity.code ?? undefined,
      context: `Office · Section ${office.section}`,
      parent: `section:${office.section}`,
      targets: [
        office.target,
        ...(deliverableOffices.has(entity.id)
          ? [
              [
                DELIVERABLES,
                "by",
                `entity:${entity.id}`,
                "Deliverables",
              ] as IndexTarget,
            ]
          : []),
      ],
    });
  }
  for (const unit of units.values()) {
    if (!unit.subprogrammeId) continue;
    const entity = entityOf(unit.entity);
    const programme = entity.subprogrammes.find(
      (entry) => entry.id === unit.subprogrammeId,
    );
    if (!programme)
      throw new Error(`Search index: no subprogramme ${unit.key}`);
    records.push({
      id: `programme:${unit.key}`,
      type: "budget",
      label: formatBudgetHeading(programme.name),
      context: `${acronym(entity)} · Subprogramme ${programme.number}`,
      parent: `office:${unit.section}:${unit.entity}`,
      targets: [resultsTarget("programme", unit.key)],
    });
  }

  // ---- UN System organizations and their results ------------------------
  for (const entity of entities) {
    const plain = plainName(entity);
    records.push({
      id: `org:${entity.code}`,
      type: "organization",
      label: entity.name,
      code: entity.code,
      aliases: plain !== entity.name ? [plain] : undefined,
      context: entity.category,
      targets: [[ORGANIZATIONS, "org", entity.code, "Organizations"]],
    });
  }
  for (const org of systemResults)
    for (const result of org.results2025)
      records.push({
        id: `orgresult:${result.id}`,
        type: "orgResult",
        label: result.statement,
        context: `${org.code} · 2025 annual report`,
        targets: [[ORGANIZATIONS, "org", org.code, "Organizations"]],
      });

  // ---- Country teams --------------------------------------------------
  const countries = Object.entries(countryManifest.countries).sort(
    ([, a], [, b]) => a.name.localeCompare(b.name, "en"),
  );
  const countryNames = new Set(countries.map(([, country]) => country.name));
  for (const name of Object.keys(COMMON_NAMES))
    if (!countryNames.has(name))
      throw new Error(`Search index: COMMON_NAMES ${name} has no country team`);
  for (const [code, country] of countries)
    records.push({
      id: `country:${code}`,
      type: "country",
      label: country.name,
      code,
      aliases: COMMON_NAMES[country.name],
      context: "UN country team",
      targets: [[COUNTRIES, "country", code, "Country teams"]],
    });

  // ---- Priority areas (chapters of the Results page) ---------------------
  const context = buildSecretariatContext();
  const areas = new Set(
    rows.map((row) => entityArea(entityOf(row.reference.entity))),
  );
  for (const priority of context.priorities) {
    if (!areas.has(priority.name)) continue;
    // The chapter title (areaShortName in src/components/look/area.ts).
    const label =
      priorityAreaPhoto(priority.name)?.webTitle ?? priority.shortName;
    const aliases = [...new Set([priority.name, priority.shortName])].filter(
      (name) => fold(name) !== fold(label),
    );
    records.push({
      id: `area:${slugify(priority.name)}`,
      type: "area",
      label,
      aliases: aliases.length ? aliases : undefined,
      context: "Priority area · Secretariat results",
      targets: [[RESULTS, "about", slugify(priority.name), "Results"]],
    });
  }

  // ---- Pages --------------------------------------------------------------
  records.push({
    id: "page:/",
    type: "page",
    label: "Home",
    aliases: PAGE_ALIASES["/"],
    targets: [["/", "", "", "Home"]],
  });
  for (const section of siteSections)
    for (const page of section.pages)
      records.push({
        id: `page:${page.href}`,
        type: "page",
        label: page.label,
        aliases: PAGE_ALIASES[page.href],
        context: `${section.label} · ${page.description}`,
        targets: [[page.href, "", "", page.label]],
      });

  return { records };
}

/** Longest deliverable label in the index: the row shows one line, and
 * long service texts (up to 1 700 characters) would double the file. */
export const DELIVERABLE_LABEL_MAX = 160;

function clip(label: string) {
  if (label.length <= DELIVERABLE_LABEL_MAX) return label;
  const cut = label.slice(0, DELIVERABLE_LABEL_MAX);
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[\s,;:.]+$/, "")}…`;
}

/** One record per deliverable text, with the offices that report it. */
export function buildDeliverablesIndex(): SearchIndex {
  const byLabel = new Map<string, DeliverableRecord[]>();
  for (const item of deliverablesFile.records as DeliverableRecord[]) {
    // A line with a heading only ("Administration:") shows no text of its
    // own: its heading, without the colon, names it.
    const label =
      deliverableLabel(item) || item.title.trim().replace(/:$/, "").trim();
    if (!label) throw new Error(`Search index: deliverable ${item.id}`);
    const list = byLabel.get(label);
    if (list) list.push(item);
    else byLabel.set(label, [item]);
  }
  const records: SearchRecord[] = [];
  for (const [label, items] of byLabel) {
    const units = [...new Set(items.map(deliverableUnit))].sort();
    const offices = new Set(items.map((item) => item.entity.id));
    const categories = new Set(items.map((item) => item.category));
    const query = deliverableQuery(label);
    records.push({
      id: `deliverable:${items[0].id}`,
      type: "deliverable",
      label: clip(label),
      context: [
        units.length <= 2 ? units.join(", ") : `${units.length} offices`,
        categories.size === 1 ? items[0].category : null,
      ]
        .filter(Boolean)
        .join(" · "),
      // Lines of one office: the office filter too, so the page shows
      // that office's lines, not every line with the same words.
      // A heading-only line ("Administration:") has no text the page can
      // find: the office filter alone.
      targets: [
        offices.size === 1 && items.some((item) => !deliverableLabel(item))
          ? [DELIVERABLES, "by", `entity:${items[0].entity.id}`, "Deliverables"]
          : offices.size === 1
            ? [
                DELIVERABLES,
                "q",
                query,
                "Deliverables",
                "by",
                `entity:${items[0].entity.id}`,
              ]
            : [DELIVERABLES, "q", query, "Deliverables"],
      ],
    });
  }
  return { records };
}

const lines = (texts: readonly string[]) =>
  texts
    .map((text) => text.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join(" ");

function aims(contents: readonly BudgetContent[]): [string, string][] {
  return (
    [
      ["Objective", lines(contents.flatMap((content) => content.objectives))],
      ["Strategy", lines(contents.flatMap((content) => content.strategy))],
    ] as [string, string][]
  ).filter(([, text]) => text);
}

/** The programme texts, each with the panel that shows it: a
 * subprogramme's objective and strategy (its panel); an office's
 * mandates and background, objective and strategy (the office panel, or
 * the office's own unit); a section's own strategy (the section panel). */
export function buildTextIndex(): TextIndex {
  const units = resultUnits();
  const offices = resultOffices(units);
  const sectionNames = new Map(
    resultSections(units).map((section) => [section.number, section.name]),
  );
  const records: TextRecord[] = [];
  const add = (record: TextRecord) => {
    if (record.parts.length) records.push(record);
  };
  for (const entity of budgetEntities) {
    const panels = [...offices.values()].filter(
      (office) => office.entity === entity.id,
    );
    // The office panel (where it runs subprogrammes), else its own unit.
    const office =
      panels.find((panel) => panel.target[1] === "office") ?? panels[0];
    if (office)
      add({
        id: `text:office:${entity.id}`,
        label: entity.name,
        context: `${acronym(entity)} · Office · Section ${office.section}`,
        target: office.target,
        parts: [
          ...(
            [
              [
                "Mandates and background",
                lines(
                  (entity.mandatesAndBackground ?? []).map((part) => part.text),
                ),
              ],
            ] as [string, string][]
          ).filter(([, text]) => text),
          ...aims(entity.overview),
        ],
      });
    for (const programme of entity.subprogrammes) {
      const unit = units.get(`${entity.id}:${programme.id}`);
      if (!unit) continue;
      add({
        id: `text:programme:${unit.key}`,
        label: formatBudgetHeading(programme.name),
        context: `${acronym(entity)} · Subprogramme ${programme.number} · Section ${unit.section}`,
        target: resultsTarget("programme", unit.key),
        parts: aims(programme.sections),
      });
    }
  }
  for (const [number, text] of Object.entries(budgetSectionTexts)) {
    // Only a section with a panel; the panel (SectionTexts) shows the
    // strategy, not the overview of Sect. 29 and 35.
    const name = sectionNames.get(number);
    if (!name) continue;
    add({
      id: `text:section:${number}`,
      label: formatBudgetHeading(name),
      context: `Budget section ${number}`,
      target: resultsTarget("section", number),
      parts: text.strategy
        .map((entry): [string, string] => ["Strategy", lines([entry.text])])
        .filter(([, value]) => value),
    });
  }
  return { records };
}
