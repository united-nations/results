/** A chapter of the Stories view and the `about` slugs that name it: the
 * slug of its short name and of older names that links may still use. */
export type ChapterSlugs = { id: string; slugs: readonly string[] };

/** The chapter that a link with `?about=<slug>` (e.g. a home tile) lands
 * on: its id, or null when `about` is absent or names no chapter. */
export function landingChapter(
  search: string,
  chapters: readonly ChapterSlugs[],
): string | null {
  const about = new URLSearchParams(search).get("about");
  if (!about) return null;
  return chapters.find((chapter) => chapter.slugs.includes(about))?.id ?? null;
}

/** The address after landing: `about` removed, the chapter as the hash
 * (no chapter: the hash stays). Other parameters keep their order. */
export function landedUrl(
  location: { pathname: string; search: string; hash: string },
  chapter: string | null,
) {
  const params = new URLSearchParams(location.search);
  params.delete("about");
  const search = params.toString();
  return `${location.pathname}${search ? `?${search}` : ""}${chapter ? `#${chapter}` : location.hash}`;
}

/** The `about` slug of the chapter in view, for links that carry the area
 * (the Deliverables tab), or null: no chapter in view, or a chapter that
 * is not a priority area ("Other work"; Deliverables names that group
 * differently). The first slug is the current short-name form, the one
 * Deliverables reads. */
export function chapterAbout(
  current: string | null,
  chapters: readonly (ChapterSlugs & { area: boolean })[],
): string | null {
  const chapter = chapters.find((entry) => entry.id === current);
  return chapter?.area ? (chapter.slugs[0] ?? null) : null;
}
