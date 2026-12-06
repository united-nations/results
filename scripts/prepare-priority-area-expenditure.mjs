// Expenditure by priority area, without peacekeeping, from the committed
// Open UN Secretariat overview (Annual Report expenditure data).
// Only used to rank the photo tiles of the Stories mosaic by size.
// Usage: node scripts/prepare-priority-area-expenditure.mjs [../open] [2025]
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";

const [openRoot = "../open", yearArgument = "2025"] = process.argv.slice(2);
const year = Number(yearArgument);
const revision = execFileSync("git", ["-C", openRoot, "rev-parse", "HEAD"], {
  encoding: "utf8",
}).trim();
const sourceFile = `public/data/secretariat-overview-${year}.json`;
const bytes = execFileSync(
  "git",
  ["-C", openRoot, "show", `${revision}:${sourceFile}`],
  { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
);
const source = JSON.parse(bytes);
assert.equal(source.meta.year, year);
assert.equal(source.meta.measure, "expenses");
assert.equal(source.meta.currency, "USD");
// The group of peacekeeping missions and their support (UNLB, RSCE, UNSOS).
const peacekeeping = "pko";
assert.equal(
  source.meta.groups[peacekeeping]?.label,
  "Peacekeeping missions and support",
);

const all = new Map(source.meta.priorities.map((name) => [name, 0]));
const withoutPeacekeeping = new Map(all);
for (const entity of source.entities)
  for (const cell of entity.cells) {
    if (!all.has(cell.priority_area))
      throw new Error(`Unknown priority area: ${cell.priority_area}`);
    all.set(cell.priority_area, all.get(cell.priority_area) + cell.amount);
    if (entity.group !== peacekeeping)
      withoutPeacekeeping.set(
        cell.priority_area,
        withoutPeacekeeping.get(cell.priority_area) + cell.amount,
      );
  }
const total = [...all.values()].reduce((sum, value) => sum + value, 0);
assert.ok(Math.abs(total - source.meta.total) < 1, "Areas do not add up");

const output = {
  year,
  measure: "expenditure",
  currency: "USD",
  basis:
    "All funding sources, without the group 'Peacekeeping missions and support'.",
  source: {
    label: source.meta.source.label,
    url: source.meta.source.url,
    repository: "united-nations/transparency",
    file: sourceFile,
    revision,
    sha256: createHash("sha256").update(bytes).digest("hex"),
  },
  areas: [...withoutPeacekeeping]
    .map(([name, amount]) => ({ name, amount: Math.round(amount) }))
    .sort((a, b) => b.amount - a.amount),
};
writeFileSync(
  `data/priority-area-expenditure-${year}.json`,
  `${JSON.stringify(output, null, 2)}\n`,
);
console.log(
  output.areas
    .map(
      (area) => `${(area.amount / 1e6).toFixed(0).padStart(6)}  ${area.name}`,
    )
    .join("\n"),
);
