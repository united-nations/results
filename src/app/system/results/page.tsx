import type { Metadata } from "next";
import { SystemPage } from "@/components/SystemPage";
import { RelatedResources } from "@/components/RelatedResources";
import { ResultsExplorer } from "@/components/system-results/ResultsExplorer";
import { organizationResources } from "@/lib/related-resources";
import {
  annualReports,
  systemResults,
  unImpacts,
} from "@/lib/system-results-data";

export const metadata: Metadata = { title: "UN System results" };

export default function SystemResults() {
  const checkedOn = [
    ...new Set(annualReports.reports.map((report) => report.checkedOn)),
  ].sort();
  return (
    <SystemPage activeView="results">
      <ResultsExplorer
        data={systemResults}
        meta={{
          impacts: {
            attribution: unImpacts.attribution,
            site: unImpacts.site,
            sourceUrl: unImpacts.source.url,
            revision: unImpacts.source.revision,
            licence: `Licence: ${unImpacts.licence.toLowerCase()}`,
          },
          reports: {
            checkedOn: checkedOn.at(-1) as string,
            file: annualReports.source.file,
          },
        }}
      />
      <RelatedResources
        id="system-results-resources"
        resources={organizationResources}
      />
    </SystemPage>
  );
}
