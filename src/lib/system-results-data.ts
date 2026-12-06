/* Server only: import it from server components. */
import snapshot from "../../data/system-entities.json";
import impactsFile from "../../data/un-impacts-2024.json";
import reportsFile from "../../data/annual-reports-2025.json";
import extractedFile from "../../data/system-results-2025.json";
import {
  joinSystemResults,
  type AnnualReports,
  type ExtractedResults,
  type UnImpacts,
} from "./system-results";

/* The JSON files are checked by tests/system-results-data.test.mjs; their
 * inferred types are wider (string for unions), hence the casts. */
export const unImpacts = impactsFile as unknown as UnImpacts;
export const annualReports = reportsFile as unknown as AnnualReports;
const extracted = extractedFile as unknown as ExtractedResults;

/** The joined data of the UN System results page (server only; the page
 * passes it to the client explorer as plain props). */
export const systemResults = joinSystemResults({
  cards: snapshot.entities.map((entity) => entity.code),
  impacts: unImpacts,
  reports: annualReports,
  extracted,
});
