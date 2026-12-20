// Site search (src/lib/search, src/components/search): ported from Open
// UN's src/lib/tests/search.test.mjs. The index is built by static route
// handlers (no committed file), so "fresh" means: the build is
// deterministic and every record and target matches the data the pages
// read today.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { gzipSync } from "node:zlib";
import { moduleAt } from "./moduleAt.mjs";

const {
  buildSearchIndex,
  buildDeliverablesIndex,
  buildTextIndex,
  COMMON_NAMES,
  DELIVERABLE_LABEL_MAX,
  deliverableLabel,
  deliverableQuery,
  isDeliverableOffice,
} = await moduleAt("src/lib/search/build-index.ts");
const { dialogGroups, firstHitValue } = await moduleAt(
  "src/lib/search/dialog.ts",
);
const { siteSections } = await moduleAt("src/components/site/sections.ts");
const {
  budgetTree,
  fold,
  prepare,
  resultsQueryTarget,
  sameRoute,
  search,
  targetHref,
  targetParams,
  SEARCH_EXAMPLES,
  SEARCH_TYPES,
} = await moduleAt("src/lib/search/index.ts");
const { prepareTexts, searchTexts, foldIndexed, snippet } = await moduleAt(
  "src/lib/search/text.ts",
);
const { panelFromSearch } = await moduleAt(
  "src/components/variants/n6-stories/panel-url.ts",
);
const { landingChapter } = await moduleAt(
  "src/components/variants/n6-stories/landing.ts",
);
const { slugify, placeKeys } = await moduleAt(
  "src/components/variants/shared/sentence/sentence-filter.ts",
);
const { m49CountryRegions } = await moduleAt("src/lib/m49-regions.ts");
const { formatBudgetHeading } = await moduleAt("src/lib/budget-text.ts");
const { taggedEntities } = await moduleAt("src/lib/tagged-budget-results.ts");
const { displayLocationCodes } = await moduleAt(
  "src/lib/result-location-coverage.ts",
);
const { indexedBudgetResults } = await moduleAt(
  "src/lib/budget-result-index.ts",
);
const { budgetEntities, entityArea, findBudgetEntity } = await moduleAt(
  "src/lib/programme-budget.ts",
);
const { programmeUnitKey } = await moduleAt("src/lib/secretariat-context.ts");
const { entities } = await moduleAt("src/components/system-orgs/model.ts");
const { isOffice, narrativeBody } = await moduleAt(
  "src/components/deliverable-variants/shared/data.ts",
);
const { normalizeSearchText, searchTerms } = await moduleAt(
  "src/lib/search-text.ts",
);

const read = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const core = buildSearchIndex();
const deliverables = buildDeliverablesIndex();
const texts = buildTextIndex();
const gzip = (data) =>
  gzipSync(JSON.stringify(data), { level: 9 }).length / 1024;

test("the build is deterministic, ids are unique, every record has a target", () => {
  assert.equal(JSON.stringify(buildSearchIndex()), JSON.stringify(core));
  assert.equal(
    JSON.stringify(buildDeliverablesIndex()),
    JSON.stringify(deliverables),
  );
  assert.equal(JSON.stringify(buildTextIndex()), JSON.stringify(texts));
  const records = [...core.records, ...deliverables.records];
  const ids = records.map((record) => record.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const record of records) {
    assert.ok(record.type in SEARCH_TYPES, record.id);
    assert.notEqual(record.type, "text", record.id);
    assert.ok(record.label.trim(), record.id);
    assert.ok(record.targets.length > 0, record.id);
  }
  const textIds = texts.records.map((record) => record.id);
  assert.equal(new Set(textIds).size, textIds.length);
  for (const record of texts.records) {
    assert.ok(record.parts.length > 0, record.id);
    for (const [heading, text] of record.parts) {
      assert.ok(heading && text.trim(), record.id);
      assert.doesNotMatch(text, /\s{2}/, `${record.id}: white space`);
    }
  }
});

test("the search files stay small (loaded on demand)", () => {
  // Core: on the first open of the dialog.
  // 140 KB: most of the core is the 951 result keys (sha256, which do not
  // compress) and titles. Short keys would need a lookup on the Results
  // page (a second id scheme and a new failure mode) for about 25 KB.
  assert.ok(gzip(core) <= 140, `core ${gzip(core).toFixed(1)} KB gzip`);
  // Deliverables: right after the core.
  assert.ok(
    gzip(deliverables) <= 130,
    `deliverables ${gzip(deliverables).toFixed(1)} KB gzip`,
  );
  // Programme texts: on the first query with three characters.
  assert.ok(gzip(texts) <= 300, `texts ${gzip(texts).toFixed(1)} KB gzip`);
  for (const record of deliverables.records)
    assert.ok(record.label.length <= DELIVERABLE_LABEL_MAX + 1, record.id);
});

const rows = [...indexedBudgetResults.values()].flat();
const units = new Map();
for (const row of rows)
  if (!units.has(programmeUnitKey(row)))
    units.set(programmeUnitKey(row), {
      entity: row.reference.entity,
      subprogramme: row.reference.context.subprogramme?.id,
      section: row.location.section,
    });
const ofType = (type) => core.records.filter((record) => record.type === type);

test("the counts are those of the data", () => {
  assert.equal(ofType("result").length, rows.length);
  assert.equal(
    ofType("budget").filter((record) => record.id.startsWith("programme:"))
      .length,
    budgetEntities.reduce(
      (sum, entity) => sum + entity.subprogrammes.length,
      0,
    ),
  );
  assert.equal(ofType("organization").length, entities.length);
  const manifest = read("public/data/uninfo/plans/manifest.json");
  // Places: every country team, plus the other places with results.
  assert.equal(
    ofType("country").filter((record) => record.id.startsWith("country:"))
      .length,
    Object.keys(manifest.countries).length,
  );
  for (const record of ofType("country"))
    assert.ok(record.targets.length > 0, record.id);
  const results = read("data/system-results-2025.json").results;
  // Not the results of organizations that left the page.
  const left = new Set(
    read("data/system-entities.json").removed.map(({ code }) => code),
  );
  assert.equal(
    ofType("orgResult").length,
    results.filter((result) => result.reviewed && !left.has(result.code))
      .length,
  );
  const lines = read("public/data/secretariat-deliverables-2027.json").records;
  // One record per text the page shows (a heading-only line by its heading).
  const labels = new Set(
    lines.map(
      (line) => deliverableLabel(line) || line.title.replace(/:$/, "").trim(),
    ),
  );
  assert.equal(deliverables.records.length, labels.size);
  assert.equal(
    ofType("page").length,
    1 + siteSections.reduce((sum, section) => sum + section.pages.length, 0),
  );
});

test("budget structure nests section → office → subprogramme", () => {
  const byId = new Map(ofType("budget").map((record) => [record.id, record]));
  for (const record of byId.values()) {
    const kind = record.id.split(":")[0];
    const parent = record.parent ? byId.get(record.parent) : undefined;
    if (kind === "section") assert.equal(record.parent, undefined);
    else {
      assert.ok(parent, `${record.id}: parent ${record.parent}`);
      assert.equal(
        parent.id.split(":")[0],
        kind === "office" ? "section" : "office",
        record.id,
      );
    }
  }
  const dppa =
    byId.get("programme:dppa:2") ??
    [...byId.values()].find((record) =>
      record.id.startsWith("programme:dppa:"),
    );
  const rowsOf = budgetTree([dppa], byId);
  assert.deepEqual(
    rowsOf.map((row) => [row.record.id, row.depth, row.hit]),
    [
      ["section:3", 0, false],
      ["office:3:dppa", 1, false],
      [dppa.id, 2, true],
    ],
  );
  assert.deepEqual(rowsOf[2].path, [
    byId.get("section:3").label,
    byId.get("office:3:dppa").label,
  ]);
});

/** Independent check that the page of a target opens it: the key is one
 * the page reads, and the value names something the page has. */
function resolver() {
  const resultIds = new Set(rows.map((row) => row.reference.id));
  const budget = read("data/secretariat-expenditure-2025.json");
  const sections = new Set([
    ...Object.keys(budget.sections).map((id) => id.replace("section:", "")),
    ...[...units.values()].map((unit) => unit.section),
  ]);
  const chapters = [
    ...new Set(
      rows.map((row) => entityArea(findBudgetEntity(row.reference.entity))),
    ),
  ].map((name) => ({ id: name, slugs: [slugify(name)] }));
  const lines = read("public/data/secretariat-deliverables-2027.json").records;
  const offices = new Set(lines.map((line) => line.entity.id));
  // The lines of a deliverable record: those with its label (the record
  // id is that of its first line).
  const byRecord = new Map(
    [
      ...Map.groupBy(
        lines,
        (line) => deliverableLabel(line) || line.title.replace(/:$/, "").trim(),
      ).values(),
    ].map((list) => [`deliverable:${list[0].id}`, list]),
  );
  const ownLines = (record) => {
    const own = byRecord.get(record.id);
    assert.ok(own, `${record.id}: no lines`);
    return own.map((line) => line.id);
  };
  // searchText of src/components/deliverable-variants/shared/filter.ts.
  const lineTexts = lines.map((item) =>
    normalizeSearchText(
      `${item.kind === "narrative" ? narrativeBody(item) : item.title} ${item.entity.name} ${item.entity.code ?? ""} ${item.standardizedSubcategory ?? ""} ${item.unit} ${item.programme} ${item.subprogramme?.name ?? ""} ${item.category}`,
    ),
  );
  const orgs = new Set(entities.map((entity) => entity.code));
  const countries = read("public/data/uninfo/plans/manifest.json").countries;
  // The place keys of the Results page's place filter (placeKeys).
  const regions = m49CountryRegions();
  const places = new Set(
    taggedEntities.flatMap((entity) =>
      entity.results.flatMap((result) =>
        Array.isArray(result.locations) &&
        rows.some((row) => row.reference.id === result.id)
          ? [
              ...placeKeys(
                { locations: displayLocationCodes(result.locations) },
                regions,
              ),
            ]
          : [],
      ),
    ),
  );
  const panel = (key, value) =>
    panelFromSearch(`?${new URLSearchParams({ [key]: value })}`);
  return {
    "/secretariat/results/": {
      in: (value) => places.has(value),
      for: (value) =>
        taggedEntities.some((entity) =>
          entity.results.some(
            (result) =>
              rows.some((row) => row.reference.id === result.id) &&
              result.beneficiaries.some(
                (group) => formatBudgetHeading(group) === value,
              ),
          ),
        ),
      result: (value) =>
        resultIds.has(value) && panel("result", value).kind === "result",
      programme: (value) =>
        units.has(value) && panel("programme", value).kind === "unit",
      office: (value) => {
        const level = panel("office", value);
        const section = level.section.replace("section:", "");
        // hasOfficeLevel: the office runs a subprogramme in that section.
        return [...units.values()].some(
          (unit) =>
            unit.entity === level.entity &&
            unit.section === section &&
            unit.subprogramme,
        );
      },
      section: (value) =>
        sections.has(value) &&
        Boolean(budget.openNodes[`section-${value}`]?.parentId) &&
        panel("section", value).kind === "section",
      about: (value) => landingChapter(`?about=${value}`, chapters) !== null,
    },
    "/secretariat/deliverables/": {
      by: (value) => value.startsWith("entity:") && offices.has(value.slice(7)),
      // The lines the page shows for ?q= (and ?by=): the record's own
      // lines must be among them.
      q: (value, params, record) => {
        const terms = searchTerms(value);
        const by = params.get("by")?.replace(/^entity:/, "");
        const shown = new Set(
          lines
            .filter(
              (line, index) =>
                (!by || line.entity.id === by) &&
                terms.every((term) => lineTexts[index].includes(term)),
            )
            .map((line) => line.id),
        );
        return ownLines(record).every((id) => shown.has(id));
      },
    },
    "/system/organizations/": { org: (value) => orgs.has(value) },
    "/secretariat/peacekeeping/": {
      mission: (value) =>
        read("data/peacekeeping-2026-27.json").missions.some(
          (m) => m.id === value,
        ),
    },
    "/system/country-teams/": {
      country: (value) => Object.hasOwn(countries, value),
    },
  };
}

test("every target opens: a page that exists and a key its page reads", () => {
  const resolve = resolver();
  const targets = [
    ...[...core.records, ...deliverables.records].flatMap((record) =>
      record.targets.map((target) => [record.id, target]),
    ),
    ...texts.records.map((record) => [record.id, record.target]),
  ];
  const records = new Map(
    [...core.records, ...deliverables.records].map((record) => [
      record.id,
      record,
    ]),
  );
  for (const [id, target] of targets) {
    const [route, key, value, label] = target;
    assert.ok(route.startsWith("/") && route.endsWith("/"), `${id}: ${route}`);
    assert.ok(
      fs.existsSync(path.join("src/app", route, "page.tsx")),
      `${id}: no page for ${route}`,
    );
    assert.ok(label, id);
    if (!key) {
      assert.equal(value, "", id);
      assert.equal(targetHref(target), route);
      continue;
    }
    const params = new URLSearchParams(targetParams(target));
    for (const [name, given] of params) {
      const check = resolve[route]?.[name];
      assert.ok(check, `${id}: ${route} does not read ?${name}=`);
      assert.ok(
        check(given, params, records.get(id)),
        `${id}: ${targetHref(target)} opens nothing`,
      );
    }
  }
});

test("the pages react to a key set on the same page (popstate)", () => {
  const source = (file) => fs.readFileSync(file, "utf8");
  // The panels of the Results page; its area (?about=) is a filter of the
  // sentence, which follows the URL (url-state.ts, below).
  const view = source("src/components/variants/n6-stories/View.tsx");
  assert.match(view, /panelOnPopstate\(/);
  assert.match(view, /topicChoice: true/);
  // The country page read ?country= once; now also on popstate.
  assert.match(
    source("src/components/CountryResultsFrameworks.tsx"),
    /addEventListener\("popstate"/,
  );
  // ?org= and the Deliverables filter follow the URL (popstate).
  assert.match(
    source("src/components/system-orgs/OrganizationsExplorer.tsx"),
    /useUrlSearch\(\)/,
  );
  assert.match(
    source("src/components/deliverable-variants/shared/filter.ts"),
    /useUrlSearch\(\)/,
  );
  assert.match(
    source("src/components/variants/shared/sentence/url-state.ts"),
    /addEventListener\("popstate"/,
  );
  // ?mission= follows the URL (useSearchParams, which Next.js syncs with
  // pushState and popstate).
  assert.match(
    source("src/components/peacekeeping/Peacekeeping.tsx"),
    /useSearchParams\(\)/,
  );
});

test("deliverable labels are the texts the page shows", () => {
  const lines = read("public/data/secretariat-deliverables-2027.json").records;
  for (const line of lines) {
    if (line.kind === "narrative")
      assert.equal(deliverableLabel(line), narrativeBody(line), line.id);
    assert.equal(isDeliverableOffice(line.entity), isOffice(line.entity));
  }
  assert.equal(
    deliverableQuery("one two three four five six seven eight nine ten eleven"),
    "one two three four five six seven eight nine ten",
  );
});

const prepared = prepare([...core.records, ...deliverables.records]);
const top = (query) => search(prepared, query)[0]?.records[0];

test("matcher: acronyms, diacritics, section numbers and ISO codes", () => {
  assert.equal(fold("Côte d’Ivoire"), "cote divoire");
  assert.equal(top("DPPA")?.id, "office:3:dppa");
  assert.equal(top("dppa")?.id, "office:3:dppa");
  assert.equal(top("UNICEF")?.id, "org:UNICEF");
  assert.equal(top("Section 3")?.id, "section:3");
  assert.equal(top("GHA")?.id, "country:GHA");
  assert.equal(top("ghan")?.id, "country:GHA");
  assert.equal(top("cote")?.label, "Côte d'Ivoire");
  assert.equal(top("Syria")?.id, "country:SYR");
  // Places (user feedback, 11 Dec 2026): a country offers its country
  // team and the UN Secretariat results there; a region its results.
  const sudan = core.records.find((record) => record.id === "country:SDN");
  assert.deepEqual(
    sudan.targets.map((target) => [target[1], target[2]]),
    [
      ["country", "SDN"],
      ["in", "SD"],
    ],
  );
  assert.match(sudan.context, /^UN country team · \d+ UN Secretariat results$/);
  assert.equal(top("Western Asia")?.id, "place:subregion:Western Asia");
  assert.equal(top("Africa")?.id, "place:region:Africa");
  assert.equal(
    top("UK")?.label,
    "United Kingdom of Great Britain and Northern Ireland",
  );
  assert.equal(
    search(prepared, "women").find((group) => group.type === "who")?.records[0]
      .id,
    "who:women-and-girls",
  );
  assert.equal(top("deliverables")?.id, "page:/secretariat/deliverables/");
  // "Human rights" is a section and a priority area: both groups show.
  const humanRights = search(prepared, "human rights");
  assert.equal(humanRights[0].records[0].id, "section:24");
  assert.ok(humanRights.some((group) => group.type === "area"));
  assert.deepEqual(search(prepared, "   "), []);
  // Country teams: the page's UN names as labels (CT-05, 17 Dec 2026);
  // the UN INFO (ISO) names and common names stay as aliases.
  for (const name of Object.keys(COMMON_NAMES))
    assert.ok(
      core.records.some(
        (record) =>
          record.id.startsWith("country:") &&
          (record.label === name || record.aliases?.includes(name)),
      ),
      `COMMON_NAMES: ${name}`,
    );
  assert.equal(top("Kosovo")?.label, "Kosovo (under UNSC resolution 1244)");
  assert.equal(top("Turkey")?.label, "Türkiye");
  assert.equal(top("Turkiye")?.id, "country:TUR");
  assert.equal(top("Moldova")?.label, "Republic of Moldova");
  assert.equal(top("occupied Palestinian")?.label, "State of Palestine");
  assert.deepEqual(
    core.records
      .find((record) => record.id === "country:TUR")
      .targets.map((target) => target[3]),
    ["Country team", "UN Secretariat results in Türkiye"],
  );
  // Singapore: no plan of its own; its entry also opens the team in
  // Malaysia that covers it.
  assert.ok(
    top("Singapore")?.targets.some(
      ([href, key, value]) =>
        href === "/system/country-teams/" &&
        key === "country" &&
        value === "MYS",
    ),
  );
});

test("matcher ranks exact code over prefix over word start over substring", () => {
  const records = [
    { id: "a", type: "page", label: "Xylophone fund", targets: [] },
    { id: "b", type: "page", label: "Fund for xylo", targets: [] },
    { id: "c", type: "page", label: "Big funds", code: "XY", targets: [] },
    { id: "d", type: "page", label: "Paxylo", targets: [] },
  ];
  const order = search(prepare(records), "xyl")[0].records.map((r) => r.id);
  assert.deepEqual(order, ["a", "b", "d"]);
  const code = search(prepare(records), "xy")[0].records.map((r) => r.id);
  assert.deepEqual(code, ["c", "a", "b"]);
});

test("long labels: a hit near the start ranks first within its score", () => {
  const records = [
    {
      id: "late",
      type: "result",
      label: `Short ${"word ".repeat(10)}elections held`,
      targets: [],
    },
    {
      id: "early",
      type: "result",
      label: `Elections supported in ${"many ".repeat(12)}countries`,
      targets: [],
    },
  ];
  const order = search(prepare(records), "elections")[0].records;
  assert.deepEqual(
    order.map((record) => record.id),
    ["early", "late"],
  );
});

test("inside-word matches need 3 characters", () => {
  const records = prepare([
    { id: "a", type: "page", label: "Paxylo", targets: [] },
  ]);
  assert.deepEqual(search(records, "xy"), []);
  assert.equal(search(records, "xyl")[0].records[0].id, "a");
});

test("the example queries of the empty dialog all find something", () => {
  const preparedTexts = prepareTexts(texts.records);
  for (const example of SEARCH_EXAMPLES)
    assert.ok(
      search(prepared, example).length > 0 ||
        searchTexts(preparedTexts, example).length > 0,
      example,
    );
});

test("programme texts: phrase first, a snippet around the match", () => {
  const folded = foldIndexed("Côte d’Ivoire, Secretary-General");
  assert.equal(folded.folded, " cote divoire secretary general ");
  assert.equal(folded.at[1], 0);
  assert.equal(folded.at.at(-1), "Côte d’Ivoire, Secretary-General".length);
  const cut = snippet(`${"a ".repeat(100)}needle${" b".repeat(100)}`, 200, 206);
  assert.equal(cut.match, "needle");
  assert.ok(cut.before.startsWith("…") && cut.after.endsWith("…"));
  assert.ok(cut.before.length <= 82 && cut.after.length <= 82);
  const records = prepareTexts([
    {
      id: "words",
      label: "A",
      context: "",
      target: ["/", "", "", "Home"],
      parts: [
        ["Strategy", "Support to elections and to the mediation of peace"],
      ],
    },
    {
      id: "phrase",
      label: "B",
      context: "",
      target: ["/", "", "", "Home"],
      parts: [["Objective", "Electoral and mediation support"]],
    },
  ]);
  const hits = searchTexts(records, "mediation support");
  assert.deepEqual(
    hits.map((hit) => [hit.record.id, hit.phrase]),
    [
      ["phrase", true],
      ["words", false],
    ],
  );
  assert.equal(hits[0].match.toLowerCase(), "mediation support");
  assert.deepEqual(searchTexts(records, "me"), []);
  // Real texts: a strategy word finds its programme.
  const real = searchTexts(prepareTexts(texts.records), "electoral assistance");
  assert.ok(real[0].phrase);
  for (const hit of real.filter((hit) => hit.phrase))
    assert.match(hit.match, /^electoral assistance/i);
  // Punctuation: ’ and ' are one; a hyphen is a space.
  const all = prepareTexts(texts.records);
  assert.ok(searchTexts(all, "women's rights").some((hit) => hit.phrase));
  assert.ok(searchTexts(all, "Secretary General")[0].phrase);
  // Matches start at a word; numbers are whole words.
  for (const hit of searchTexts(all, "Section 3"))
    assert.doesNotMatch(`${hit.match}${hit.after}`, /^section 3\d/i);
  for (const hit of searchTexts(all, "Section 24"))
    assert.match(hit.match, /^section/i);
  for (const hit of searchTexts(all, "SDG 5"))
    assert.ok(
      hit.record.parts.some(([, text]) =>
        /(^|[^\p{L}\p{N}])5(?![\p{L}\p{N}])/u.test(text),
      ),
      hit.record.id,
    );
});

test("the dialog selects the first hit, not a grey ancestor above it", () => {
  const budgetById = new Map(
    ofType("budget").map((record) => [record.id, record]),
  );
  const preparedTexts = prepareTexts(texts.records);
  const dialog = (query) =>
    dialogGroups({
      prepared,
      texts: preparedTexts,
      query,
      all: new Set(),
      budgetById,
    });
  const dppa = dialog("DPPA");
  // The budget group comes first; its first row is the section above.
  assert.equal(dppa[0].type, "budget");
  assert.equal(dppa[0].rows[0].record.id, "section:3");
  assert.equal(dppa[0].rows[0].hit, false);
  assert.equal(firstHitValue(dppa), "hit:office:3:dppa");
  for (const query of ["climate", "OHCHR", "electoral assistance", "Ghana"]) {
    const groups = dialog(query);
    const value = firstHitValue(groups);
    const first = groups[0];
    const hit =
      first.kind === "texts"
        ? `text:${first.hits[0].record.id}`
        : `hit:${first.rows.find((row) => row.hit).record.id}`;
    assert.equal(value, hit, query);
    if (first.kind === "records")
      assert.ok(
        search(prepared, query)[0].records[0].id === value.slice(4),
        `${query}: the top hit of the matcher`,
      );
  }
  assert.equal(firstHitValue(dialog("zzzzqqq")), null);
  // At most PER_GROUP hits, then "Show all".
  for (const group of dialog("climate"))
    if (group.kind === "records")
      assert.ok(group.rows.filter((row) => row.hit).length <= 5);
});

test("deliverable records of one office carry the office filter", () => {
  const lines = read("public/data/secretariat-deliverables-2027.json").records;
  const one = deliverables.records.filter((record) =>
    targetParams(record.targets[0]).some(([key]) => key === "by"),
  );
  assert.ok(one.length > deliverables.records.length / 2);
  // "The Commission" (many offices' lines) keeps no office filter.
  const commission = deliverables.records.find(
    (record) => record.label === "The Commission",
  );
  if (commission)
    assert.ok(
      new Set(
        lines
          .filter((line) => deliverableLabel(line) === "The Commission")
          .map((line) => line.entity.id),
      ).size > 1 ||
        targetParams(commission.targets[0]).some(([key]) => key === "by"),
    );
});

test("no all-caps labels in the search UI (r11 design rule)", () => {
  for (const file of fs.readdirSync("src/components/search"))
    assert.doesNotMatch(
      fs.readFileSync(path.join("src/components/search", file), "utf8"),
      /\buppercase\b/,
      file,
    );
});

test("a hit on /secretariat/ opens in place: it shows the Results page", () => {
  const results = "/secretariat/results/";
  for (const route of ["/secretariat", "/secretariat/", "/secretariat/results"])
    assert.ok(sameRoute(results, route), route);
  assert.ok(sameRoute("/secretariat/", "/secretariat/results"));
  // Other pages (the home page among them) go to the Results page.
  for (const route of ["/", "", "/secretariat/deliverables", "/system"])
    assert.ok(!sameRoute(results, route), route);
  assert.ok(sameRoute("/", ""));
  assert.ok(sameRoute("/system/organizations/", "/system/organizations"));
  assert.ok(!sameRoute("/secretariat/deliverables/", "/secretariat"));
});

test("the dialog's first row goes to the Results page filtered by the query", () => {
  assert.equal(
    targetHref(resultsQueryTarget("  climate change ")),
    "/secretariat/results/?q=climate+change",
  );
  // The Results page reads the same key as its filter bar.
  const target = resultsQueryTarget("Ghana");
  assert.deepEqual(targetParams(target), [["q", "Ghana"]]);
  assert.ok(sameRoute(target[0], "/secretariat"));
});
