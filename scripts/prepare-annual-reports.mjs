// The latest annual report of every UN system body, as found and reviewed
// by hand on the date in `checked_on` (one CSV row per body). Only URLs in
// the `url` column were verified; candidate URLs in `notes` were not, so
// the notes stay in the CSV and do not go to the site. Period texts become
// short labels through an explicit table (scripts/lib/annual-report-map.mjs).
// Usage: node scripts/prepare-annual-reports.mjs [data/sources/annual-report-links-2025.csv]
import { readFileSync, writeFileSync } from "node:fs";
import { buildAnnualReports } from "./lib/annual-reports.mjs";

const [file = "data/sources/annual-report-links-2025.csv"] =
  process.argv.slice(2);
// The cards, the CEB rows that are part of a card and the organizations
// that left the page (data/system-entities.json): their rows keep a code.
const snapshot = JSON.parse(readFileSync("data/system-entities.json", "utf8"));
const cards = [
  ...snapshot.entities.map((entity) => entity.code),
  ...Object.keys(snapshot.mergedInto),
  ...snapshot.removed.map((row) => row.code),
];
const output = buildAnnualReports({
  text: readFileSync(file, "utf8"),
  file,
  cards,
});
writeFileSync(
  "data/annual-reports-2025.json",
  `${JSON.stringify(output, null, 2)}\n`,
);
const { reports } = output;
const count = (rule) => reports.filter(rule).length;
console.log(`${reports.length} rows`);
console.log(
  `${count((r) => r.covers2025 && r.url)} with a linked document that covers 2025`,
);
console.log(
  `${count((r) => r.code && r.covers2025 && r.url)} of ${count((r) => r.code)} cards`,
);
