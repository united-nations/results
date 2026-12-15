// Copies the organization list of the Mandates site (its Airtable export,
// website/src/data/un-system-airtable.json in united-nations/mandates) into
// data/sources/mandates-un-system.json: code, name, type, homepage and the
// links that the Organizations page can use (strategic plan, results
// framework, annual report, results), each with its review status. Reads
// the file with `git show` from a local checkout; writes nothing there.
// The output records the commit, so prepare-system-entities.mjs and the
// scope document (docs/organization-scope.md) can name the exact source.
// Usage: node scripts/sync-mandates-orgs.mjs <mandates-repo> [<ref>]
//   <ref> defaults to origin/main (run `git fetch` in that checkout first).
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { format } from "prettier";

const [repo, ref = "origin/main"] = process.argv.slice(2);
if (!repo)
  throw new Error(
    "Usage: node scripts/sync-mandates-orgs.mjs <mandates-repo> [<ref>]",
  );
const file = "website/src/data/un-system-airtable.json";
const git = (...args) =>
  execFileSync("git", ["-C", repo, ...args], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  }).trim();
const commit = git("rev-parse", `${ref}^{commit}`);
const [fileCommit, fileDate] = git(
  "log",
  "-1",
  "--format=%H %cs",
  commit,
  "--",
  file,
).split(" ");
if (!fileCommit) throw new Error(`${file} is not in ${repo} at ${ref}`);
const data = JSON.parse(git("show", `${commit}:${file}`));
if (!Array.isArray(data.organizations))
  throw new Error(`${file}: no organizations array`);

/** Link types the Organizations page uses. Other types of the export
 * (mandates, budget, treaties) are not copied. */
const types = [
  "strategic-plan",
  "results-framework",
  "annual-report",
  "results",
];
const statuses = new Set(["approved", "pending", "rejected"]);
const groupings = new Set([
  "secretariat",
  "fund-programme",
  "specialized-agency",
  "related-organization",
  "other-entity",
  "research-training",
  "regional-commission",
  "other-ecosoc-body",
]);

const seen = new Set();
const organizations = data.organizations.map((org) => {
  const where = `organization ${org.code}`;
  if (!org.code || typeof org.code !== "string")
    throw new Error(`${file}: organization without code`);
  if (seen.has(org.code)) throw new Error(`${where}: duplicate code`);
  seen.add(org.code);
  if (!org.name) throw new Error(`${where}: no name`);
  if (!groupings.has(org.grouping))
    throw new Error(`${where}: unknown grouping "${org.grouping}"`);
  if (org.homepage !== null && !/^https?:\/\//.test(org.homepage ?? ""))
    throw new Error(`${where}: homepage "${org.homepage}"`);
  const resources = org.resources.flatMap((resource) => {
    const categories = resource.resourceType?.categories;
    if (!Array.isArray(categories))
      throw new Error(`${where}: resource without categories`);
    const kept = categories.filter((type) => types.includes(type));
    if (!kept.length) return [];
    if (!/^https?:\/\//.test(resource.url))
      throw new Error(`${where}: resource URL "${resource.url}"`);
    const review = Object.fromEntries(
      kept.map((type) => {
        const status =
          resource.resourceType.reviewByCategory?.[type]?.status ?? null;
        if (status !== null && !statuses.has(status))
          throw new Error(`${where}: unknown review status "${status}"`);
        return [type, status];
      }),
    );
    return [{ name: resource.name, url: resource.url, types: kept, review }];
  });
  return {
    code: org.code,
    name: org.name,
    grouping: org.grouping,
    homepage: org.homepage ?? null,
    secretariatAdministered: org.secretariatAdministered === true,
    resources,
  };
});

const output = {
  title: "UN system organizations of the Mandates site (read-only copy)",
  method:
    "Copied by scripts/sync-mandates-orgs.mjs from the Mandates Airtable export. Only code, name, type, homepage and the strategic plan, results framework, annual report and results links, with their review status per link type.",
  source: {
    repository: "united-nations/mandates",
    ref,
    commit,
    file,
    fileCommit,
    fileDate,
    url: `https://github.com/united-nations/mandates/blob/${fileCommit}/${file}`,
  },
  organizations,
};
// Formatted as the repository's format check expects.
writeFileSync(
  "data/sources/mandates-un-system.json",
  await format(JSON.stringify(output), { parser: "json" }),
);
console.log(
  `${organizations.length} organizations from ${file} at ${fileCommit.slice(0, 7)} (${fileDate}).`,
);
