// Writes src/lib/downloads/manifest.json: the size of each download file
// and, for each set, the row counts, data version, tables, source, licence and
// notes, which the download panel of the pages shows (pages never build a
// file). Run it after a data refresh:
//   node scripts/write-downloads-manifest.mjs
// tests/downloads.test.mjs fails when the manifest no longer matches.
import fs from "node:fs";
import { moduleAt } from "./lib/moduleAt.mjs";

const { buildDownload, downloadSet } = await moduleAt(
  "src/lib/downloads/build.ts",
);
const { downloadFiles, downloadSets } = await moduleAt(
  "src/lib/downloads/catalogue.ts",
);

const manifest = { sets: {}, files: {} };
for (const id of Object.keys(downloadSets)) {
  const set = downloadSet(id);
  manifest.sets[id] = {
    main: set.main,
    dataVersion: set.about.dataVersion,
    rows: Object.fromEntries(
      set.tables.map(({ key, rows }) => [key, rows.length]),
    ),
    tables: set.tables.map(({ key, sheet, description, jsonOnly }) => ({
      key,
      sheet,
      description,
      ...(jsonOnly ? { jsonOnly } : {}),
    })),
    source: set.about.source,
    licence: set.about.licence,
    notes: set.about.notes,
  };
}
for (const { id, format, file } of downloadFiles)
  manifest.files[file] = (await buildDownload(id, format)).byteLength;
fs.writeFileSync(
  "src/lib/downloads/manifest.json",
  JSON.stringify(manifest, null, 2) + "\n",
);
console.log(manifest);
