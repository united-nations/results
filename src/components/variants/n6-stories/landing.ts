/** A chapter of the Stories view and the `about` slugs that name it: the
 * slug of its short name and of older names that links may still use. */
export type ChapterSlugs = { id: string; slugs: readonly string[] };

/** The chapter that `?about=<slug>` names (e.g. a home tile's link, which
 * opens the view filtered to that area): its id, or null when `about` is
 * absent or names no chapter. */
export function landingChapter(
  search: string,
  chapters: readonly ChapterSlugs[],
): string | null {
  const about = new URLSearchParams(search).get("about");
  if (!about) return null;
  return chapters.find((chapter) => chapter.slugs.includes(about))?.id ?? null;
}

/** The `about` slug of the chapter in view, for links that carry the area
 * (the Deliverables tab), or null: no chapter in view. Every chapter is a
 * priority area. The first slug is the current short-name form, the one
 * Deliverables reads. */
export function chapterAbout(
  current: string | null,
  chapters: readonly ChapterSlugs[],
): string | null {
  const chapter = chapters.find((entry) => entry.id === current);
  return chapter ? (chapter.slugs[0] ?? null) : null;
}
