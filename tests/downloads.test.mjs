// Data downloads (src/lib/downloads, src/app/downloads/[file]/route.ts):
// the sets, the three writers, the Excel file opened with exceljs, and the
// manifest that the pages read. Heavy (loads the budget and builds every
// file): run under flock /tmp/claude-1000/heavy.lock.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import ExcelJS from "exceljs";
import { moduleAt } from "./moduleAt.mjs";

const read = (file) =>
  JSON.parse(readFileSync(new URL(`../${file}`, import.meta.url), "utf8"));

const { buildDownload, downloadSet } = await moduleAt(
  "src/lib/downloads/build.ts",
);
const { downloadFiles, downloadSets, parseDownloadFile } = await moduleAt(
  "src/lib/downloads/catalogue.ts",
);
const { toCsv, toJson, mainTable, cellText } = await moduleAt(
  "src/lib/downloads/formats.ts",
);
const { aiExtractionNote, fullValue } = await moduleAt(
  "src/lib/downloads/organizations.ts",
);
const { isoDate } = await moduleAt("src/lib/downloads/country-teams.ts");
const { toXlsx } = await moduleAt("src/lib/downloads/xlsx.ts");
const { indexedBudgetResults } = await moduleAt(
  "src/lib/budget-result-index.ts",
);

const ids = Object.keys(downloadSets);
const sets = Object.fromEntries(ids.map((id) => [id, downloadSet(id)]));
const table = (id, key) => {
  const found = sets[id].tables.find((entry) => entry.key === key);
  assert.ok(found, `${id}: no table ${key}`);
  return found;
};
const files = new Map();
for (const { id, format, file } of downloadFiles)
  files.set(file, await buildDownload(id, format));

/** Minimal RFC 4180 reader for the round trip. */
function parseCsv(text) {
  const rows = [[]];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      rows.at(-1).push(cell);
      cell = "";
    } else if (ch === "\r" && text[i + 1] === "\n") {
      rows.at(-1).push(cell);
      cell = "";
      rows.push([]);
      i++;
    } else cell += ch;
  }
  if (rows.at(-1).length === 0 && cell === "") rows.pop();
  return rows;
}

test("row counts come from the source data", () => {
  const ppbResults = [...indexedBudgetResults.values()].flat();
  assert.equal(
    table("secretariat-results", "results").rows.length,
    ppbResults.length,
  );
  assert.equal(
    table("secretariat-results", "measures").rows.length,
    ppbResults.reduce((n, { result }) => n + result.measures.length, 0),
  );
  assert.equal(
    table("secretariat-results", "figureData").rows.length,
    ppbResults.reduce(
      (n, { result }) =>
        n +
        result.figures.reduce(
          (m, figure) =>
            m +
            figure.series.reduce((k, series) => k + series.points.length, 0),
          0,
        ),
      0,
    ),
  );
  const ppb = read("data/ppb-2027.json");
  assert.equal(
    table("secretariat-results", "subprogrammes").rows.length,
    ppb.entities.reduce((n, entity) => n + entity.subprogrammes.length, 0),
  );
  assert.equal(
    table("secretariat-results", "offices").rows.length,
    ppb.entities.length,
  );
  const deliverables = read("public/data/secretariat-deliverables-2027.json");
  assert.equal(
    table("secretariat-deliverables", "deliverables").rows.length,
    deliverables.records.length,
  );
  assert.equal(
    table("secretariat-deliverables", "observations").rows.length,
    deliverables.records.reduce((n, r) => n + r.observations.length, 0),
  );
  const system = read("data/system-results-2025.json");
  // Results of organizations that left the page (not on the Mandates list)
  // are not in the download, as on the page.
  const left = new Set(
    read("data/system-entities.json").removed.map(({ code }) => code),
  );
  const reviewed = system.results.filter(
    ({ reviewed, code }) => reviewed && !left.has(code),
  );
  assert.equal(
    table("system-organization-results", "organizations").rows.length,
    read("data/system-entities.json").entities.length,
  );
  assert.equal(
    table("system-organization-results", "results").rows.length,
    reviewed.length,
  );
  assert.equal(
    table("system-organization-results", "resultFigures").rows.length,
    reviewed.reduce((n, { metrics }) => n + metrics.length, 0),
  );
  const manifest = read("public/data/uninfo/plans/manifest.json");
  const evaluations = read("public/data/uninfo/evaluations.json");
  assert.equal(
    table("country-teams", "countryTeams").rows.length,
    Object.keys(manifest.countries).length,
  );
  assert.equal(
    table("country-teams", "evaluations").rows.length,
    Object.values(evaluations.countries).reduce(
      (n, c) => n + c.current.length + c.previous.length,
      0,
    ),
  );
  // Fixed snapshot of the 2027 edition (update with the data).
  assert.equal(table("secretariat-results", "results").rows.length, 952);
  assert.equal(
    table("secretariat-deliverables", "deliverables").rows.length,
    3857,
  );
});

test("result IDs are the site's IDs", () => {
  const site = new Set(
    [...indexedBudgetResults.values()]
      .flat()
      .map(({ reference }) => reference.id),
  );
  const rows = table("secretariat-results", "results").rows;
  assert.deepEqual(new Set(rows.map(({ resultId }) => resultId)), site);
});

test("keys are unique and every foreign key resolves", () => {
  const unique = (id, key, column) => {
    const values = table(id, key).rows.map((row) => row[column]);
    assert.equal(new Set(values).size, values.length, `${id}.${key}.${column}`);
    return new Set(values);
  };
  const resolves = (id, key, column, known) => {
    for (const row of table(id, key).rows)
      if (row[column] !== null)
        assert.ok(
          known.has(row[column]),
          `${id}.${key}: ${column} ${row[column]}`,
        );
  };
  for (const id of ["secretariat-results", "secretariat-deliverables"]) {
    const offices = unique(id, "offices", "officeId");
    const programmes = unique(id, "subprogrammes", "subprogrammeId");
    resolves(id, "subprogrammes", "officeId", offices);
    const main = id === "secretariat-results" ? "results" : "deliverables";
    resolves(id, main, "officeId", offices);
    resolves(id, main, "subprogrammeId", programmes);
  }
  const missions = unique("peacekeeping", "missions", "mission");
  const indicators = unique("peacekeeping", "indicators", "indicator");
  resolves("peacekeeping", "indicators", "mission", missions);
  resolves("peacekeeping", "values", "indicator", indicators);
  const results = unique("secretariat-results", "results", "resultId");
  resolves("secretariat-results", "measures", "resultId", results);
  resolves("secretariat-results", "figureData", "resultId", results);
  const deliverables = unique(
    "secretariat-deliverables",
    "deliverables",
    "deliverableId",
  );
  resolves(
    "secretariat-deliverables",
    "observations",
    "deliverableId",
    deliverables,
  );
  const orgs = unique(
    "system-organization-results",
    "organizations",
    "organizationCode",
  );
  const orgResults = unique(
    "system-organization-results",
    "results",
    "resultId",
  );
  resolves("system-organization-results", "results", "organizationCode", orgs);
  resolves(
    "system-organization-results",
    "resultFigures",
    "resultId",
    orgResults,
  );
  const countries = unique("country-teams", "countryTeams", "countryCode");
  resolves("country-teams", "evaluations", "countryCode", countries);
});

test("no money: no monetary column, unit or wording in any file", () => {
  const money =
    /expend|spending|usd|\$|budget20|regularbudget|extrabudgetary|assessed|amount|chf|largest share/i;
  for (const id of ids) {
    const { about, tables } = sets[id];
    for (const { sheet, columns, rows } of tables) {
      for (const { key, header, type, description } of columns) {
        assert.doesNotMatch(key, money, `${id} ${sheet}.${key}`);
        assert.doesNotMatch(header, money, `${id} ${sheet}.${key}`);
        assert.doesNotMatch(description, money, `${id} ${sheet}.${key}`);
        assert.notEqual(type, "usd", `${id} ${sheet}.${key}`);
      }
      for (const row of rows)
        for (const key of Object.keys(row))
          assert.doesNotMatch(key, money, `${id} ${sheet} row ${key}`);
    }
    const text = [about.summary, about.source, about.licence, ...about.notes];
    for (const line of text) assert.doesNotMatch(line, money, id);
  }
  assert.ok(
    !table("system-organization-results", "organizations").columns.some(
      ({ key }) => key === "mainGoal",
    ),
  );
});

test("country teams: shared frameworks named in the header", () => {
  const country = table("country-teams", "countryTeams");
  const headers = country.columns.map(({ header }) => header);
  assert.ok(headers.includes("Framework ID"));
  assert.ok(headers.includes("Countries in this framework"));
  // A shared plan gives the same Framework ID on each of its countries,
  // and says how many: the countries the plan is for (plan scope), not
  // every country of the UN INFO workspace.
  const byPlan = Map.groupBy(country.rows, (row) => row.planId);
  for (const rows of byPlan.values())
    for (const row of rows) {
      assert.equal(row.countriesInFramework, rows.length, row.countryCode);
      assert.equal(row.frameworkId, rows[0].frameworkId);
    }
  const row = (code) =>
    country.rows.find((entry) => entry.countryCode === code);
  assert.equal(row("MUS").countriesInFramework, 1);
  assert.equal(row("MYS").countriesInFramework, 1);
  assert.equal(row("SGP"), undefined);
  assert.match(
    sets["country-teams"].about.notes.join(" "),
    /Not in the file: BRN \(Brunei Darussalam\), SGP \(Singapore\)\. The UN country team in Malaysia covers them/,
  );
  // Status: an ended latest plan says so (CT-04).
  assert.equal(row("JOR").frameworkStatus, "Ended 2022");
  assert.equal(row("KEN").frameworkStatus, "Current");
  // UN M49 name, as the column says (CT-12).
  assert.equal(row("PSE").country, "State of Palestine");
  assert.match(
    sets["country-teams"].about.notes.join(" "),
    /frameworks cover more than one country/,
  );
});

test("texts: no forbidden words; the AI note; licences said, not made up", () => {
  for (const id of ids) {
    const { about, tables } = sets[id];
    const text = [
      ...Object.values(about).flat(),
      ...tables.flatMap(({ sheet, description, columns }) => [
        sheet,
        description,
        ...columns.flatMap(({ header, description }) => [header, description]),
      ]),
    ].join("\n");
    assert.doesNotMatch(
      text,
      /spending|spent|OICT|% of target|percent of target/i,
      id,
    );
    assert.ok(about.licence.length > 0, id);
  }
  assert.equal(
    aiExtractionNote,
    "Extracted from the annual reports with an AI model and checked against the report text in a second AI pass; not checked by a person.",
  );
  assert.ok(
    sets["system-organization-results"].about.notes.some((note) =>
      note.includes(aiExtractionNote),
    ),
  );
  for (const id of ["system-organization-results", "country-teams"])
    assert.match(sets[id].about.licence, /licence: see the source/i);
  assert.match(sets["secretariat-results"].about.licence, /MIT/);
});

test("sheet names and cells fit Excel", () => {
  for (const id of ids) {
    const names = sets[id].tables.map(({ sheet }) => sheet);
    assert.equal(new Set(names).size, names.length);
    for (const { sheet, rows, columns } of sets[id].tables) {
      assert.ok(sheet.length <= 31, sheet);
      assert.ok(!["About", "Columns"].includes(sheet));
      for (const row of rows)
        for (const { key } of columns) {
          assert.ok(key in row, `${sheet}: no ${key}`);
          assert.ok(cellText(row[key]).length <= 32_767, `${sheet}.${key}`);
        }
    }
  }
});

test("CSV: BOM, CRLF, quotes; the round trip gives the cells back", () => {
  const sample = {
    key: "t",
    sheet: "T",
    description: "",
    columns: [
      { key: "a", header: "A, with comma", type: "text", description: "" },
      { key: "b", header: "B", type: "list", description: "" },
      { key: "c", header: "C", type: "number", description: "" },
    ],
    rows: [
      { a: 'say "hi"\nnext line', b: ["x", "y"], c: 1.5 },
      { a: "Türkiye", b: [], c: null },
    ],
  };
  const bytes = toCsv(sample);
  assert.deepEqual([...bytes.slice(0, 3)], [0xef, 0xbb, 0xbf]);
  // TextDecoder drops the BOM.
  const text = new TextDecoder().decode(bytes);
  assert.ok(text.endsWith("\r\n"));
  assert.deepEqual(parseCsv(text), [
    ["A, with comma", "B", "C"],
    ['say "hi"\nnext line', "x; y", "1.5"],
    ["Türkiye", "", ""],
  ]);
  for (const id of ids) {
    const main = mainTable(sets[id]);
    const rows = parseCsv(
      new TextDecoder().decode(files.get(`${downloadSets[id].stem}.csv`)),
    );
    assert.deepEqual(
      rows[0],
      main.columns.map(({ header }) => header),
    );
    assert.equal(rows.length, main.rows.length + 1, id);
    assert.equal(rows[1][0], cellText(main.rows[0][main.columns[0].key]));
  }
});

test("JSON: about with fields, one array per table, arrays kept", () => {
  for (const id of ids) {
    const document = JSON.parse(
      new TextDecoder().decode(files.get(`${downloadSets[id].stem}.json`)),
    );
    assert.equal(document.about.title, sets[id].about.title);
    for (const { key, rows, columns } of sets[id].tables) {
      assert.equal(document[key].length, rows.length, `${id}.${key}`);
      const fields = document.about.tables.find(
        (entry) => entry.key === key,
      ).fields;
      assert.deepEqual(
        fields.map(({ key }) => key),
        columns.map(({ key }) => key),
      );
      assert.deepEqual(
        Object.keys(document[key][0] ?? {}),
        columns.map(({ key }) => key),
      );
    }
  }
  const json = JSON.parse(
    new TextDecoder().decode(files.get("un-secretariat-results-2027.json")),
  );
  assert.ok(Array.isArray(json.results[0].beneficiaries));
});

test("Excel: About first, styled header, links, the same rows", async () => {
  for (const id of ids) {
    const book = new ExcelJS.Workbook();
    await book.xlsx.load(
      Buffer.from(files.get(`${downloadSets[id].stem}.xlsx`)),
    );
    const sheetTables = sets[id].tables.filter(({ jsonOnly }) => !jsonOnly);
    assert.deepEqual(
      book.worksheets.map(({ name }) => name),
      ["About", ...sheetTables.map(({ sheet }) => sheet), "Columns"],
    );
    assert.equal(
      book.created.toISOString().slice(0, 10),
      sets[id].about.generated,
    );
    const about = book.getWorksheet("About");
    assert.equal(about.getCell("A2").value, "Title");
    assert.equal(about.getCell("B2").value, sets[id].about.title);
    for (const entry of sheetTables) {
      const sheet = book.getWorksheet(entry.sheet);
      assert.deepEqual(
        sheet.getRow(1).values.slice(1),
        entry.columns.map(({ header }) => header),
      );
      const head = sheet.getCell(1, 1);
      assert.equal(head.font.bold, true);
      assert.equal(head.fill.fgColor.argb, "FF0077B8");
      assert.equal(sheet.views[0].state, "frozen");
      assert.ok(sheet.autoFilter);
      assert.equal(sheet.rowCount, entry.rows.length + 1, entry.sheet);
      const first = entry.rows[0];
      entry.columns.forEach(({ key, type }, index) => {
        const cell = sheet.getCell(2, index + 1);
        if (
          first[key] === null ||
          (Array.isArray(first[key]) && !first[key].length)
        )
          return;
        if (type === "url")
          assert.equal(cell.hyperlink, first[key], `${entry.sheet}.${key}`);
        else if (typeof first[key] === "number")
          assert.equal(cell.value, first[key]);
        else
          assert.equal(
            cell.value,
            cellText(first[key]),
            `${entry.sheet}.${key}`,
          );
      });
    }
  }
});

test("the manifest that the pages read matches the files", () => {
  const manifest = read("src/lib/downloads/manifest.json");
  const stale =
    "src/lib/downloads/manifest.json is stale: run node scripts/write-downloads-manifest.mjs";
  for (const id of ids) {
    const entry = manifest.sets[id];
    assert.ok(entry, stale);
    assert.equal(entry.main, sets[id].main, stale);
    assert.equal(entry.dataVersion, sets[id].about.dataVersion, stale);
    assert.deepEqual(
      entry.rows,
      Object.fromEntries(
        sets[id].tables.map(({ key, rows }) => [key, rows.length]),
      ),
      stale,
    );
    assert.deepEqual(
      entry.tables,
      sets[id].tables.map(({ key, sheet, description, jsonOnly }) => ({
        key,
        sheet,
        description,
        ...(jsonOnly ? { jsonOnly } : {}),
      })),
      stale,
    );
    assert.equal(entry.source, sets[id].about.source, stale);
    assert.equal(entry.licence, sets[id].about.licence, stale);
    assert.deepEqual(entry.notes, sets[id].about.notes, stale);
  }
  for (const [file, bytes] of files) {
    assert.equal(manifest.files[file], bytes.byteLength, `${file}: ${stale}`);
    assert.ok(
      bytes.byteLength < 8_000_000,
      `${file} is ${bytes.byteLength} bytes`,
    );
  }
  assert.equal(Object.keys(manifest.files).length, files.size);
});

test("file names parse back; unknown names fail", () => {
  assert.deepEqual(parseDownloadFile("un-country-teams-2025.csv"), {
    id: "country-teams",
    format: "csv",
    file: "un-country-teams-2025.csv",
  });
  assert.throws(() => parseDownloadFile("un-country-teams-2025.zip"));
  assert.equal(
    toJson(sets["country-teams"]).byteLength,
    files.get("un-country-teams-2025.json").byteLength,
  );
});

test("the download pill, its menu and the no-script links", async () => {
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { createElement } = await import("react");
  const { DataDownloads, formatFileSize } = await moduleAt(
    "src/components/site/DataDownloads.tsx",
  );
  assert.equal(formatFileSize(49_189), "49 KB");
  assert.equal(formatFileSize(889_822), "890 KB");
  assert.equal(formatFileSize(1_611_760), "1.6 MB");
  assert.throws(() => formatFileSize(0));
  const files = (html) =>
    ["xlsx", "csv", "json"].every((format) =>
      html.includes(`href="/downloads/un-secretariat-results-2027.${format}"`),
    );

  // The page: one closed menu pill (as "Browse by budget section"), no
  // side panel, no big section; the plain links only inside <noscript>.
  const page = renderToStaticMarkup(
    createElement(DataDownloads, { set: "secretariat-results" }),
  );
  assert.match(page, /<button type="button"[^>]*aria-haspopup="menu"/);
  assert.match(page, /aria-expanded="false"/);
  assert.match(page, /data-variant="primary"/);
  assert.match(page, />Download data</);
  assert.doesNotMatch(page, /<section|<h2|role="dialog"/);
  const noscript = page.match(/<noscript>([\s\S]*)<\/noscript>/)?.[1];
  assert.ok(noscript, "no <noscript> links");
  assert.ok(files(noscript));
  assert.equal((noscript.match(/ download="/g) ?? []).length, 3);
  assert.match(noscript, /1\.5 MB/);
  assert.ok(!files(page.replace(noscript, "")));
  assert.doesNotMatch(page, /target="_blank"|spending|spent/i);
});

test("no text claims a person checked the AI extraction", () => {
  const set = sets["system-organization-results"];
  const text = JSON.stringify(set);
  assert.doesNotMatch(text, /second reader|reader's|by the reader/i);
  const verifiers = new Set(
    read("data/system-results-2025.json").sources.map(
      ({ extraction }) => extraction.verifier,
    ),
  );
  for (const verifier of verifiers) assert.match(verifier, /claude/);
});

test("result figures: the full number; the printed text stays", () => {
  assert.equal(fullValue(26.6, "26.6 million"), 26_600_000);
  assert.equal(fullValue(1.89, "over 1.89 million"), 1_890_000);
  assert.equal(fullValue(0.5, "half a million"), 500_000);
  assert.equal(fullValue(1.1, "1.1 billion"), 1_100_000_000);
  assert.equal(fullValue(293, "293"), 293);
  assert.equal(fullValue(null, "about a million"), null);
  assert.throws(() => fullValue(1, "1 million of 2 billion"));
  const row = table("system-organization-results", "resultFigures").rows.find(
    ({ resultId, valueAsPrinted }) =>
      resultId === "FAO-2025-01" && valueAsPrinted === "26.6 million",
  );
  assert.equal(row.value, 26_600_000);
  const result = table("system-organization-results", "results").rows[0];
  assert.equal(typeof result.organization, "string");
  assert.ok(result.organization.length > 0);
});

test("measures have no copy of the table label; figure data has the title", () => {
  const keys = (key) =>
    table("secretariat-results", key).columns.map(({ key }) => key);
  assert.ok(!keys("measures").includes("measure"));
  assert.ok(keys("figureData").includes("resultTitle"));
});

test("publication dates are ISO; other forms fail", () => {
  assert.equal(isoDate("28 April 2022"), "2022-04-28");
  assert.equal(isoDate(undefined), null);
  assert.throws(() => isoDate("April 2022"));
  for (const { published } of table("country-teams", "evaluations").rows)
    if (published !== null) assert.match(published, /^\d{4}-\d{2}-\d{2}$/);
});

test("Excel: the same data gives the same bytes (zip dates = data date)", async () => {
  const first = await toXlsx(sets["country-teams"]);
  await new Promise((resolve) => setTimeout(resolve, 2100));
  const second = await toXlsx(sets["country-teams"]);
  assert.deepEqual(Buffer.from(first), Buffer.from(second));
  assert.deepEqual(
    Buffer.from(files.get("un-country-teams-2025.xlsx")),
    Buffer.from(first),
  );
});
