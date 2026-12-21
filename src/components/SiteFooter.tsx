import { pageContainer } from "@/lib/site-config";
import { SiteFamily } from "@un-eosg/ui/components/site-family";
import { SiteFooter as SharedFooter } from "@un-eosg/ui/components/site-footer";
export function SiteFooter() {
  return (
    <>
      {/* The four sister sites, directly above the un.org footer. */}
      <SiteFamily current="results" containerClassName={pageContainer} />
      <SharedFooter locale="en" containerClassName={pageContainer} />
    </>
  );
}
