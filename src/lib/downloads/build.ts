/* Builds one download file. Only the download route (build time), the
 * manifest script and the tests call it; pages read manifest.json. */
import type { DownloadFormat, DownloadSetId } from "./catalogue";
import { countryTeamsSet } from "./country-teams";
import { peacekeepingSet } from "./peacekeeping";
import { mainTable, toCsv, toJson } from "./formats";
import {
  systemOrganizationResultsSet,
  systemOrganizationsSet,
} from "./organizations";
import {
  secretariatDeliverablesSet,
  secretariatResultsSet,
} from "./secretariat";
import type { DownloadSet } from "./types";
import { toXlsx } from "./xlsx";

const builders: Record<DownloadSetId, () => DownloadSet> = {
  "secretariat-results": secretariatResultsSet,
  "secretariat-deliverables": secretariatDeliverablesSet,
  "system-organizations": systemOrganizationsSet,
  "system-organization-results": systemOrganizationResultsSet,
  "country-teams": countryTeamsSet,
  peacekeeping: peacekeepingSet,
};

const sets = new Map<DownloadSetId, DownloadSet>();
export function downloadSet(id: DownloadSetId): DownloadSet {
  let set = sets.get(id);
  if (!set) {
    set = builders[id]();
    sets.set(id, set);
  }
  return set;
}

export async function buildDownload(
  id: DownloadSetId,
  format: DownloadFormat,
): Promise<Uint8Array> {
  const set = downloadSet(id);
  if (format === "xlsx") return toXlsx(set);
  if (format === "csv") return toCsv(mainTable(set));
  return toJson(set);
}
