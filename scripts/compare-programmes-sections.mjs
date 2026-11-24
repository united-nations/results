import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const [openRoot = "../open", programmeDataRoot = "../programme-budget-data"] =
  process.argv.slice(2);
const read = (path) => JSON.parse(readFileSync(path, "utf8"));
const resultData = read("data/ppb-2027.json");
const financialPath = resolve(
  openRoot,
  "public/data/budget-ppb-proposed-2027.json",
);
const finance = read(financialPath);
const referencePath = resolve(
  programmeDataRoot,
  "apps/portal/public/data/reference.json",
);
const reference = read(referencePath).datasets.sections_reference;
const referenceRows = reference.rows
  .map((row) =>
    Object.fromEntries(
      reference.columns.map((name, index) => [
        name,
        reference.types[index] === "dict" && row[index] !== null
          ? reference.dict[name][row[index]]
          : row[index],
      ]),
    ),
  )
  .filter((row) => row.year === 2027);
const normalize = (name) =>
  String(name ?? "")
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/\s*\(including its secretariat\)\s*$/i, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const names = new Map();
for (const entity of resultData.entities) {
  for (const name of [
    entity.id,
    entity.name,
    entity.code,
    ...entity.overview.map((section) => section.name),
  ]) {
    const key = normalize(name);
    if (key)
      names.set(key, [...new Set([...(names.get(key) ?? []), entity.name])]);
  }
}
const canonical = (...labels) => {
  const matched = [
    ...new Set(labels.flatMap((name) => names.get(normalize(name)) ?? [])),
  ];
  return matched.length === 1 ? matched[0] : labels.find(Boolean);
};
const byId = new Map(finance.nodes.map((node) => [node.id, node]));
const financialSection = (node) => {
  let current = node;
  while (current && current.tier !== "section")
    current = byId.get(current.parentId);
  return current?.code;
};
const entityMap = new Map();
const addEntity = (section, name) => {
  if (!name) return;
  if (!entityMap.has(section)) entityMap.set(section, new Map());
  entityMap.get(section).set(normalize(name), name);
};
for (const row of referenceRows)
  for (const name of (row.entities ?? "").split(";").filter(Boolean))
    addEntity(row.section, canonical(name));
for (const entity of resultData.entities) {
  for (const content of [
    ...entity.overview,
    ...entity.subprogrammes.flatMap((programme) => programme.sections),
  ])
    addEntity(content.section, entity.name);
}
for (const node of finance.nodes) {
  if (node.entity)
    addEntity(
      financialSection(node),
      canonical(node.entity.name, node.entity.acronym),
    );
}
const definitions = new Map(
  referenceRows.map((row) => [
    row.section,
    {
      section: row.section,
      title: row.section_title,
      part: row.part_title,
      rollup: row.is_rollup_parent,
      children: row.rollup_children?.split(";") ?? [],
    },
  ]),
);
for (const node of finance.nodes.filter((node) => node.tier === "section")) {
  if (!definitions.has(node.code))
    definitions.set(node.code, {
      section: node.code,
      title: node.label,
      part: byId.get(node.parentId)?.label,
      rollup: false,
      children: [],
    });
}
const resultSections = new Map(
  resultData.budgetSections.map((section) => [section.section, section]),
);
const programmes = new Map();
for (const section of resultData.budgetSections) {
  if (!section.programme) continue;
  const number = section.programme.number;
  if (!programmes.has(number))
    programmes.set(number, {
      number,
      title: section.programme.title,
      sections: [],
    });
  programmes.get(number).sections.push(section.section);
}
const rows = [...definitions.values()]
  .sort((a, b) =>
    a.section.localeCompare(b.section, undefined, { numeric: true }),
  )
  .map((section) => {
    const programme =
      resultSections.get(section.section)?.programme ??
      (section.rollup
        ? resultSections.get(section.children[0])?.programme
        : null);
    const entityNames = [
      ...(entityMap.get(section.section)?.values() ?? []),
    ].sort();
    return {
      ...section,
      programme: programme
        ? { number: programme.number, title: programme.title }
        : null,
      entities: entityNames,
      resultEntities: resultData.entities
        .filter((entity) =>
          [
            ...entity.overview,
            ...entity.subprogrammes.flatMap((programme) => programme.sections),
          ].some((content) => content.section === section.section),
        )
        .map((entity) => entity.name),
      relationship: section.rollup
        ? "Non-additive parent of 29A–29F"
        : !programme
          ? "No numbered programme"
          : programmes.get(programme.number).sections.length > 1
            ? `Programme spans ${programmes.get(programme.number).sections.join(", ")}`
            : "One programme ↔ one section",
    };
  });
const programmeRows = [...programmes.values()]
  .sort((a, b) => a.number - b.number)
  .map((programme) => ({
    ...programme,
    entities: [
      ...new Set(
        rows
          .filter((row) => programme.sections.includes(row.section))
          .flatMap((row) => row.entities),
      ),
    ].sort(),
  }));
const sources = {
  results: {
    file: "data/ppb-2027.json",
    sha256: createHash("sha256")
      .update(readFileSync("data/ppb-2027.json"))
      .digest("hex"),
  },
  finance: {
    file: "public/data/budget-ppb-proposed-2027.json",
    sha256: createHash("sha256")
      .update(readFileSync(financialPath))
      .digest("hex"),
    release: finance.meta.source.url,
  },
  reference: {
    file: "apps/portal/public/data/reference.json",
    sha256: createHash("sha256")
      .update(readFileSync(referencePath))
      .digest("hex"),
  },
};
const comparison = {
  edition: 2027,
  sources,
  programmes: programmeRows,
  sections: rows,
};
writeFileSync(
  "data/programme-section-comparison-2027.json",
  `${JSON.stringify(comparison, null, 2)}\n`,
);
const escape = (value) =>
  String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const entityList = (entities) =>
  entities.length
    ? `<details><summary>${entities.length} ${entities.length === 1 ? "entity / body" : "entities / bodies"}</summary><ul>${entities.map((name) => `<li>${escape(name)}</li>`).join("")}</ul></details>`
    : "No named entity in these inputs";
const sectionsTable = rows
  .map(
    (row) =>
      `<tr><td>${escape(row.section)}. ${escape(row.title)}</td><td>${row.programme ? `${row.programme.number}. ${escape(row.programme.title)}` : "—"}</td><td>${escape(row.relationship)}</td><td>${entityList(row.entities)}</td><td>${row.resultEntities.length}</td></tr>`,
  )
  .join("");
const programmeTable = programmeRows
  .map(
    (row) =>
      `<tr><td>${row.number}. ${escape(row.title)}</td><td>${row.sections.map((number) => `${escape(number)}. ${escape(definitions.get(number)?.title)}`).join("<br>")}</td><td>${row.sections.length === 1 ? "One to one" : "One to many"}</td><td>${entityList(row.entities)}</td></tr>`,
  )
  .join("");
const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>2027 programmes, sections and entities</title><style>body{font:15px/1.5 system-ui,sans-serif;color:#202020;margin:32px auto;padding:0 24px;max-width:1500px}h1{font-size:30px}h2{margin-top:40px}p{max-width:1000px}table{border-collapse:collapse;width:100%;font-size:14px}th,td{border:1px solid #ddd;text-align:left;vertical-align:top;padding:12px}th{background:#eee;position:sticky;top:0}tr:nth-child(even){background:#fafafa}details summary{cursor:pointer;text-decoration:underline;text-underline-offset:3px}ul{margin:8px 0;padding-left:20px}a{color:#005a84}.scroll{overflow-x:auto}td:first-child{min-width:220px}td:last-child{min-width:80px}nav{display:flex;gap:24px;flex-wrap:wrap}@media print{details{display:block}th{position:static}body{margin:0}}</style><h1>2027 programmes ↔ budget sections</h1><p><strong>${programmeRows.length} numbered programmes; ${rows.filter((row) => !row.rollup).length} financial sections/subsections, plus section 29 as a non-additive parent.</strong> The programme labels and their section memberships are the mappings used by Results. Entities combine the 2027 section reference, the Results narrative ownership and explicitly named entities in Open UN's financial hierarchy. They are entities and named bodies in these inputs, not a complete UN organizational chart.</p><nav><a href="#programmes">All programmes</a><a href="#sections">All sections</a><a href="programme-section-comparison-2027.csv">Download section comparison CSV</a></nav><p><strong>Recommendation:</strong> use sections as the default linkable grouping below priority areas, keeping programme labels as context. Programme 10 covers sections 12–13; programme 25 covers 29A–29F. Seven financial sections have no numbered programme. Several one-to-one matches also have different titles, notably programme 14 / section 17 and programme 27 / section 31. Section 29 must not be added to its children.</p><p><strong>Open UN links:</strong> its current source supports <code>#regular-budget=&lt;node ID&gt;</code> for section, budget-unit and subprogramme panels, but not URL selection of year or measure. The page defaults to expenditure. Results displays 2025 expenditure. Select Expenditure, 2025 and all three funding sources there. Multi-section programmes can link to their containing budget part, and priority areas can link only to the general priority overview. The live hostname could not be resolved from this environment; the route assessment uses the local Open repository.</p><h2 id="programmes">All ${programmeRows.length} programmes</h2><div class="scroll"><table><thead><tr><th>Programme</th><th>Budget section(s)</th><th>Match</th><th>Entities / named bodies</th></tr></thead><tbody>${programmeTable}</tbody></table></div><h2 id="sections">All ${rows.length} sections / subsections / parent rows</h2><p>“Result entities” counts only entities with narrative records in the current Results input. An entity can appear in multiple sections. Section 34 is present in the Results and Open budget inputs but absent from the extracted 2027 sections-reference rows; its mapping here comes from Results.</p><div class="scroll"><table><thead><tr><th>Budget section</th><th>Programme</th><th>Relationship</th><th>Entities / named bodies</th><th>Result entities</th></tr></thead><tbody>${sectionsTable}</tbody></table></div><h2>Source snapshots</h2><ul><li>Results: <code>${escape(sources.results.file)}</code></li><li>Section reference: programme-budget-data <code>${escape(sources.reference.file)}</code></li><li>Financial hierarchy: <a href="${escape(sources.finance.release)}">${escape(finance.meta.source.release)}</a>, <code>${escape(sources.finance.file)}</code></li></ul><p>Exact input hashes and full tables are retained in <code>data/programme-section-comparison-2027.json</code>. Recreate with <code>node scripts/compare-programmes-sections.mjs ../open ../programme-budget-data</code>.</p></html>`;
writeFileSync("docs/references/programme-section-comparison-2027.html", html);
const csv = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;
writeFileSync(
  "docs/references/programme-section-comparison-2027.csv",
  [
    [
      "section",
      "section_title",
      "programme_number",
      "programme_title",
      "relationship",
      "entities",
      "result_entities",
    ],
    ...rows.map((row) => [
      row.section,
      row.title,
      row.programme?.number,
      row.programme?.title,
      row.relationship,
      row.entities.join("; "),
      row.resultEntities.join("; "),
    ]),
  ]
    .map((row) => row.map(csv).join(","))
    .join("\n") + "\n",
);
console.log(
  `Prepared ${programmeRows.length} programmes and ${rows.length} section/parent rows; ${rows.filter((row) => !row.programme).length} sections have no numbered programme.`,
);
