/* Zoom path in the URL (?zoom=…&zoom=…), so that links and browser Back
 * work. Uses the sentence filter's URL helpers, which keep all other params
 * (view and the sentence). */

import { readUrlParams, updateUrlParams } from "../shared/sentence";

const param = "zoom";

/** Path of node ids from the root, as written by writeZoomPath. */
export function readZoomPath(): string[] {
  return ["root", ...readUrlParams().getAll(param).filter(Boolean)];
}

/** One history entry per zoom step, so Back zooms out. */
export function writeZoomPath(ids: string[]) {
  updateUrlParams(
    { [param]: ids.length > 1 ? ids.slice(1) : null },
    { push: true },
  );
}

/* Size and labels in the URL (?size=money|regular, ?labels=acronyms), so a
 * shared link shows the same map. The defaults are not written. A toggle
 * replaces the history entry (it is not a step to go Back to). */

const sizeValues = ["results", "money", "regular"] as const;
const labelValues = ["names", "acronyms"] as const;

export function readZoomOptions(): {
  sizeBy: (typeof sizeValues)[number];
  labels: (typeof labelValues)[number];
} {
  const params = readUrlParams();
  const size = params.get("size");
  const labels = params.get("labels");
  return {
    sizeBy: sizeValues.find((value) => value === size) ?? "results",
    labels: labelValues.find((value) => value === labels) ?? "names",
  };
}

export function writeZoomOptions(options: {
  sizeBy?: (typeof sizeValues)[number];
  labels?: (typeof labelValues)[number];
}) {
  updateUrlParams({
    ...(options.sizeBy && {
      size: options.sizeBy === "results" ? null : options.sizeBy,
    }),
    ...(options.labels && {
      labels: options.labels === "names" ? null : options.labels,
    }),
  });
}
