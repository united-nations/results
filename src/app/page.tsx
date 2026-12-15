import type { Metadata } from "next";
import { SiteShell } from "@/components/SiteShell";
import { RelatedResources } from "@/components/RelatedResources";
import { HomeHero } from "@/components/home/HomeHero";
import { HomeSystemBand } from "@/components/home/HomeSystemBand";
import { HomeFeatured } from "@/components/home/HomeFeatured";
import { HomeShortcuts } from "@/components/home/HomeShortcuts";
import { homeData } from "@/components/home/home-data";
import { PrototypeBar } from "@/components/prototype/PrototypeBar";
import { ComingSoon } from "@/components/home/ComingSoon";
import styles from "@/components/home/home.module.css";
import { SHOW_PORTAL } from "@/lib/site-variant";
import {
  chairReportResults,
  openUN,
  secretariatResources,
  systemChart,
  uninfo,
} from "@/lib/related-resources";

export const metadata: Metadata = { title: "Home" };

export default function Home() {
  // Placeholder profile: the announcement only (config/site-variants.mjs).
  if (!SHOW_PORTAL)
    return (
      <SiteShell activeHref="/">
        <ComingSoon />
      </SiteShell>
    );
  const data = homeData();
  return (
    <SiteShell
      activeHref="/"
      topBar={
        // Home has no versions: the bar holds the Sources toggle only.
        <PrototypeBar options={[]} groups={[]} defaultId="" />
      }
    >
      <div className={styles.homePage}>
        <HomeHero data={data} />
        <HomeSystemBand data={data} />
        <HomeFeatured
          results={data.featured.results}
          context={data.featured.context}
          edition={data.edition}
          total={data.secretariat.results}
        />
        <HomeShortcuts data={data} />
        <RelatedResources
          id="home-resources"
          title="Further resources"
          columns={2}
          resources={[
            chairReportResults,
            secretariatResources[0],
            openUN,
            systemChart,
            uninfo,
          ]}
        />
      </div>
    </SiteShell>
  );
}
