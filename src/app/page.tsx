import type { Metadata } from "next";
import Link from "next/link";
import { typography } from "@un-eosg/ui/typography";
import { SiteShell } from "@/components/SiteShell";
import { HomeChartCards } from "@/components/HomeChartCards";
import { RelatedResources } from "@/components/RelatedResources";
import {
  secretariatResources,
  countryTeamResources,
  organizationResources,
} from "@/lib/related-resources";

export const metadata: Metadata = { title: "Home" };

export default function Home() {
  const sections = [
    {
      id: "secretariat" as const,
      href: "/secretariat",
      title: "UN Secretariat",
      description:
        "The UN Secretariat’s departments, offices and missions report results and plan deliverables through the programme budget.",
    },
    {
      id: "system" as const,
      href: "/system",
      title: "UN System",
      description:
        "UN funds, programmes, specialized agencies and other organizations work together, including through country teams around the world.",
    },
  ];
  return (
    <SiteShell activeHref="/">
      <h1 className={typography.pageTitle}>Explore the results of the UN.</h1>
      <p className={`${typography.lead} mt-3 leading-relaxed`}>
        Discover what the UN Secretariat and the wider UN System aim to achieve,
        deliver and report.
      </p>
      <div className="mt-10 grid grid-cols-1 gap-y-8 md:grid-cols-2 md:gap-y-3">
        {sections.map((section) => (
          <section
            key={section.id}
            aria-labelledby={`home-${section.id}`}
            className="grid min-w-0 grid-cols-1 gap-y-3 md:row-span-3 md:grid-rows-subgrid md:first:pr-8 md:last:border-l md:last:pl-8 lg:first:pr-12 lg:last:pl-12"
          >
            <div className="pb-4">
              <h2 id={`home-${section.id}`} className={typography.cardTitle}>
                <Link
                  href={section.href}
                  className="hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-un-blue"
                >
                  {section.title}
                </Link>
              </h2>
              <p className={`${typography.body} mt-3 text-muted-foreground`}>
                {section.description}
              </p>
            </div>
            <HomeChartCards section={section.id} />
          </section>
        ))}
      </div>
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
    </SiteShell>
  );
}
