// Links to the sister sites (src/lib/sister-sites.ts): one Open UN base.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { moduleAt } from "./moduleAt.mjs";

const S = await moduleAt("src/lib/sister-sites.ts");

test("Open UN links use https://open.un.org", () => {
  assert.equal(S.SISTER_SITES.open, "https://open.un.org");
  assert.equal(
    S.openGoalsUrl(2025),
    "https://open.un.org/system/goals/?year=2025",
  );
  assert.equal(
    S.openGoalsUrl(2025, 3),
    "https://open.un.org/system/goals/?year=2025#sdg=3",
  );
  assert.throws(() => S.openGoalsUrl(2025, 0), /no Goal 0/);
  assert.equal(
    S.openOrganizationUrl("UN Women", 2025),
    "https://open.un.org/system/organizations/?year=2025#entity=UN%20Women",
  );
  // System Chart: the home page until ?entity= is confirmed (R1 #27).
  assert.equal(S.systemChartUrl, "https://systemchart.un.org/");
  // No hard-coded draft host in the files that link to Open UN.
  for (const file of [
    "src/lib/secretariat-budget.ts",
    "src/components/system-orgs/model.ts",
    "src/components/system-orgs/OrganizationsExplorer.tsx",
    "src/components/system-orgs/EntityPanel.tsx",
  ])
    assert.doesNotMatch(readFileSync(file, "utf8"), /un-two-zero/, file);
});
