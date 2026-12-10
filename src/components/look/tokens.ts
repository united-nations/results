/** The design tokens of tokens.css for TypeScript (charts, inline styles).
 * The CSS custom properties are the source for styling; these constants
 * mirror them for code that needs a value. */

/** Colour roles (C2). UN blue is only for links, selection and focus. */
export const colorRoles = {
  link: "var(--link)",
  focus: "var(--focus)",
  /** Neutral data colour for bars and plans that belong to no area/goal. */
  dataInk: "var(--data-ink)",
  /** Remainders and planned parts of neutral data bars. */
  dataInkSoft: "var(--data-ink-soft)",
  /** Empty track of bars. */
  dataTrack: "var(--data-track)",
  /** UN System money and maps (SDG 17 navy) with a 70/45/25 % ramp. */
  dataNavy: "var(--data-navy)",
  dataNavyRamp: [
    "var(--data-navy)",
    "var(--data-navy-70)",
    "var(--data-navy-45)",
    "var(--data-navy-25)",
  ],
  surfaceWarm: "var(--surface-warm)",
  surfaceWarmStrong: "var(--surface-warm-strong)",
} as const;

export type StatusKey =
  "notDelivered" | "below" | "met" | "above" | "words" | "none";

/** One status palette for results, deliverables (d4) and country-team
 * indicators. `color` fills marks; `text` is the readable text colour on
 * a `color` fill (AA). Labels are suggestions; pages may use their own
 * words for the same status. */
export const statusColors: Record<
  StatusKey,
  { color: string; text: string; label: string }
> = {
  notDelivered: {
    color: "var(--status-not-delivered)",
    text: "#ffffff",
    label: "Not delivered",
  },
  below: { color: "var(--status-below)", text: "#2b1a08", label: "Below plan" },
  met: { color: "var(--status-met)", text: "#ffffff", label: "Met" },
  above: {
    color: "var(--status-above)",
    text: "#ffffff",
    label: "More than planned",
  },
  words: {
    color: "var(--status-words)",
    text: "#ffffff",
    label: "Reported in words",
  },
  none: { color: "var(--status-none)", text: "#3b3936", label: "No data" },
};

/** Type scale (C3), as CSS values; the classes in look.module.css (via
 * `textStyles`) apply size, leading, weight and tracking together. */
export const typeScale = {
  display: "var(--type-display)",
  displayHero: "var(--type-display-hero)",
  section: "var(--type-section)",
  sub: "var(--type-sub)",
  figure: "var(--type-figure)",
} as const;

export const radii = {
  chip: "var(--radius-chip)",
  tile: "var(--radius-tile)",
  card: "var(--radius-card)",
  band: "var(--radius-band)",
} as const;

export const shadows = {
  card: "var(--shadow-card)",
  lift: "var(--shadow-lift)",
} as const;

/** Panel type scale (r11: one scale for every side panel), as CSS
 * values. Size / line height / weight: title 20/1.3/600 (header),
 * question 18/1.35/600, body 16/1.5/400, meta 14/1.45/400 muted, micro 13
 * (chart ticks only). `sub` and `lead` have the body size (sub: weight
 * 600 only; lead: plain body). */
export const panelType = {
  title: "var(--panel-title)",
  question: "var(--panel-question)",
  sub: "var(--panel-sub)",
  lead: "var(--panel-lead)",
  body: "var(--panel-body)",
  meta: "var(--panel-meta)",
  micro: "var(--panel-micro)",
} as const;
