import assert from "node:assert/strict";
import { test } from "node:test";
import {
  chapterAbout,
  landedUrl,
  landingChapter,
} from "../src/components/variants/n6-stories/landing.ts";

const chapters = [
  { id: "story-peace-and-security", slugs: ["peace-and-security", "peace"] },
  { id: "story-other-work", slugs: ["other-work", "other"] },
];

test("?about lands on the chapter its slug names", () => {
  assert.equal(
    landingChapter("?about=peace-and-security", chapters),
    "story-peace-and-security",
  );
  // An older slug still lands.
  assert.equal(
    landingChapter("?for=none&about=peace", chapters),
    "story-peace-and-security",
  );
  assert.equal(
    landingChapter("?about=other-work", chapters),
    "story-other-work",
  );
});

test("no or an unknown ?about lands nowhere", () => {
  assert.equal(landingChapter("", chapters), null);
  assert.equal(landingChapter("?for=none", chapters), null);
  assert.equal(landingChapter("?about=", chapters), null);
  assert.equal(landingChapter("?about=unknown", chapters), null);
});

test("after landing, ?about=x becomes #chapter and other parameters stay", () => {
  const at = (search, hash = "") => ({
    pathname: "/secretariat/results/",
    search,
    hash,
  });
  assert.equal(
    landedUrl(at("?about=peace"), "story-peace-and-security"),
    "/secretariat/results/#story-peace-and-security",
  );
  assert.equal(
    landedUrl(at("?view=n6-stories&about=peace&for=none"), "story-x"),
    "/secretariat/results/?view=n6-stories&for=none#story-x",
  );
  // Unknown area: `about` goes, the hash stays.
  assert.equal(
    landedUrl(at("?about=unknown", "#top"), null),
    "/secretariat/results/#top",
  );
});

test("the chapter in view gives the about that Deliverables reads", () => {
  assert.equal(
    chapterAbout("story-peace-and-security", chapters),
    "peace-and-security",
  );
  // No chapter in view, or an id that is not a chapter.
  assert.equal(chapterAbout("story-unknown", chapters), null);
  assert.equal(chapterAbout(null, chapters), null);
});
