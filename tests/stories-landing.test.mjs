import assert from "node:assert/strict";
import { test } from "node:test";
import {
  chapterAbout,
  landingChapter,
} from "../src/components/variants/n6-stories/landing.ts";

const chapters = [
  { id: "story-peace-and-security", slugs: ["peace-and-security", "peace"] },
  { id: "story-other-work", slugs: ["other-work", "other"] },
];

test("?about names the chapter of its slug", () => {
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

test("no or an unknown ?about names no chapter", () => {
  assert.equal(landingChapter("", chapters), null);
  assert.equal(landingChapter("?for=none", chapters), null);
  assert.equal(landingChapter("?about=", chapters), null);
  assert.equal(landingChapter("?about=unknown", chapters), null);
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
