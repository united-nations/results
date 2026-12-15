// After `next build`: removes from out/ what the site profile must not
// publish (config/site-variants.mjs), then checks the export. Runs in
// `pnpm build`; it throws on any doubt, so a wrong export never deploys.
//
// - placeholder: only the home page, the 404 page, the Next.js assets and
//   the favicon stay.
// - public: the organization results download goes; then a check that no
//   2025 organization result or 2024 highlight, no Sources note and no
//   prototype bar is in any file.
// - extended: nothing is removed.
import fs from "node:fs";
import path from "node:path";
import { PROFILES, resolveSiteVariant } from "../config/site-variants.mjs";

const variant = resolveSiteVariant(process.env);
const built = JSON.parse(
  fs.readFileSync(".next/site-variant.json", "utf8"),
).siteVariant;
if (built !== variant)
  throw new Error(`The export was built as ${built}, not ${variant}.`);
const profile = PROFILES[variant];
const out = path.resolve("out");

const walk = (dir) =>
  fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap((entry) =>
      entry.isDirectory()
        ? walk(path.join(dir, entry.name))
        : [path.join(dir, entry.name)],
    );
const relative = (file) => path.relative(out, file).split(path.sep).join("/");

if (!profile.portal) {
  // The home page (index.html and its RSC payload files), the 404 page,
  // the Next.js assets and the favicon.
  const keep = (name) =>
    name === "index.html" ||
    name === "index.txt" ||
    /^__next\.[^/]+\.txt$/.test(name) ||
    name === "404.html" ||
    name === "404" ||
    name === "_not-found" ||
    name === "_next" ||
    name === "favicon.ico";
  for (const name of fs.readdirSync(out)) {
    if (keep(name)) continue;
    fs.rmSync(path.join(out, name), { recursive: true, force: true });
    console.log(`Removed /${name} (${variant}).`);
  }
  // Every local file that a kept page names must still be there.
  for (const page of ["index.html", "404.html"]) {
    const html = fs.readFileSync(path.join(out, page), "utf8");
    for (const [, url] of html.matchAll(/(?:src|href)="(\/[^"#?]*)/g)) {
      if (url.startsWith("/_next/") || url === "/") continue;
      const target = path.join(out, decodeURIComponent(url));
      if (!fs.existsSync(target))
        throw new Error(
          `${page} names ${url}, which the ${variant} export no longer has.`,
        );
    }
  }
}

if (!profile.orgResults) {
  const downloads = path.join(out, "downloads");
  if (fs.existsSync(downloads))
    for (const name of fs.readdirSync(downloads))
      if (name.startsWith("un-system-organization-results-")) {
        fs.rmSync(path.join(downloads, name));
        console.log(`Removed /downloads/${name} (${variant}).`);
      }
}

// Checks of the remaining files (text files only).
const files = walk(out).filter((file) =>
  /\.(html|txt|json|js|csv|xml)$/.test(file),
);
const read = (file) => fs.readFileSync(file, "utf8");

if (!profile.orgResults) {
  // A sample of texts that only the organization results have: the first
  // 25 reviewed 2025 statements and the first 25 2024 highlights.
  const results = JSON.parse(read("data/system-results-2025.json"))
    .results.filter(({ reviewed }) => reviewed)
    .slice(0, 25)
    .map(({ statement }) => statement);
  const highlights = JSON.parse(read("data/un-impacts-2024.json"))
    .records.slice(0, 25)
    .map(({ text }) => text);
  const samples = [...results, ...highlights].filter(
    (text) => typeof text === "string" && text.length > 40,
  );
  if (samples.length < 40)
    throw new Error(`Only ${samples.length} sample texts to check.`);
  for (const file of files) {
    const text = read(file);
    for (const sample of samples)
      if (
        text.includes(sample) ||
        text.includes(JSON.stringify(sample).slice(1, -1))
      )
        throw new Error(
          `${relative(file)} has an organization result (${variant}): "${sample.slice(0, 60)}…"`,
        );
  }
}

if (!profile.sources || !profile.versions)
  for (const file of walk(out).filter((name) => name.endsWith(".html"))) {
    const html = read(file);
    if (!profile.sources && html.includes("data-src-kind"))
      throw new Error(`${relative(file)} has Sources notes (${variant}).`);
    if (!profile.versions && html.includes('aria-label="Prototype'))
      throw new Error(`${relative(file)} has the prototype bar (${variant}).`);
  }

console.log(
  `Export checked for the ${variant} profile (${files.length} text files).`,
);
