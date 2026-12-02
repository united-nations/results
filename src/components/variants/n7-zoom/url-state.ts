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
