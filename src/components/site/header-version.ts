/* Prototype: site-wide versions that are set on <html> before the first
 * paint, so a hard load never flashes the other version.
 *
 * - Header (?header=a|b, r10, 8 Dec 2026; the owner dropped C and made B
 *   the default): the page header of the section pages.
 * - Area colours (?areas=own|blue, r11, 10 Dec 2026, owner: "let's also
 *   make a version where we explore what that looks like"): the photo
 *   overlays and accents of the priority-area tiles and story heroes in
 *   each area's own colour (default) or in UN blue for all areas.
 * - Home header (?home=large|sister, r11, 10 Dec 2026): the large title
 *   (default) or the one-line title of mandates.un.org and
 *   transcripts.un.org. Page-only: read from the URL, not kept.
 * - Background (?bg=tint|white, r11): the Results page with its area
 *   bands (default) or white, without background colours.
 * - Panels (?panel=a|b|c, r11): the body style of every side panel;
 *   B (plain white with dividers) is the default.
 *
 * Each choice is set as an attribute on <html> by an inline script, and
 * kept in localStorage unless `persist` is false. CSS reads the attribute. No attribute (no JS,
 * nothing chosen) shows the default version.
 * No imports: node tests load this file directly. */

export type SiteVersion<Id extends string = string> = {
  id: Id;
  label: string;
  description: string;
};

/** One site-wide choice: its URL parameter, storage key, attribute on
 * <html>, versions and default. */
export type SiteSwitch<Id extends string = string> = {
  /** Name in the bar and in error messages, e.g. "Header". */
  name: string;
  param: string;
  storageKey: string;
  attribute: string;
  versions: readonly SiteVersion<Id>[];
  defaultId: Id;
  /** False: a page-only choice, read from the URL only (no storage). */
  persist?: boolean;
};

/** Runs during HTML parsing, before the first paint: reads the URL
 * parameter, else the stored choice, and sets the attribute. An unknown
 * value or a storage that throws (private mode) is reported with
 * console.error; the page then shows the default version. */
function attributeScript(choice: SiteSwitch) {
  const ids = JSON.stringify(choice.versions.map((version) => version.id));
  const name = `${choice.name} version`;
  if (choice.persist === false)
    return `(function(){var ids=${ids},p=new URLSearchParams(location.search).get(${JSON.stringify(choice.param)});if(p===null)return;if(ids.indexOf(p)>=0)document.documentElement.setAttribute(${JSON.stringify(choice.attribute)},p);else console.error('${name}: unknown ?${choice.param}="'+p+'"; use one of '+ids.join(", "))})()`;
  return `(function(){var ids=${ids},k=${JSON.stringify(choice.storageKey)},v=null,p=new URLSearchParams(location.search).get(${JSON.stringify(choice.param)});if(p!==null){if(ids.indexOf(p)>=0){v=p;try{localStorage.setItem(k,p)}catch(e){console.error("${name}: the choice cannot be stored",e)}}else{console.error('${name}: unknown ?${choice.param}="'+p+'"; use one of '+ids.join(", "))}}if(v===null){try{var s=localStorage.getItem(k);if(s!==null){if(ids.indexOf(s)>=0)v=s;else console.error('${name}: unknown stored value "'+s+'"')}}catch(e){console.error("${name}: the stored choice cannot be read",e)}}if(v!==null)document.documentElement.setAttribute(${JSON.stringify(choice.attribute)},v)})()`;
}

/* ---- Header ------------------------------------------------------------ */

export type HeaderVersionId = "a" | "b";
export type HeaderVersion = SiteVersion<HeaderVersionId>;

export const headerVersions: readonly HeaderVersion[] = [
  {
    id: "a",
    label: "A",
    description:
      "Three layers, calmer: the section band with a short colour key, then a smaller page title. The masthead underline is UN blue in all versions.",
  },
  {
    id: "b",
    label: "B",
    description:
      "The sister-site pattern: underline tabs, then the page title. No band, no colour in the frame.",
  },
];

export const defaultHeaderVersion: HeaderVersionId = "b";
export const headerParam = "header";
export const headerStorageKey = "results-header";
/** The attribute on <html>. */
export const headerAttribute = "data-header";

export const headerSwitch: SiteSwitch<HeaderVersionId> = {
  name: "Header",
  param: headerParam,
  storageKey: headerStorageKey,
  attribute: headerAttribute,
  versions: headerVersions,
  defaultId: defaultHeaderVersion,
};

export const isHeaderVersion = (
  value: string | null | undefined,
): value is HeaderVersionId =>
  headerVersions.some((version) => version.id === value);

export const headerScript = attributeScript(headerSwitch);

/* ---- Area colours -------------------------------------------------------- */

export type AreaColourId = "own" | "blue";

export const areaColourVersions: readonly SiteVersion<AreaColourId>[] = [
  {
    id: "own",
    label: "Own colours",
    description:
      "Each priority area in its own colour on the photo tiles and story heroes (current).",
  },
  {
    id: "blue",
    label: "UN blue",
    description:
      "UN blue for all nine areas on the photo overlays and the accents of the tiles and story heroes. Strips, dots and charts keep the area colours, so the areas stay apart there.",
  },
];

export const areaColourSwitch: SiteSwitch<AreaColourId> = {
  name: "Area colours",
  param: "areas",
  storageKey: "results-areas",
  attribute: "data-areas",
  versions: areaColourVersions,
  defaultId: "own",
};

export const areaColourScript = attributeScript(areaColourSwitch);

/* ---- Home header (home page only) ---------------------------------------- */

export type HomeVersionId = "large" | "sister";

export const homeSwitch: SiteSwitch<HomeVersionId> = {
  name: "Home header",
  param: "home",
  storageKey: "results-home",
  attribute: "data-home",
  versions: [
    {
      id: "large",
      label: "Large title",
      description:
        "The large two-weight title, the intro beside the figures (current).",
    },
    {
      id: "sister",
      label: "Sister-site title",
      description:
        "As on mandates.un.org and transcripts.un.org: one bold title line (36px), the intro below it, then the priority areas. Every heading below is 700 and section titles are 24px.",
    },
  ],
  defaultId: "large",
  persist: false,
};

export const homeScript = attributeScript(homeSwitch);

/* ---- Results page background (Results page only) ------------------------ */

export type BackgroundId = "tint" | "white";

export const backgroundSwitch: SiteSwitch<BackgroundId> = {
  name: "Background",
  param: "bg",
  storageKey: "results-bg",
  attribute: "data-bg",
  versions: [
    {
      id: "tint",
      label: "Tinted",
      description:
        "Each chapter of the Results page on a soft band of its area colour (current).",
    },
    {
      id: "white",
      label: "White",
      description:
        "No background colours, as on mandates.un.org: white page, white cards with a hairline and a soft shadow that lift on hover. The area colour stays in the card bar, the photos and the charts.",
    },
  ],
  defaultId: "tint",
};

export const backgroundScript = attributeScript(backgroundSwitch);

/* ---- Panel body style (side panels) -------------------------------------- */

export type PanelStyleId = "a" | "b" | "c";

/** The body style of the side panels (r11 budget review, options A/B/C).
 * CSS reads `html[data-panel]` (look/panel.module.css,
 * look/panel-kit.module.css; Tailwind `in-data-[panel=a]:`). */
export const panelStyleSwitch: SiteSwitch<PanelStyleId> = {
  name: "Panels",
  param: "panel",
  storageKey: "results-panel",
  attribute: "data-panel",
  versions: [
    {
      id: "a",
      label: "A",
      description:
        "Warm grey body; rows and sections as white cards with a soft shadow (the earlier look).",
    },
    {
      id: "b",
      label: "B",
      description:
        "Plain white body as on mandates.un.org: questions with a hairline between them, rows as a list with dividers, facts as plain lines.",
    },
    {
      id: "c",
      label: "C",
      description:
        "White body; each question in a bordered box (no shadow), rows as bordered boxes.",
    },
  ],
  defaultId: "b",
};

export const panelStyleScript = attributeScript(panelStyleSwitch);

/** Every pre-paint switch. A bar shows only those that act on its page
 * (PrototypeBar `switches`). */
export const siteSwitches: readonly SiteSwitch[] = [
  homeSwitch,
  headerSwitch,
  areaColourSwitch,
  backgroundSwitch,
  panelStyleSwitch,
];

export type SiteSwitchParam = "home" | "header" | "areas" | "bg" | "panel";

/** The query keys of the prototype versions (all switches above, and the
 * Sources overlay): a link that is copied to share a panel leaves them
 * out, so it never changes the look the recipient has chosen. */
export const versionParams: readonly string[] = [
  ...siteSwitches.map((choice) => choice.param),
  "sources",
];

/** `href` without the version parameters (versionParams). */
export function withoutVersionParams(href: string) {
  const url = new URL(href);
  for (const key of versionParams) url.searchParams.delete(key);
  return url.href;
}
