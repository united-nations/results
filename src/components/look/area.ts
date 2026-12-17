import type { CSSProperties } from "react";
import "./tokens.css";
import { priorityAreaPhoto } from "@/lib/priority-area-context";
import type { SecretariatContext } from "@/lib/secretariat-context";

export { priorityAreaPhoto as areaPhoto } from "@/lib/priority-area-context";

/* Data colours of the priority areas in the new views
 * ===================================================
 * The open.UN identity colours (src/lib/priority-area-colors.ts) are muted;
 * six are near-greys, three are blues and two are browns, so areas could not
 * be told apart on a strip, a map or a chart. Each area therefore has a
 * data colour: close to its identity hue where possible, moved where two
 * areas collided. Chosen by search in OKLab (scratch script, not kept) under
 * these rules:
 * - every pair differs by ΔE(OKLab) ≥ 0.120 (normal vision; the closest
 *   pair is Peace and Security/Humanitarian);
 * - neighbours in the priority order (strip order) differ by ≥ 0.126 under
 *   simulated protanopia and deuteranopia (Machado 2009, full severity); the
 *   closest non-neighbours are Africa/Drugs (0.077, protan) and Human
 *   Rights/Effective Functioning (0.078, deutan), which never sit together;
 * - `--area-ink` (78 % + black) is ≥ 4.89:1 on `--area-tint` and white text
 *   on `--area-strong` (84 % + black) is ≥ 4.64:1, for every area.
 *
 * identity  → data      oklch(L C h)        reason
 * #7d8471   → #809d69   0.66 0.08 132   Sustainable Development: same
 *                                       olive hue, a little greener
 * #009edb   → #5272d8   0.58 0.16 268   Peace and Security: moved off UN
 *                                       blue (E1: UN blue is only for links,
 *                                       selection and focus); still blue;
 *                                       white text 4.41:1
 * #495057   → #d77b1c   0.67 0.15 59    Development in Africa: grey-blue
 *                                       collided with Peace and Disarmament;
 *                                       moved to warm earth (amber)
 * #a0665c   → #98464b   0.50 0.11 18    Human Rights: same reddish brown,
 *                                       redder so it stays apart from Africa
 * #6c5b7b   → #724ea0   0.50 0.13 302   Humanitarian Assistance: same purple
 * #9b8b7a   → #534b0b   0.41 0.08 102   Justice and International Law: the
 *                                       beige collided with Drugs; now a dark
 *                                       olive bronze
 * #5a6c7d   → #174a65   0.39 0.07 236   Disarmament: slate kept, made deep
 *                                       petrol so it is not a second Peace
 *                                       blue (a teal-slate collided with
 *                                       Effective Functioning)
 * #9a6b2f   → #916f10   0.56 0.11 86    Drugs, Crime and Terrorism: same
 *                                       ochre
 * #4a7c7e   → #15827f   0.55 0.09 192   Effective Functioning: same teal */
/** Vivid data colour of each priority area (by its full name). */
export const vividColors: Readonly<Record<string, string>> = {
  "Promotion of sustained economic growth and sustainable development":
    "#809d69",
  "Maintenance of international peace and security": "#5272d8",
  "Development of Africa": "#d77b1c",
  "Promotion and protection of human rights": "#98464b",
  "Effective coordination of humanitarian assistance efforts": "#724ea0",
  "Promotion of international justice and law": "#534b0b",
  Disarmament: "#174a65",
  "Drug control, crime prevention and combating terrorism": "#916f10",
  "Effective functioning of the organization": "#15827f",
};

/** Colour of results without a main priority area ("Other"): a warm
 * neutral, distinct from every area. */
export const otherAreaColor = "#625f5a";

/** open.UN identity colour of a priority area (a CSS colour or var()). */
export function areaIdentityColor(
  priority: string,
  context: SecretariatContext,
) {
  return (
    context.priorities.find((entry) => entry.name === priority)?.color ??
    otherAreaColor
  );
}

/** Data colour of a priority area in the new views (see vividColors);
 * the identity colour for an area that has no vivid variant. */
export function areaColor(priority: string, context: SecretariatContext) {
  return vividColors[priority] ?? areaIdentityColor(priority, context);
}

/** One short name per area everywhere: the title of the area on the annual
 * report website, e.g. "Peace and Security", "Effective Functioning".
 * Results without a main priority area: "Other work". */
export function areaShortName(priority: string, context: SecretariatContext) {
  if (priority === "Other") return "Other work";
  return (
    priorityAreaPhoto(priority)?.webTitle ??
    context.priorities.find((entry) => entry.name === priority)?.shortName ??
    priority
  );
}

export type AreaStyle = CSSProperties & {
  "--area": string;
  "--area-vivid": string;
  "--area-identity": string;
  "--area-tint": string;
  "--area-tint-strong": string;
  "--area-ink": string;
  "--area-strong": string;
};

/** CSS custom properties of a priority area, all derived from the vivid
 * data colour:
 * - `--area` (= `--area-vivid`): solid colour for marks (chart lines, map
 *   dots, strips, rules);
 * - `--area-identity`: the open.UN identity colour, if a view needs it;
 * - `--area-tint` (12 %) and `--area-tint-strong` (22 %): surfaces on white;
 * - `--area-ink` (78 %, rest black): text on white and on the tints, AA;
 * - `--area-strong` (84 %, rest black): fills that carry white text, AA.
 * "Other" uses the warm neutral otherAreaColor (#625f5a), the hue-less grey
 * farthest from all nine: ΔE ≥ 0.106 to each (a neutral cannot reach 0.12
 * against both the dark and the mid colours); it reads apart by having no
 * hue. */
export function areaStyle(
  priority: string,
  context: SecretariatContext,
): AreaStyle {
  const color = areaColor(priority, context);
  return {
    "--area": color,
    "--area-vivid": color,
    "--area-identity": areaIdentityColor(priority, context),
    "--area-tint": `color-mix(in oklab, ${color} 12%, white)`,
    "--area-tint-strong": `color-mix(in oklab, ${color} 22%, white)`,
    "--area-ink": `color-mix(in oklab, ${color} 78%, black)`,
    "--area-strong": `color-mix(in oklab, ${color} 84%, black)`,
  };
}

/** Shared accent for priority chapters, the homepage mosaic and result dots. */
export function chapterAccent(priority: string, context: SecretariatContext) {
  return priority === "Development of Africa"
    ? "#ce7329"
    : areaColor(priority, context);
}
