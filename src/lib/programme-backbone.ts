import { backboneLinks } from "@/components/look/programme-backbone";
import { SISTER_SITES } from "./sister-sites";
import { withBasePath } from "./paths";
import resultsIndex from "../../data/programme-backbone-results-index.json";

/** Link builders of the shared programme page on this site (host
 * "results"): Mandates and Open UN on their hosts, Results pages local. */
export const resultsProgrammeLinks = backboneLinks({
  mandates: SISTER_SITES.mandates,
  open: SISTER_SITES.open,
  results: "",
  local: withBasePath,
});

const index: Record<string, { entity: string; sp?: string }> = resultsIndex;

/** The programme page of a Results entity id, or of one of its
 * subprogrammes (Results programme id, e.g. "9-sp-1"); null when the
 * backbone has no record for it. Plain href without the base path (for
 * next/link). */
export function programmePageHref(entityId: string, programmeId?: string) {
  const hit = programmeId
    ? index[`${entityId}:${programmeId}`]
    : index[entityId];
  if (!hit) return null;
  const params = new URLSearchParams(
    hit.sp ? { entity: hit.entity, sp: hit.sp } : { entity: hit.entity },
  );
  return `/programme/?${params}`;
}
