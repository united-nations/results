// The shared programme "backbone": one record per Secretariat entity and
// per subprogramme of the programme budget, with three facets from three
// sources that are never added together:
//   mandates  — documents cited in the proposed programme budget 2027
//               (Mandate Registry database, read-only extract);
//   resources — the 2027 proposed regular budget and the 2025 expenditure
//               of the same budget node (Open UN programme budget data);
//   results   — results and deliverables of the programme budget 2027
//               (this repository's data).
// The page that shows it (src/components/look/ProgrammePage.tsx) is copied
// to Mandates and Open UN; see src/components/look/PROGRAMME-README.md.
//
// Usage (from the repository root):
//   node scripts/prepare-programme-backbone.mjs --open <open-root>
//        [--refresh-mandates --mandates-env <path to .env>]
// --open           Open UN checkout (required; there is no default path).
//                  scripts/import-ppb-2027.mjs passes the pinned files.
// --refresh-mandates  Re-extract the Mandate Registry citations with psql
//                  (SELECT only, inside a READ ONLY transaction) into
//                  data/programme-backbone-mandates-ppb2027.json. Without
//                  it, the committed extract is used.
// --mandates-env   File that holds DATABASE_URL (only that line is read;
//                  default: DATABASE_URL from the environment).
// Writes data/programme-backbone.json and its digest in
// data/programme-backbone.json.sha256, and prints match statistics.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
// The site's own modules (TypeScript, loaded as the tests load them): the
// results facet uses the site's offices (Section 23 results under their
// implementing office, src/lib/programme-budget.ts) and the site's rule
// for "achieved in 2025" (D1, src/lib/result-highlight.ts
// resultAchievement), so the programme page counts what the results page
// counts (tests/programme-backbone.test.mjs compares them).
import { moduleAt } from "../tests/moduleAt.mjs";

const args = process.argv.slice(2);
const option = (name) => {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
};
const openRoot = option("--open");
if (!openRoot)
  throw new Error(
    "--open <Open UN checkout> is required (scripts/import-ppb-2027.mjs passes the pinned Open UN files)",
  );
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const read = (path) => {
  const bytes = readFileSync(path);
  return { bytes, json: JSON.parse(bytes), sha256: sha(bytes) };
};
const normalize = (value) =>
  String(value ?? "")
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const slug = (value) => normalize(value).replace(/ /g, "-").slice(0, 48);
const baseSection = (value) =>
  /^(\d+[A-Z]?)/i.exec(String(value ?? ""))?.[1]?.toUpperCase();
const stripProgramme = (value) =>
  String(value ?? "").replace(/^Sub-?programme\s+\d+\s*[.:–—-]?\s*/i, "");
/** The site's heading rule (src/lib/budget-text.ts formatBudgetHeading). */
const heading = (value) =>
  String(value).replace(
    /^([\s\p{Ps}\p{Pi}"']*)(\p{Ll})([\p{L}\p{M}\p{Pd}'’]*)/u,
    (word, opening, first, rest) =>
      /[\p{Lu}\p{Lt}]/u.test(rest)
        ? word
        : `${opening}${first.toUpperCase()}${rest}`,
  );

// ---- Mandate Registry extract (read-only) ---------------------------------
const mandatesExtractFile = "data/programme-backbone-mandates-ppb2027.json";
if (args.includes("--refresh-mandates")) {
  const envFile = option("--mandates-env");
  const url = envFile
    ? readFileSync(envFile, "utf8")
        .split("\n")
        .find((line) => line.startsWith("DATABASE_URL="))
        ?.slice("DATABASE_URL=".length)
        .replace(/^["']|["']$/g, "")
    : process.env.DATABASE_URL;
  if (!url) throw new Error("No DATABASE_URL for --refresh-mandates");
  // The registry is on Azure; a bare local URL would extract the wrong data.
  const host = new URL(url).hostname;
  if (!host.endsWith(".postgres.database.azure.com"))
    throw new Error(`Refusing to extract from host ${host} (not Azure)`);
  const sql = `
SET SESSION CHARACTERISTICS AS TRANSACTION READ ONLY;
WITH cited AS (
  SELECT DISTINCT ppb_full_document_symbol AS symbol, entity, section,
         sub_programme_number AS number, sub_programme AS programme
  FROM ppb2026.source_document_citations
  WHERE origin_document = 'PPB 2027'
), symbols AS (SELECT DISTINCT symbol FROM cited)
SELECT json_build_object(
  'extractedAt', now(),
  'originDocument', 'PPB 2027',
  'citations', (SELECT json_agg(json_build_array(symbol, entity, section, number, programme)
                ORDER BY entity, section, number, symbol) FROM cited),
  'documents', (SELECT json_object_agg(u.ppb_full_document_symbol,
                  json_build_array(u.ppb_body, u.ppb_year,
                    coalesce(nullif(u.display_title, ''), u.ppb_description)))
                FROM symbols s JOIN public.unified_documents u
                  ON u.ppb_full_document_symbol = s.symbol),
  'entities', (SELECT json_agg(json_build_array(entity, entity_long) ORDER BY entity)
               FROM systemchart.entities)
);`;
  const out = execFileSync(
    "psql",
    [url, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", sql],
    {
      env: {
        ...process.env,
        PGSSLROOTCERT: process.env.PGSSLROOTCERT ?? "system",
      },
      maxBuffer: 64 * 1024 * 1024,
      encoding: "utf8",
    },
  );
  const extract = JSON.parse(out.trim().split("\n").pop());
  extract.source =
    "Mandate Registry database (ppb2026.source_document_citations, public.unified_documents, systemchart.entities), read-only role";
  writeFileSync(mandatesExtractFile, `${JSON.stringify(extract)}\n`);
  console.log(
    `Extracted ${extract.citations.length} citation rows, ${Object.keys(extract.documents).length} documents`,
  );
}

// ---- Inputs ----------------------------------------------------------------
const resultsFile = "data/ppb-2027.json";
const deliverablesFile = "public/data/secretariat-deliverables-2027.json";
const mandatesApiFile = "data/secretariat-mandates-2027.json";
const photosFile = "data/priority-area-photos.json";
const openProposedFile = "public/data/budget-ppb-proposed-2027.json";
const openExpenditureFile = "public/data/budget-ppb-expenditure-2025.json";
const openCrosswalkFile = "src/data/sister-programmes-2027.json";

const resultsIn = read(resultsFile);
const deliverablesIn = read(deliverablesFile);
const mandatesApiIn = read(mandatesApiFile);
const mandatesIn = read(mandatesExtractFile);
const photos = read(photosFile).json;
const proposedIn = read(resolve(openRoot, openProposedFile));
const expenditureIn = read(resolve(openRoot, openExpenditureFile));
const crosswalkIn = read(resolve(openRoot, openCrosswalkFile));

const results = resultsIn.json;
const { budgetEntities: siteEntities } = await moduleAt(
  "src/lib/programme-budget.ts",
);
const { resultAchievement } = await moduleAt("src/lib/result-highlight.ts");
const siteEntityById = new Map(
  siteEntities.map((entity) => [entity.id, entity]),
);
/** The site's form of a Results entity (Section 23 moved). */
const siteEntity = (entity) => {
  const found = siteEntityById.get(entity.id);
  if (!found) throw new Error(`The site has no office ${entity.id}`);
  return found;
};
const proposed = proposedIn.json;
const expenditure = expenditureIn.json;
const crosswalk = crosswalkIn.json;
const extract = mandatesIn.json;
assert.equal(results.edition, 2027, "Results edition");
assert.equal(deliverablesIn.json.edition, 2027, "Deliverables edition");
assert.equal(proposed.meta.edition, 2027, "Open proposed edition");
assert.equal(proposed.meta.measure, "proposed");
assert.equal(proposed.meta.year, 2027);
assert.equal(expenditure.meta.edition, 2027, "Open expenditure edition");
assert.equal(expenditure.meta.measure, "expenditure");
assert.equal(crosswalk.edition, 2027, "Open crosswalk edition");
assert.equal(mandatesApiIn.json.budgetVersion, "ppb2027");
assert.equal(extract.originDocument, "PPB 2027");

// ---- Entity codes: the systemchart code (as the Mandate Registry uses) ----
// Results entity id -> registry names (scripts/prepare-secretariat-mandates.mjs).
const aliases = {
  "asm-aqmt": ["ASMT"],
  eo: ["Ethics Office", "UNEO"],
  ombud: ["UNOMS"],
  sweo: ["UNSDG-SWEO", "UNSDG SWEO"],
  "osrsg-caac": ["SRSG-CAAC"],
  "osrsg-svc": ["SRSG-SVC"],
  "osrsg-vac": ["SRSG-VAC"],
  unyo: ["UN Youth"],
  rcs: ["RC system"],
  "gom-cyprus": ["OSASG-Cyprus"],
  // Same budget line, cited by the registry under another systemchart code.
  "osesg-scres1559": ["SC-RES1559"],
  "poe-car": ["PoE-RES2745"],
};
const chart = new Map(extract.entities.map(([code, long]) => [code, long]));
const chartByCode = new Map(
  [...chart.keys()].map((code) => [normalize(code), code]),
);
const chartByName = new Map();
for (const [code, long] of chart) {
  const key = normalize(long);
  if (!key) continue;
  chartByName.set(key, chartByName.has(key) ? null : code); // null = ambiguous
}
const citedCodes = new Set(extract.citations.map((row) => row[1]));
/** systemchart code of an entity from any source; null when none fits. */
function chartCode({ code, name, resultsId }) {
  const candidates = [code, ...(aliases[resultsId] ?? [])].filter(Boolean);
  // A code the registry cites wins over a systemchart row of the same name.
  for (const value of candidates) {
    const found = chartByCode.get(normalize(value));
    if (found && citedCodes.has(found)) return found;
  }
  for (const value of candidates) {
    const found = chartByCode.get(normalize(value));
    if (found) return found;
  }
  for (const value of [name, ...candidates]) {
    const found = chartByName.get(normalize(value));
    if (found) return found;
  }
  return null;
}
const keyOf = (code) => code.toUpperCase();

// ---- Entities ---------------------------------------------------------------
const entities = new Map(); // key -> working record
function entityRecord(code, origin) {
  const key = keyOf(code);
  let record = entities.get(key);
  if (!record) {
    record = {
      key,
      code,
      inSystemchart: chart.has(code),
      names: {},
      sections: new Set(),
      origins: new Set(),
      results: null,
      openNodes: [],
      priority: null,
    };
    entities.set(key, record);
  }
  record.origins.add(origin);
  return record;
}
const resultsEntityKey = new Map();
const unmatchedCodes = [];
for (const entity of results.entities) {
  const code =
    chartCode({ code: entity.code, name: entity.name, resultsId: entity.id }) ??
    entity.code ??
    entity.id;
  if (!chart.has(code))
    unmatchedCodes.push({ source: "results", id: entity.id, code });
  const record = entityRecord(code, "results");
  if (record.results)
    throw new Error(`Two Results entities map to ${record.key}`);
  record.results = entity;
  record.names.results = entity.name;
  record.kind = entity.kind === "budget-unit" ? "budget-unit" : "entity";
  record.priority = entity.mainPriority ?? null;
  for (const content of [
    ...entity.overview,
    ...entity.subprogrammes.flatMap((programme) => programme.sections),
  ])
    record.sections.add(baseSection(content.section));
  resultsEntityKey.set(entity.id, record.key);
}
for (const code of citedCodes) {
  const record = entityRecord(code, "mandates");
  record.names.mandates = chart.get(code) ?? null;
}
for (const [, entity, section] of extract.citations)
  entities.get(keyOf(entity)).sections.add(baseSection(section));

// Open UN budget tree.
const byId = new Map(proposed.nodes.map((node) => [node.id, node]));
const expenditureById = new Map(
  expenditure.nodes.map((node) => [node.id, node]),
);
const ancestry = (node) => {
  const chain = [];
  for (let current = node; current; current = byId.get(current.parentId))
    chain.push(current);
  return chain;
};
const sectionNode = (node) => ancestry(node).find((n) => n.tier === "section");
const partNode = (node) => ancestry(node).find((n) => n.kind === "part");
const openOwnerKey = new Map(); // node id -> entity key
for (const node of proposed.nodes.filter((n) => n.entity)) {
  const owner = node.entity;
  // The same office name as a Results entity is that entity (Open UN may use
  // another code for it, e.g. UNEO for the Ethics Office).
  const byName = results.entities.filter(
    (entity) => normalize(entity.name) === normalize(owner.name),
  );
  const code =
    (byName.length === 1
      ? entities.get(resultsEntityKey.get(byName[0].id)).code
      : null) ??
    chartCode({ code: owner.acronym, name: owner.name }) ??
    owner.acronym ??
    owner.name;
  if (!chart.has(code))
    unmatchedCodes.push({ source: "open", id: node.id, code });
  const record = entityRecord(code, "open");
  record.names.open = owner.name;
  const section = sectionNode(node)?.code;
  if (section) record.sections.add(baseSection(section));
  openOwnerKey.set(node.id, record.key);
}
// The top-most node of each entity (a node whose ancestor already belongs to
// the same entity is part of it, not another line).
for (const [id, key] of openOwnerKey) {
  const node = byId.get(id);
  const above = ancestry(node).slice(1);
  if (above.some((n) => openOwnerKey.get(n.id) === key)) continue;
  entities.get(key).openNodes.push(node);
}
const ownerKeyOf = (node) => {
  for (const n of ancestry(node))
    if (openOwnerKey.has(n.id)) return openOwnerKey.get(n.id);
  return null;
};

// ---- Subprogrammes ----------------------------------------------------------
const slotKey = (entity, section, number) => `${entity}|${section}|${number}`;
// Working groups, by entity, section and subprogramme number.
const slots = new Map(); // slotKey -> [group]
const unmatched = { mandates: [], open: [] };
/** Titles that name the same subprogramme: equal after normalising, equal
 * but for a trailing footnote letter ("…responsea"), or one a prefix of the
 * other (at least 20 characters: "… infrastructure" / "… infrastructure
 * development", "… outreach (formerly …)"). */
function sameTitle(a, b) {
  const x = normalize(a);
  const y = normalize(b);
  if (!x || !y) return false;
  if (x === y) return true;
  if (/[a-z]$/.test(a) && normalize(a.slice(0, -1)) === y) return true;
  if (/[a-z]$/.test(b) && normalize(b.slice(0, -1)) === x) return true;
  const [short, long] = x.length < y.length ? [x, y] : [y, x];
  return short.length >= 20 && long.startsWith(`${short} `);
}
function newGroup(entity, section, number, title) {
  const slot = slotKey(entity, section, number);
  const list = slots.get(slot) ?? [];
  const created = {
    entity,
    section,
    number,
    title,
    results: null,
    mandates: [],
    open: [],
  };
  list.push(created);
  slots.set(slot, list);
  return created;
}
/** The one group of a slot with this title; undefined when none or several. */
function titled(list, title) {
  const found = list.filter((g) => sameTitle(g.title, title));
  return found.length === 1 ? found[0] : undefined;
}
// 1. Results: one group per programme (its structure is the base).
for (const entity of results.entities) {
  const key = resultsEntityKey.get(entity.id);
  for (const programme of entity.subprogrammes) {
    const section = baseSection(programme.sections[0].section);
    const list = slots.get(slotKey(key, section, programme.number)) ?? [];
    if (list.some((g) => normalize(g.title) === normalize(programme.name)))
      throw new Error(
        `Two Results programmes for ${key} ${section}-${programme.number}`,
      );
    newGroup(key, section, programme.number, programme.name).results = {
      entity,
      programme,
    };
  }
}
// 2. Registry citations. The registry may cite a sub-heading of a
// subprogramme ("Subprogramme 9. … to the International Narcotics Control
// Board") or the bare number ("Subprogramme 6"): where the slot has exactly
// one programme, the number decides; where it has several, the title must.
for (const [symbol, entity, section, number, programme] of extract.citations) {
  if (number === null || number === undefined) continue;
  const key = keyOf(entity);
  const base = baseSection(section);
  const title = stripProgramme(programme);
  const list = slots.get(slotKey(key, base, number)) ?? [];
  const g =
    titled(list, title) ??
    (list.length === 1
      ? list[0]
      : list.length === 0
        ? newGroup(key, base, number, title || `Subprogramme ${number}`)
        : undefined);
  if (!g) {
    unmatched.mandates.push({ symbol, entity, section, programme });
    continue;
  }
  g.mandates.push({ symbol, section, programme });
}
// 3. Open UN budget nodes: the title must match (a numbered row of another
// title, such as an executive-direction line or the 2020–2025 structure, is
// not the programme of that number).
const openSubprogrammes = proposed.nodes.filter(
  (n) => n.kind === "subprogramme" && !n.entity,
);
for (const node of openSubprogrammes) {
  const key = ownerKeyOf(node);
  const section = baseSection(sectionNode(node)?.code);
  const number = Number(node.code);
  const title = stripProgramme(node.label);
  if (!key) {
    unmatched.open.push({
      node: node.id,
      title,
      reason: "no owning entity in Open UN data",
    });
    continue;
  }
  const list = slots.get(slotKey(key, section, number)) ?? [];
  const g =
    titled(list, title) ??
    (list.length === 0 ? newGroup(key, section, number, title) : undefined);
  if (!g) {
    unmatched.open.push({
      node: node.id,
      title,
      reason: `title differs from ${list.map((k) => `"${k.title}"`).join(", ")}`,
    });
    continue;
  }
  g.open.push(node);
}

// ---- Facets -----------------------------------------------------------------
const bigFour = ["GA", "SC", "ECOSOC", "HRC"];
const documents = extract.documents;
/** `query` opens the same scope on Mandates; `scope` says what it lists
 * ("subprogramme", or "entity" where the registry splits a subprogramme
 * into sub-headings and no one query covers exactly these documents). */
function mandatesFacet(symbols, query, scope) {
  const unique = [...new Set(symbols)];
  if (!unique.length) return null;
  const byBody = {
    GA: 0,
    SC: 0,
    ECOSOC: 0,
    HRC: 0,
    other: 0,
    notInRegistry: 0,
  };
  for (const symbol of unique) {
    const body = documents[symbol]?.[0];
    if (!documents[symbol]) byBody.notInRegistry += 1;
    else if (bigFour.includes(body)) byBody[body] += 1;
    else byBody.other += 1;
  }
  const examples = unique
    .filter((symbol) => documents[symbol])
    .map((symbol) => {
      const [body, year, title] = documents[symbol];
      return {
        symbol,
        title: cleanTitle(title),
        year: year ?? null,
        body: body ?? null,
      };
    })
    .sort(
      (a, b) =>
        (b.year ?? 0) - (a.year ?? 0) ||
        b.symbol.localeCompare(a.symbol, "en", { numeric: true }),
    )
    .slice(0, 5);
  return { count: unique.length, byBody, examples, query, scope };
}
/** Registry titles for display: the catalogue separator " : " becomes ": ",
 * runs of spaces collapse, a final full stop drops. The words stay. */
function cleanTitle(title) {
  if (!title) return null;
  const clean = title
    .replace(/\s+/g, " ")
    .replace(/ : /g, ": ")
    .replace(/\s*\.$/, "")
    .trim();
  return clean || null;
}
const mandatesQuery = (fields) => {
  const params = new URLSearchParams({
    ppb_version: "ppb2027",
    budget_document: "ppb",
    cited: "1",
    group: "0",
  });
  for (const [name, value] of Object.entries(fields))
    if (value) params.set(name, value);
  return params.toString();
};

const fundingKeys = ["regular_budget", "other_assessed", "extrabudgetary"];
function resourceLine(node, label) {
  const spent = expenditureById.get(node.id);
  const source = node.metricSources?.proposed?.regular_budget?.[0];
  const values = spent
    ? Object.fromEntries(
        fundingKeys
          .filter((key) => typeof spent.values?.[key] === "number")
          .map((key) => [key, spent.values[key]]),
      )
    : null;
  return {
    nodeId: node.id,
    label,
    proposed:
      typeof node.values?.regular_budget === "number"
        ? {
            amount: node.values.regular_budget,
            source: source ? { symbol: source.symbol, url: source.url } : null,
          }
        : null,
    expenditure:
      values && Object.keys(values).length
        ? {
            values,
            // Open UN's own node total (all funding sources of this one
            // node, basis derived_available_funding_sum), as its zoom panel
            // shows it.
            amount: typeof spent.amount === "number" ? spent.amount : null,
            ...(spent.chf ? { chf: spent.chf } : {}),
            completeness: spent.completeness ?? null,
          }
        : null,
  };
}
const nonzero = (node) =>
  (node.amount ?? 0) > 0 || (expenditureById.get(node.id)?.amount ?? 0) > 0;
const fundsOf = (line) =>
  new Set([
    ...(line.proposed?.amount ? ["regular_budget"] : []),
    ...Object.entries(line.expenditure?.values ?? {})
      .filter(([, value]) => value)
      .map(([fund]) => fund),
  ]);
function resourcesFacet(nodes, labelOf) {
  if (!nodes.length) return null;
  // Zero-amount twins (a ghost row next to the real one) drop out.
  let kept = nodes.some(nonzero) ? nodes.filter(nonzero) : nodes.slice(0, 1);
  kept = [...new Map(kept.map((n) => [n.id, n])).values()];
  let lines = kept.map((node) => ({
    ...resourceLine(node, labelOf(node)),
    nodeIds: [node.id],
  }));
  // Twins that print different funding sources of one subprogramme (OCHA
  // and ODA print the extrabudgetary row apart from the regular-budget row)
  // become one line: each figure keeps its own node, nothing is added.
  if (lines.length === 2) {
    const [a, b] = lines;
    const overlap = [...fundsOf(a)].some((fund) => fundsOf(b).has(fund));
    if (!overlap) {
      const main =
        (a.proposed?.amount ?? 0) >= (b.proposed?.amount ?? 0) ? a : b;
      const other = main === a ? b : a;
      lines = [
        {
          ...main,
          nodeIds: [main.nodeId, other.nodeId],
          expenditure: {
            values: Object.fromEntries(
              fundingKeys
                .map((fund) => [
                  fund,
                  main.expenditure?.values[fund] ||
                    other.expenditure?.values[fund],
                ])
                .filter(([, value]) => typeof value === "number"),
            ),
            // Two nodes: Open UN prints no single total; none is made here.
            amount: null,
            completeness:
              main.expenditure?.completeness ??
              other.expenditure?.completeness ??
              null,
          },
        },
      ];
    }
  }
  if (lines.length === 1) lines[0].label = null;
  return { lines };
}
const resourceMeta = {
  proposed: {
    year: proposed.meta.year,
    label: `${proposed.meta.year} proposed regular budget`,
    scope: proposed.meta.scopeLabel,
    sourceDocument: proposed.meta.metrics.proposed.sourceDocument,
    currency: proposed.meta.currency,
  },
  expenditure: {
    year: expenditure.meta.year,
    label: `${expenditure.meta.year} expenditure`,
    totalLabel: `${expenditure.meta.year} expenditure, all funding sources`,
    scope: expenditure.meta.scopeLabel,
    currency: expenditure.meta.currency,
    // The labels of Open UN's zoom panel (src/components/zoom-treemap/
    // PpbPanel.tsx FUNDING_LABELS); checked against that file below.
    fundingSources: {
      regular_budget: "Regular budget",
      other_assessed: "Other assessed contributions",
      extrabudgetary: "Voluntary (extrabudgetary) contributions",
    },
  },
};

{
  // The funding-source names must be Open UN's, word for word.
  const panel = readFileSync(
    resolve(openRoot, "src/components/zoom-treemap/PpbPanel.tsx"),
    "utf8",
  );
  for (const [key, label] of Object.entries(
    resourceMeta.expenditure.fundingSources,
  ))
    assert.ok(
      panel.includes(`${key}: ${JSON.stringify(label)}`),
      `Open UN PpbPanel.tsx has no label ${key}: "${label}"`,
    );
}

const deliverables = deliverablesIn.json.records;
/** The id of a result on this site (?result=<id>): the same sha256 as
 * src/lib/budget-result-index.ts. */
const resultId = (kind, result) =>
  createHash("sha256")
    .update(
      JSON.stringify([
        "ppb-result",
        kind,
        result.symbol,
        result.label,
        result.title,
      ]),
    )
    .digest("hex");
/** `contents`: budget text sections, each with the id of its subprogramme
 * (undefined for the entity overview). */
function resultsFacet(entity, contents, programmeId) {
  const items = contents.flatMap(({ section }) =>
    ["performance", "planned"].flatMap((kind) =>
      section[kind].map((result) => ({
        kind,
        result,
        id: resultId(kind, result),
        achievement: resultAchievement(result, results.edition),
      })),
    ),
  );
  const delivered = deliverables.filter(
    (record) =>
      record.entity.id === entity.id &&
      (programmeId === undefined || record.subprogramme?.id === programmeId),
  ).length;
  if (!items.length && !delivered) return null;
  const examples = items
    .filter(({ result }) => result.title)
    .map((item, index) => ({ ...item, index }))
    .sort(
      (a, b) =>
        Number(!a.achievement) - Number(!b.achievement) || a.index - b.index,
    )
    .slice(0, 4)
    .map(({ kind, result, id, achievement }) => ({
      id,
      title: heading(result.title),
      kind,
      achieved: Boolean(achievement),
      year: achievement ? achievement.year : results.edition,
    }));
  const achieved = items.filter((item) => item.achievement).length;
  return {
    results: items.length,
    achieved,
    newForBudgetYear: items.length - achieved,
    deliverables: delivered,
    examples,
    entityId: entity.id,
    ...(programmeId ? { programmeId } : {}),
  };
}

// ---- Sections, parts, priority areas ---------------------------------------
const sectionInfo = new Map();
for (const section of results.budgetSections)
  sectionInfo.set(section.section.toUpperCase(), {
    title: section.title,
    part: section.part ? `${section.part.number}. ${section.part.title}` : null,
  });
for (const node of proposed.nodes.filter((n) => n.tier === "section")) {
  const key = baseSection(node.code);
  if (sectionInfo.has(key)) continue;
  const part = partNode(node);
  sectionInfo.set(key, {
    title: node.label,
    part: part ? `${part.code}. ${part.label}` : null,
  });
}
const priorityShort = new Map(
  photos.photos.map((photo) => [photo.priority, photo.webTitle]),
);
const priority = (name, from) =>
  name ? { name, short: priorityShort.get(name) ?? name, from } : null;
// An entity without its own priority area takes the area of the Results
// entities in its first section, when they all agree.
const sectionPriority = new Map();
for (const record of entities.values()) {
  if (!record.priority) continue;
  for (const section of record.sections) {
    const set = sectionPriority.get(section) ?? new Set();
    set.add(record.priority);
    sectionPriority.set(section, set);
  }
}
const sortSections = (list) =>
  [...list].sort((a, b) => a.localeCompare(b, "en", { numeric: true }));

// ---- Assemble ---------------------------------------------------------------
const out = { entities: {}, subprogrammes: {}, bySectionNumber: {} };
const citationsOf = (key) =>
  extract.citations.filter((row) => keyOf(row[1]) === key);
const apiCounts = mandatesApiIn.json.subprogrammes;
const comparison = { same: 0, differ: [] };

for (const record of [...entities.values()].sort((a, b) =>
  a.key.localeCompare(b.key),
)) {
  const sections = sortSections([...record.sections].filter(Boolean));
  const name =
    record.names.results ??
    record.names.open ??
    record.names.mandates ??
    record.code;
  const ownPriority = record.priority
    ? priority(record.priority, "results")
    : (() => {
        const set = sectionPriority.get(sections[0]);
        return set?.size === 1 ? priority([...set][0], "section") : null;
      })();
  const cited = citationsOf(record.key);
  const citedSections = [...new Set(cited.map((row) => row[2]))];
  const facets = {
    mandates: mandatesFacet(
      cited.map((row) => row[0]),
      mandatesQuery({
        section: citedSections.length === 1 ? citedSections[0] : null,
        entity: cited[0]?.[1],
      }),
      "entity",
    ),
    resources: resourcesFacet(record.openNodes, (node) => {
      const section = sectionNode(node);
      return node === section
        ? `Section ${section.code}, ${section.label}`
        : `${node.label} (section ${section?.code})`;
    }),
    results: record.results
      ? resultsFacet(record.results, [
          ...siteEntity(record.results).overview.map((section) => ({
            section,
          })),
          ...siteEntity(record.results).subprogrammes.flatMap((p) =>
            p.sections.map((section) => ({ section, subprogrammeId: p.id })),
          ),
        ])
      : null,
  };
  out.entities[record.key] = {
    key: record.key,
    code: record.code,
    name,
    kind: record.kind ?? "entity",
    inSystemchart: record.inSystemchart,
    sections: sections.map((section) => ({
      section,
      title: sectionInfo.get(section)?.title ?? null,
      part: sectionInfo.get(section)?.part ?? null,
    })),
    priority: ownPriority,
    subprogrammes: [],
    facets,
  };
}

for (const list of slots.values()) {
  // Order within one entity/section/number: the Results programme without a
  // suffix first, then the others; only the first gets the plain key.
  list.sort(
    (a, b) =>
      Number(Boolean(b.results)) - Number(Boolean(a.results)) ||
      (a.results?.programme.id.length ?? 99) -
        (b.results?.programme.id.length ?? 99) ||
      b.mandates.length - a.mandates.length,
  );
  list.forEach((g, index) => {
    let sp = `${g.section}-${g.number}`;
    if (index) sp += `-${slug(g.title) || index + 1}`;
    if (out.subprogrammes[`${g.entity}:${sp}`]) sp += `-${index + 1}`;
    const key = `${g.entity}:${sp}`;
    if (out.subprogrammes[key]) throw new Error(`Duplicate key ${key}`);
    const entity = out.entities[g.entity];
    const symbols = g.mandates.map((m) => m.symbol);
    const scopes = [
      ...new Map(
        g.mandates.map((m) => [`${m.section}|${m.programme}`, m]),
      ).values(),
    ];
    const registryEntity = extract.citations.find(
      (row) => keyOf(row[1]) === g.entity,
    )?.[1];
    const facets = {
      mandates: mandatesFacet(
        symbols,
        scopes.length === 1
          ? mandatesQuery({
              section: scopes[0].section,
              entity: registryEntity,
              subprogramme: scopes[0].programme,
            })
          : mandatesQuery({
              section:
                new Set(scopes.map((m) => m.section)).size === 1
                  ? scopes[0]?.section
                  : null,
              entity: registryEntity,
            }),
        scopes.length === 1 ? "subprogramme" : "entity",
      ),
      resources: resourcesFacet(
        g.open,
        (node) => byId.get(node.parentId)?.label ?? node.id,
      ),
      results: g.results
        ? resultsFacet(
            g.results.entity,
            g.results.programme.sections.map((section) => ({
              section,
              subprogrammeId: g.results.programme.id,
            })),
            g.results.programme.id,
          )
        : null,
    };
    if (g.results && facets.mandates) {
      const api = apiCounts[`${g.results.entity.id}:${g.results.programme.id}`];
      if (api?.length === 1) {
        if (api[0].count === facets.mandates.count) comparison.same += 1;
        else
          comparison.differ.push({
            key,
            api: api[0].count,
            extract: facets.mandates.count,
          });
      }
    }
    out.subprogrammes[key] = {
      key,
      entity: g.entity,
      sp,
      section: g.section,
      sectionTitle: sectionInfo.get(g.section)?.title ?? null,
      part: sectionInfo.get(g.section)?.part ?? null,
      number: g.number,
      title: heading(g.results?.programme.name ?? g.title),
      priority: entity.priority,
      facets,
    };
    entity.subprogrammes.push(key);
    const plain = `${g.section}-${g.number}`;
    (out.bySectionNumber[plain] ??= []).push(key);
  });
}
for (const entity of Object.values(out.entities))
  entity.subprogrammes.sort((a, b) => {
    const x = out.subprogrammes[a];
    const y = out.subprogrammes[b];
    return (
      x.section.localeCompare(y.section, "en", { numeric: true }) ||
      x.number - y.number ||
      x.sp.length - y.sp.length
    );
  });
// Only the ambiguous section-number pairs are listed.
for (const [plain, keys] of Object.entries(out.bySectionNumber))
  if (keys.length < 2) delete out.bySectionNumber[plain];

// ---- Checks against the other crosswalks ------------------------------------
// Open's own crosswalk (node -> Results programme) must agree with ours.
const nodeToRecord = new Map();
for (const record of Object.values(out.subprogrammes))
  for (const line of record.facets.resources?.lines ?? [])
    for (const id of line.nodeIds) nodeToRecord.set(id, record);
const crosswalkCheck = { agree: 0, disagree: [], notHere: [] };
for (const [nodeId, entry] of Object.entries(crosswalk.subprogrammes)) {
  if (!entry.results) continue;
  const record = nodeToRecord.get(nodeId);
  if (!record) {
    crosswalkCheck.notHere.push(nodeId);
    continue;
  }
  const facet = record.facets.results;
  if (
    facet?.entityId === entry.results.entityId &&
    facet.programmeId === entry.results.programmeId
  )
    crosswalkCheck.agree += 1;
  else
    crosswalkCheck.disagree.push({
      nodeId,
      open: entry.results,
      here: record.key,
    });
}

// ---- Write --------------------------------------------------------------------
const subprogrammes = Object.values(out.subprogrammes);
const entityList = Object.values(out.entities);
const count = (list, facet) => list.filter((r) => r.facets[facet]).length;
const all3 = (list) =>
  list.filter(
    (r) => r.facets.mandates && r.facets.resources && r.facets.results,
  ).length;
const stats = {
  entities: {
    total: entityList.length,
    mandates: count(entityList, "mandates"),
    resources: count(entityList, "resources"),
    results: count(entityList, "results"),
    allThree: all3(entityList),
    notInSystemchart: entityList
      .filter((e) => !e.inSystemchart)
      .map((e) => e.key),
  },
  subprogrammes: {
    total: subprogrammes.length,
    mandates: count(subprogrammes, "mandates"),
    resources: count(subprogrammes, "resources"),
    results: count(subprogrammes, "results"),
    allThree: all3(subprogrammes),
    ambiguousSectionNumbers: Object.keys(out.bySectionNumber).length,
    resourcesWithSeveralLines: subprogrammes
      .filter((r) => (r.facets.resources?.lines.length ?? 0) > 1)
      .map((r) => r.key),
  },
  openSubprogrammeNodes: openSubprogrammes.length,
  openNodesNotUsed: unmatched.open,
  mandatesCitationsNotUsed: unmatched.mandates,
  openCrosswalk: {
    agree: crosswalkCheck.agree,
    disagree: crosswalkCheck.disagree,
    notHere: crosswalkCheck.notHere,
  },
  mandatesApiVsExtract: comparison,
  codesNotInSystemchart: unmatchedCodes,
};
const snapshot = {
  schemaVersion: 1,
  edition: results.edition,
  preparedAt: new Date().toISOString(),
  keys: {
    entity:
      "Upper-case systemchart code as the Mandate Registry cites it (DESA, UN-HABITAT); Results and Open UN codes map to it by code, alias or exact name.",
    subprogramme:
      "<section>-<number> inside an entity (9-1); a second title under the same entity, section and number adds -<title slug>. A section-number pair alone is ambiguous where bySectionNumber lists it.",
  },
  definitions: {
    mandates:
      "Distinct documents cited in the proposed programme budget 2027 (origin PPB 2027) at this entity or subprogramme. Bodies from the registry (ppb_body); 'other' = any other body, 'notInRegistry' = cited symbol without a registry record. Counts of different records overlap and must not be added.",
    resources:
      "Open UN programme budget data, the same budget node in two datasets that are never added: the 2027 proposed regular budget and the 2025 expenditure by funding source. Several lines = several budget nodes (e.g. duty stations), shown apart, never summed.",
    results:
      "Results (2025 achievements and 2027 plans) and deliverables of the programme budget 2027 in UN Results' own data.",
  },
  resourceMeta,
  sources: {
    results: { file: resultsFile, sha256: resultsIn.sha256 },
    deliverables: { file: deliverablesFile, sha256: deliverablesIn.sha256 },
    mandates: {
      file: mandatesExtractFile,
      sha256: mandatesIn.sha256,
      extractedAt: extract.extractedAt,
      origin: extract.source,
    },
    mandatesApi: { file: mandatesApiFile, sha256: mandatesApiIn.sha256 },
    openProposed: {
      repository: "https://github.com/united-nations/open",
      file: openProposedFile,
      sha256: proposedIn.sha256,
    },
    openExpenditure: {
      repository: "https://github.com/united-nations/open",
      file: openExpenditureFile,
      sha256: expenditureIn.sha256,
    },
    openCrosswalk: { file: openCrosswalkFile, sha256: crosswalkIn.sha256 },
  },
  stats: {
    entities: stats.entities,
    subprogrammes: stats.subprogrammes,
  },
  entities: out.entities,
  subprogrammes: out.subprogrammes,
  bySectionNumber: out.bySectionNumber,
};
// A small index for this site's panels: Results entity id (and
// "<entity id>:<programme id>") -> backbone entity key and subprogramme "sp".
const resultsIndex = {};
for (const entity of Object.values(out.entities))
  if (entity.facets.results)
    resultsIndex[entity.facets.results.entityId] = { entity: entity.key };
for (const record of Object.values(out.subprogrammes)) {
  const facet = record.facets.results;
  if (facet?.programmeId)
    resultsIndex[`${facet.entityId}:${facet.programmeId}`] = {
      entity: record.entity,
      sp: record.sp,
    };
}
writeFileSync(
  "data/programme-backbone-results-index.json",
  `${JSON.stringify(resultsIndex, null, 2)}\n`,
);
const text = `${JSON.stringify(snapshot)}\n`;
writeFileSync("data/programme-backbone.json", text);
const digest = sha(text);
writeFileSync(
  "data/programme-backbone.json.sha256",
  `${digest}  programme-backbone.json\n`,
);
console.log(JSON.stringify(stats, null, 2));
console.log(
  `Wrote data/programme-backbone.json (${(text.length / 1024).toFixed(0)} KB, sha256 ${digest})`,
);
