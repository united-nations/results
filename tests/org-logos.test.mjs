import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";

const load = (path) =>
  JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const manifest = load("../data/sources/org-logos.json");
const directory = load("../data/system-entities.json");
const publicFile = (file) => new URL(`../public${file}`, import.meta.url);

test("every organization card has one logo record", () => {
  const codes = manifest.logos.map((entry) => entry.entity);
  assert.equal(new Set(codes).size, codes.length, "duplicate entity");
  assert.deepEqual(
    [...codes].sort(),
    directory.entities.map((entity) => entity.code).sort(),
  );
});

test("logo records match their files and state their source", () => {
  const byCode = new Map(directory.entities.map((e) => [e.code, e]));
  for (const entry of manifest.logos) {
    const where = entry.entity;
    assert.ok(
      ["systemchart", "researched", "missing"].includes(entry.status),
      `${where}: status`,
    );
    if (entry.status === "missing") {
      assert.equal(entry.file, null, `${where}: missing has no file`);
      assert.ok(entry.note, `${where}: missing says why`);
      continue;
    }
    assert.ok(existsSync(publicFile(entry.file)), `${where}: ${entry.file}`);
    assert.equal(
      createHash("sha256")
        .update(readFileSync(publicFile(entry.file)))
        .digest("hex"),
      entry.sha256,
      `${where}: sha256`,
    );
    assert.match(entry.source, /^https:\/\//, `${where}: source`);
    if (entry.status === "systemchart")
      assert.equal(byCode.get(where).logo, entry.file, `${where}: snapshot`);
    else {
      assert.equal(byCode.get(where).logo, null, `${where}: has a chart logo`);
      assert.ok(entry.terms, `${where}: terms`);
      assert.match(entry.retrieved, /^\d{4}-\d{2}-\d{2}$/, `${where}: date`);
    }
  }
});

test("every SVG logo has a viewBox, so it scales inside the card slot", () => {
  for (const entry of manifest.logos) {
    if (!entry.file?.endsWith(".svg")) continue;
    const text = readFileSync(publicFile(entry.file), "utf8");
    const root = text.match(/<svg\b[^>]*>/)?.[0];
    assert.ok(root, `${entry.entity}: no <svg> root`);
    assert.match(root, /\sviewBox=/, `${entry.entity}: no viewBox`);
  }
});

test("trimmed logos say so in their note", () => {
  for (const code of ["IOM", "IMO", "UNHCR", "UNITAID"]) {
    const entry = manifest.logos.find((logo) => logo.entity === code);
    assert.match(
      entry.note,
      /margin was (?:cropped|trimmed)|viewBox was tightened/,
      code,
    );
  }
});
