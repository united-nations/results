/* The UN system organizations page content lives in ./system-orgs. This
 * server wrapper adds each organization's results (extended profile only)
 * and annual report link, so that the client bundle does not carry the
 * report files. */
import {
  resultReports,
  systemResults,
  unImpacts,
} from "@/lib/system-results-data";
import { withoutResults } from "@/lib/system-results";
import { SHOW_ORG_RESULTS } from "@/lib/site-variant";
import { OrganizationsExplorer } from "./system-orgs/OrganizationsExplorer";

export function SystemEntityDocuments() {
  return (
    <OrganizationsExplorer
      // Outside the extended profile the page has no results: the browser
      // gets the report links only (config/site-variants.mjs).
      results={
        SHOW_ORG_RESULTS ? systemResults : systemResults.map(withoutResults)
      }
      resultReports={SHOW_ORG_RESULTS ? resultReports : {}}
      highlightsSource={{
        attribution: unImpacts.attribution,
        site: unImpacts.site,
        url: unImpacts.source.url,
      }}
    />
  );
}
