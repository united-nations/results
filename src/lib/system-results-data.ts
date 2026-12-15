/* Server only: import it from server components. */
import snapshot from "../../data/system-entities.json";
import impactsFile from "../../data/un-impacts-2024.json";
import reportsFile from "../../data/annual-reports-2025.json";
import extractedFile from "../../data/system-results-2025.json";
import {
  joinSystemResults,
  withPdfSha256,
  type AnnualReports,
  type ExtractedResults,
  type ExtractedSource,
  type UnImpacts,
} from "./system-results";

/* The JSON files are checked by tests/system-results-data.test.mjs; their
 * inferred types are wider (string for unions), hence the casts. */
export const unImpacts = impactsFile as unknown as UnImpacts;
export const annualReports = reportsFile as unknown as AnnualReports;
const extractedData = extractedFile as unknown as ExtractedResults & {
  sources: ExtractedSource[];
};
/* Each result carries the sha256 of its PDF (Sources overlay). */
const extracted: ExtractedResults = {
  results: withPdfSha256(extractedData.results, extractedData.sources),
};

/** Results of each organization of the Organizations page (server only;
 * SystemEntityDocuments passes them to the client explorer as props). */
export const systemResults = joinSystemResults({
  scope: {
    cards: snapshot.entities.map((entity) => entity.code),
    mergedInto: snapshot.mergedInto,
    removed: snapshot.removed,
  },
  impacts: unImpacts,
  reports: annualReports,
  extracted,
});

/** The report that each organization's 2025 results come from (its own
 * title and URL), by card code: "Selected highlights from …" in the
 * Organizations panel. Not always the report of the "Annual report" pill
 * (annual-reports-2025.json): e.g. UNICEF's results come from the
 * Executive Director's report. */
export const resultReports: Record<string, { title: string; url: string }> =
  Object.fromEntries(
    extractedData.sources.map((source) => {
      if (!source.report.title)
        throw new Error(
          `system-results-2025: no report title for ${source.code}`,
        );
      return [
        source.code,
        { title: source.report.title, url: source.report.url },
      ];
    }),
  );
