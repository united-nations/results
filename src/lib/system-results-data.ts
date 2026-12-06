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
  cards: snapshot.entities.map((entity) => entity.code),
  impacts: unImpacts,
  reports: annualReports,
  extracted,
});
