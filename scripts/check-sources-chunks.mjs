#!/usr/bin/env node
// Build check for the Sources overlay (run after `next build`):
// 1. The overlay code is in its own chunk that no page loads on start; only
//    the loader references it (dynamic import with ?sources=1).
// 2. No chunk that every page loads (layout) contains the overlay.
// Copied from Open UN (open/r1-sources af6e284) without its ceb-source.json
// checks (Results has no such file). Run: node scripts/check-sources-chunks.mjs
import fs from "node:fs";
import path from "node:path";

const out = process.argv[2] ?? "out";
const chunkDir = path.join(out, "_next/static/chunks");
if (!fs.existsSync(chunkDir)) {
  throw new Error(`${chunkDir} not found: run the build first`);
}
const OVERLAY = "Sources overlay legend";

const chunks = [];
const walkChunks = (dir) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkChunks(full);
    else if (entry.name.endsWith(".js"))
      chunks.push({
        name: path.relative(chunkDir, full),
        text: fs.readFileSync(full, "utf8"),
      });
  }
};
walkChunks(chunkDir);

const pages = [];
const walkPages = (dir) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory() && entry.name !== "_next") walkPages(full);
    else if (entry.name.endsWith(".html")) {
      const html = fs.readFileSync(full, "utf8");
      pages.push({
        name: path.relative(out, full),
        chunks: new Set(
          [...html.matchAll(/static\/chunks\/([\w./-]+?\.js)/g)].map(
            (match) => match[1],
          ),
        ),
      });
    }
  }
};
walkPages(out);
if (!pages.length) throw new Error(`No HTML pages in ${out}`);

const overlay = chunks.filter((chunk) => chunk.text.includes(OVERLAY));
const errors = [];

if (overlay.length === 0) errors.push("No overlay chunk found in the build");
for (const chunk of overlay) {
  const loadedBy = pages.filter((page) => page.chunks.has(chunk.name));
  if (loadedBy.length)
    errors.push(
      `Overlay chunk ${chunk.name} is loaded on start by ${loadedBy.map((page) => page.name).join(", ")}`,
    );
  const base = path.basename(chunk.name);
  if (!chunks.some((other) => other !== chunk && other.text.includes(base)))
    errors.push(`Overlay chunk ${chunk.name} is not referenced by a loader`);
}

const layoutChunks = [...pages[0].chunks].filter((name) =>
  pages.every((page) => page.chunks.has(name)),
);
for (const name of layoutChunks) {
  const chunk = chunks.find((item) => item.name === name);
  if (!chunk) continue;
  if (chunk.text.includes(OVERLAY))
    errors.push(`Layout chunk ${name} contains the overlay`);
}

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log(
  `Sources overlay chunks ok: ${overlay.map((chunk) => chunk.name).join(", ")} (lazy); ${layoutChunks.length} layout chunks clean.`,
);
