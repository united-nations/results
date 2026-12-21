/* The download sets and their files: names only, no data, so the page
 * component and the route list them without loading a builder. */

export const downloadSets = {
  "secretariat-results": {
    stem: "un-secretariat-results-2027",
    title: "UN Secretariat results",
    /** What one row of the main table (and of the plain CSV) is. */
    rows: "results",
  },
  "secretariat-deliverables": {
    stem: "un-secretariat-deliverables-2027",
    title: "UN Secretariat deliverables",
    rows: "deliverables",
  },
  "system-organizations": {
    stem: "un-system-organizations-2025",
    title: "UN System organizations",
    rows: "organizations",
  },
  /** Extended profile only (config/site-variants.mjs): the build removes
   * its files from the other profiles (scripts/prune-site-variant.mjs). */
  "system-organization-results": {
    stem: "un-system-organization-results-2025",
    title: "UN System organizations and their results",
    rows: "results",
  },
  "country-teams": {
    stem: "un-country-teams-2025",
    title: "UN country teams",
    rows: "countries",
  },
  /** Extended profile only (SHOW_PEACEKEEPING): the build removes its files
   * from the public profile (scripts/prune-site-variant.mjs). */
  peacekeeping: {
    stem: "un-peacekeeping-indicators-2026-27",
    title: "UN peacekeeping mission indicators",
    rows: "values",
  },
} as const;

export type DownloadSetId = keyof typeof downloadSets;
export type DownloadFormat = "xlsx" | "csv" | "json";

export const downloadFormats: readonly DownloadFormat[] = [
  "xlsx",
  "csv",
  "json",
];

export const contentTypes: Record<DownloadFormat, string> = {
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  csv: "text/csv; charset=utf-8",
  json: "application/json; charset=utf-8",
};

export const downloadFileName = (id: DownloadSetId, format: DownloadFormat) =>
  `${downloadSets[id].stem}.${format}`;

/** Every file of every set, e.g. "un-country-teams-2025.csv". */
export const downloadFiles = (
  Object.keys(downloadSets) as DownloadSetId[]
).flatMap((id) =>
  downloadFormats.map((format) => ({
    id,
    format,
    file: downloadFileName(id, format),
  })),
);

export function parseDownloadFile(file: string) {
  const entry = downloadFiles.find((candidate) => candidate.file === file);
  if (!entry) throw new Error(`No download named "${file}"`);
  return entry;
}
