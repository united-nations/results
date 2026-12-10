import type { Metadata } from "next";
import { SiteShell } from "@/components/SiteShell";
import { RelatedResources } from "@/components/RelatedResources";
import { HomeHero } from "@/components/home/HomeHero";
import { HomeSystemBand } from "@/components/home/HomeSystemBand";
import { HomeFeatured } from "@/components/home/HomeFeatured";
import { HomeShortcuts } from "@/components/home/HomeShortcuts";
import { homeData } from "@/components/home/home-data";
import { PrototypeBar } from "@/components/prototype/PrototypeBar";
import styles from "@/components/home/home.module.css";
import {
  secretariatResources,
  countryTeamResources,
  organizationResources,
} from "@/lib/related-resources";

export const metadata: Metadata = { title: "Home" };

export default function Home() {
  const data = homeData();
  return (
    <SiteShell
      activeHref="/"
      topBar={
        // Home has no section header: only the home header (?home=,
        // pre-paint) and the area colours of the tiles.
        <PrototypeBar
          options={[]}
          groups={[]}
          defaultId=""
          switches={["home", "areas"]}
        />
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
            secretariatResources[0],
            organizationResources[1],
            organizationResources[0],
            countryTeamResources[0],
          ]}
        />
      </div>
    </SiteShell>
  );
}
