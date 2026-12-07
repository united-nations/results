// Editorial lead results per priority area (data/featured-results-2027.json):
// every stable key names exactly one PPB 2027 record, in the area the site
// assigns it to (the entity's main priority), and each area has a gap-free
// ranking of at least three results.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const ppb = JSON.parse(readFileSync("data/ppb-2027.json", "utf8"));
const featured = JSON.parse(
  readFileSync("data/featured-results-2027.json", "utf8"),
);
const photos = JSON.parse(
  readFileSync("data/priority-area-photos.json", "utf8"),
).photos;

// Area ids are the slug of the area's short name, as the story anchors
// and ?about= use them (src/components/variants/n6-stories/model.ts).
const slug = (text) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
const areaOfPriority = new Map(
  photos.map((photo) => [photo.priority, slug(photo.webTitle)]),
);

const records = ppb.entities.flatMap((entity) =>
  [
    ...entity.overview.map((section) => ({ section, number: null })),
    ...entity.subprogrammes.flatMap((programme) =>
      programme.sections.map((section) => ({
        section,
        number: programme.number,
      })),
    ),
  ].flatMap(({ section, number }) =>
    ["performance", "planned"].flatMap((kind) =>
      section[kind].map((result) => ({ entity, section, number, result })),
    ),
  ),
);

const matches = (key) =>
  records.filter(
    ({ section, number, result }) =>
      result.symbol === key.symbol &&
      section.section === key.section &&
      number === key.subprogramme &&
      (section.component ?? null) === key.component &&
      result.part.kind === key.partKind &&
      result.title === key.title,
  );

const entries = Object.entries(featured.areas).flatMap(([area, list]) =>
  list.map((entry) => ({ area, entry })),
);

test("edition and areas are the site's priority areas", () => {
  assert.equal(featured.edition, "2027");
  const known = new Set(areaOfPriority.values());
  for (const area of Object.keys(featured.areas))
    assert.ok(known.has(area), `unknown area ${area}`);
});

test("every key resolves to exactly one PPB 2027 record", () => {
  for (const { area, entry } of entries) {
    const found = matches(entry.key);
    assert.equal(found.length, 1, `${area} #${entry.rank}: ${entry.key.title}`);
  }
});

test("every record belongs to the area that lists it", () => {
  for (const { area, entry } of entries) {
    const [{ entity, section }] = matches(entry.key);
    assert.equal(entry.area, area);
    assert.equal(
      areaOfPriority.get(entity.mainPriority),
      area,
      `${entry.key.title} is in ${entity.mainPriority}`,
    );
    assert.notEqual(section.section, "23", "Section 23 is an open decision");
  }
});

test("ranks are 1..n without gaps and each area has at least 3", () => {
  for (const [area, list] of Object.entries(featured.areas)) {
    assert.ok(list.length >= 3, `${area} has ${list.length}`);
    assert.deepEqual(
      list.map((entry) => entry.rank),
      list.map((_, index) => index + 1),
      area,
    );
  }
});

test("no record is featured twice", () => {
  const seen = new Set();
  for (const { entry } of entries) {
    const id = JSON.stringify(entry.key);
    assert.ok(!seen.has(id), `duplicate ${entry.key.title}`);
    seen.add(id);
  }
});

test("each evidence quote is printed in the record", () => {
  const norm = (text) => text.replace(/\s+/g, " ").trim();
  for (const { area, entry } of entries) {
    const [{ result }] = matches(entry.key);
    const printed = norm(
      [result.narrative, ...result.measures.map((m) => m.value)].join(" "),
    );
    assert.ok(
      printed.includes(norm(entry.evidence.quote)),
      `${area} #${entry.rank}: quote not found`,
    );
    // The page is the printed PDF page of the quote (checked against the
    // PDF). A paragraph block can start one page earlier than the quote.
    const { page, endPage } = entry.evidence;
    assert.ok(
      result.blocks.some(
        (block) =>
          block.page <= page &&
          page <= block.page + 1 &&
          norm(block.raw).includes(norm(entry.evidence.quote)),
      ),
      `${area} #${entry.rank}: quote not on page ${page}`,
    );
    if (endPage !== undefined) assert.equal(endPage, page + 1);
    assert.equal(entry.chosenBy, "agent-curator");
  }
});
