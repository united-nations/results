/* The shape and layout of the "plan in short" graphic (country box): the
 * strategic priorities, their outcomes and the number of outputs of each
 * outcome. No money. Pure functions without imports, so a node test can
 * load this file directly. */

/** The part of a UN INFO framework node that the preview reads. */
export type PreviewSourceNode = {
  id: number | string;
  level?: number;
  code?: string | null;
  name: string;
  children?: readonly PreviewSourceNode[];
};

export type PreviewOutcome = {
  id: number | string;
  /** The data's own code; null when it is missing or not unique in the
   * plan (the page then shows no number rather than a made-up one). */
  code: string | null;
  name: string;
  outputs: number;
};

export type PreviewPriority = {
  id: number | string;
  /** As for outcomes: the data's code, unique in the plan, or null. */
  code: string | null;
  name: string;
  outcomes: PreviewOutcome[];
  outputs: number;
};

export type PreviewShape = {
  priorities: PreviewPriority[];
  outcomes: number;
  outputs: number;
  maxOutputsPerOutcome: number;
  /** False when a node's `level` does not match its depth (priority 0,
   * outcome 1, output 2) or the tree is deeper than three levels. The
   * page then cannot draw the framework and says so. */
  levelsOk: boolean;
  /** Every outcome has a code (dense mode shows codes only). */
  outcomeCodes: boolean;
};

/** Trimmed codes, kept only where each is present and unique. */
function uniqueCodes(codes: readonly (string | null | undefined)[]) {
  const trimmed = codes.map((code) => code?.trim() || null);
  const seen = new Map<string, number>();
  for (const code of trimmed)
    if (code) seen.set(code, (seen.get(code) ?? 0) + 1);
  return trimmed.map((code) => (code && seen.get(code) === 1 ? code : null));
}

/** The framework as priorities → outcomes → output counts. */
export function previewShape(
  framework: readonly PreviewSourceNode[],
): PreviewShape {
  let levelsOk = true;
  const check = (node: PreviewSourceNode, depth: number) => {
    if (typeof node.level === "number" && node.level !== depth)
      levelsOk = false;
  };
  const priorityCodes = uniqueCodes(framework.map((node) => node.code));
  const outcomeCodes = uniqueCodes(
    framework.flatMap((node) => (node.children ?? []).map((o) => o.code)),
  );
  let next = 0;
  const priorities = framework.map((priority, index) => {
    check(priority, 0);
    const outcomes = (priority.children ?? []).map((outcome) => {
      check(outcome, 1);
      const outputs = outcome.children ?? [];
      for (const output of outputs) {
        check(output, 2);
        if ((output.children ?? []).length > 0) levelsOk = false;
      }
      return {
        id: outcome.id,
        code: outcomeCodes[next++],
        name: outcome.name,
        outputs: outputs.length,
      };
    });
    return {
      id: priority.id,
      code: priorityCodes[index],
      name: priority.name,
      outcomes,
      outputs: outcomes.reduce((sum, outcome) => sum + outcome.outputs, 0),
    };
  });
  const all = priorities.flatMap((priority) => priority.outcomes);
  return {
    priorities,
    outcomes: all.length,
    outputs: all.reduce((sum, outcome) => sum + outcome.outputs, 0),
    maxOutputsPerOutcome: Math.max(0, ...all.map((outcome) => outcome.outputs)),
    levelsOk,
    outcomeCodes: all.every((outcome) => outcome.code !== null),
  };
}

/** Above this number of outputs under one outcome, the whole plan shows
 * output counts instead of one square per output. */
export const maxSquares = 12;

/** One square per output, or counts for the whole plan (also in the
 * country panel's outline). */
export function outputsMode(shape: PreviewShape): "squares" | "counts" {
  return shape.maxOutputsPerOutcome > maxSquares ? "counts" : "squares";
}

/** The "Framework chart" layout for a container width in px. */
export type ChartLayout = {
  /** wide: outcome code and short name; dense: code only (the name is
   * screen-reader text); stacked: one card per priority, outcomes as a
   * list under it. */
  mode: "wide" | "dense" | "stacked";
  /** Show the row labels in a first column. */
  labels: boolean;
  outputs: "squares" | "counts";
};

/** One column per outcome; a priority without outcomes (some
 * older plans) still takes one column. */
export function chartColumns(priority: PreviewPriority) {
  return Math.max(1, priority.outcomes.length);
}

const labelColumn = 120;
const columnGap = 8;

/** The thresholds of one size of the chart: the country box, or the
 * compact chart of the side panel (smaller text; every outcome box at
 * least 110 px wide, and never dense: a dense cell shows its name only in
 * a tooltip, which touch and keyboard users cannot open. Review V-impl3 S5). */
const sizes = {
  /** The country box (text 14–16 px). */
  box: {
    labelsFrom: 760,
    stackBelow: 560,
    minColumn: 48,
    minPriority: 120,
    denseBelow: 120,
    dense: true,
  },
  /** The side panel (40rem; text 12–13 px; never row labels). */
  compact: {
    labelsFrom: Infinity,
    stackBelow: 360,
    minColumn: 110,
    minPriority: 110,
    denseBelow: 110,
    dense: false,
  },
} as const;

/** `compact`: the small chart of the country side panel. */
export function chartLayout(
  shape: PreviewShape,
  width: number,
  compact = false,
): ChartLayout {
  const size = compact ? sizes.compact : sizes.box;
  const outputs = outputsMode(shape);
  const columns = Math.max(
    1,
    shape.priorities.reduce((sum, priority) => sum + chartColumns(priority), 0),
  );
  const labels = width >= size.labelsFrom;
  const available = width - (labels ? labelColumn + columnGap : 0);
  const column = (available - (columns - 1) * columnGap) / columns;
  // Below minPriority a priority card cannot hold its name.
  const narrowest = Math.min(
    ...shape.priorities.map(
      (priority) => chartColumns(priority) * (column + columnGap) - columnGap,
    ),
  );
  const dense = column < size.denseBelow;
  // Stacked: a phone, too many columns, a priority card too narrow for
  // its name, or dense cells without a code to show (or not allowed).
  if (
    width < size.stackBelow ||
    column < size.minColumn ||
    narrowest < size.minPriority ||
    (dense && (!size.dense || !shape.outcomeCodes))
  )
    return { mode: "stacked", labels: false, outputs };
  return { mode: dense ? "dense" : "wide", labels, outputs };
}

/** "3 strategic priorities, 5 outcomes and 9 outputs" (with singulars). */
export function countPhrase(shape: PreviewShape, last = " and ") {
  const word = (count: number, one: string, many: string) =>
    `${count} ${count === 1 ? one : many}`;
  return `${word(shape.priorities.length, "strategic priority", "strategic priorities")}, ${word(shape.outcomes, "outcome", "outcomes")}${last}${word(shape.outputs, "output", "outputs")}`;
}
