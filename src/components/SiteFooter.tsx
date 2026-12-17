import { pageContainer } from "@/lib/site-config";
import { SiteFooter as SharedFooter } from "@un-eosg/ui/components/site-footer";
export function SiteFooter() {
  return <SharedFooter locale="en" containerClassName={pageContainer} />;
}
