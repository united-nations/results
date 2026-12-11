/* Prototype: site-wide versions that are set on <html> before the first
 * paint, so a hard load never flashes the other version.
 *
 * - Background (?bg=white|tint, r11): the Results page white (default;
 *   owner, 10 Dec 2026) or with its area bands.
 * - Panels (?panel=a|b|c, r11): the body style of every side panel;
 *   B (plain white with dividers) is the default.
 *
 * Removed (owner, 10 Dec 2026): `?header=` (header B, the sister-site
 * tabs and page title, is the only header), `?areas=` (each priority
 * area in its own colour everywhere) and `?home=` (the sister-site home
 * title is the only home header).
 *
 * Each choice is set as an attribute on <html> by an inline script, and
 * kept in localStorage. CSS reads the attribute.
 * No attribute (no JS, nothing chosen) shows the default version.
 * No imports: node tests load this file directly. */

export type SiteVersion<Id extends string = string> = {
  id: Id;
  label: string;
  description: string;
};

/** One site-wide choice: its URL parameter, storage key, attribute on
 * <html>, versions and default. */
export type SiteSwitch<Id extends string = string> = {
  /** Name in the bar and in error messages, e.g. "Background". */
  name: string;
  param: string;
  storageKey: string;
  attribute: string;
  versions: readonly SiteVersion<Id>[];
  defaultId: Id;
};

/** Runs during HTML parsing, before the first paint: reads the URL
 * parameter, else the stored choice, and sets the attribute. An unknown
 * value or a storage that throws (private mode) is reported with
 * console.error; the page then shows the default version. */
function attributeScript(choice: SiteSwitch) {
  const ids = JSON.stringify(choice.versions.map((version) => version.id));
  const name = `${choice.name} version`;
  return `(function(){var ids=${ids},k=${JSON.stringify(choice.storageKey)},v=null,p=new URLSearchParams(location.search).get(${JSON.stringify(choice.param)});if(p!==null){if(ids.indexOf(p)>=0){v=p;try{localStorage.setItem(k,p)}catch(e){console.error("${name}: the choice cannot be stored",e)}}else{console.error('${name}: unknown ?${choice.param}="'+p+'"; use one of '+ids.join(", "))}}if(v===null){try{var s=localStorage.getItem(k);if(s!==null){if(ids.indexOf(s)>=0)v=s;else console.error('${name}: unknown stored value "'+s+'"')}}catch(e){console.error("${name}: the stored choice cannot be read",e)}}if(v!==null)document.documentElement.setAttribute(${JSON.stringify(choice.attribute)},v)})()`;
}

/* ---- Results page background (Results page only) ------------------------ */

export type BackgroundId = "white" | "tint";

export const backgroundSwitch: SiteSwitch<BackgroundId> = {
  name: "Background",
  param: "bg",
  storageKey: "results-bg",
  attribute: "data-bg",
  versions: [
    {
      id: "white",
      label: "White",
      description:
        "No background colours, as on mandates.un.org: white page, white cards with a hairline and a soft shadow that lift on hover. The area colour stays in the card bar, the photos and the charts (current).",
    },
    {
      id: "tint",
      label: "Tinted",
      description:
        "Each chapter of the Results page on a soft band of its area colour (the earlier look).",
    },
  ],
  defaultId: "white",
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
  backgroundSwitch,
  panelStyleSwitch,
];

export type SiteSwitchParam = "bg" | "panel";

/** Keys of the switches the owner removed on 10 Dec 2026 (see the top of
 * this file). Old links may still carry them; nothing reads them. */
export const retiredSwitchParams: readonly string[] = [
  "header",
  "areas",
  "home",
];

/** The query keys of the prototype versions (all switches above, the
 * retired ones that old links may still carry, and the Sources overlay):
 * a link that is copied to share a panel leaves them out, so it never
 * changes the look the recipient has chosen. */
export const versionParams: readonly string[] = [
  ...siteSwitches.map((choice) => choice.param),
  ...retiredSwitchParams,
  "sources",
];

/** `href` without the version parameters (versionParams). */
export function withoutVersionParams(href: string) {
  const url = new URL(href);
  for (const key of versionParams) url.searchParams.delete(key);
  return url.href;
}
