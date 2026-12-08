import Link from "next/link";
import { SecondaryHeader } from "@un-eosg/ui/components/secondary-header";
import { pageContainer } from "@/lib/site-config";
import { cn } from "@/lib/utils";
import { ColorStrip } from "./ColorStrip";
import { CarryLink } from "./CarryLink";
import { pageTitles, type PageTitle } from "./page-titles";
import { SectionTabs } from "./SectionTabs";
import { isCurrentPage, siteSections, type SiteSection } from "./sections";
import styles from "./site.module.css";

const titles: Record<SiteSection["id"], string> = {
  secretariat: "UN Secretariat",
  system: "UN System",
};

function Title({ title }: { title: PageTitle }) {
  return (
    <>
      {title.strong}
      <span className="font-light">{title.rest}</span>
    </>
  );
}

/** The intro of the Secretariat and UN System pages, with their page tabs.
 * Prototype (r10): both header versions are in the HTML and CSS shows
 * the chosen one (`data-header-only`, see header-version.ts). The hidden
 * version is display: none, so it is not in the accessibility tree.
 * A: the section band with a short colour key.
 * B (default): the sister-site pattern, underline tabs and then the page
 * title. */
export function SectionIntro({
  section: id,
  activeHref,
}: {
  section: SiteSection["id"];
  activeHref: string;
}) {
  const section = siteSections.find((entry) => entry.id === id)!;
  const page = section.pages.find((entry) =>
    isCurrentPage(activeHref, entry.href),
  );
  if (!page)
    throw new Error(`SectionIntro: no ${section.label} page at ${activeHref}`);
  const title = pageTitles[page.href];
  if (!title) throw new Error(`SectionIntro: no page title for ${page.href}`);
  const tabs = (
    <SectionTabs
      items={section.pages}
      activeHref={activeHref}
      label={`${section.label} pages`}
    />
  );
  return (
    <>
      {/* A: the section name, a short key of its colours, the toggle. */}
      <div
        data-header-only="a"
        className={cn(styles.intro, styles.introHairline)}
      >
        <div className={cn(pageContainer, styles.introInner)}>
          <div className="min-w-0">
            <h1 className={cn(styles.introTitle, styles.introTitleA)}>
              {titles[id]}
              <span className="sr-only">: {page.label}</span>
            </h1>
            <ColorStrip
              segments={section.segments}
              gap={false}
              className={styles.introKey}
            />
          </div>
          <div className={styles.introAside}>{tabs}</div>
        </div>
      </div>

      {/* B: underline tabs (shared SecondaryHeader), then the page title. */}
      <div data-header-only="b">
        <SecondaryHeader
          items={section.pages}
          label={`${section.label} pages`}
          activeHref={page.href}
          transparency="none"
          className="static top-auto"
          containerClassName="max-w-6xl px-4 sm:px-8 lg:px-16"
          renderLink={({ href, children, className, ...props }) => {
            const item = section.pages.find((entry) => entry.href === href)!;
            const linkClass = cn(className, styles.underlineTab);
            return item.carry && item.href !== page.href ? (
              <CarryLink
                href={href}
                carry={item.carry}
                className={linkClass}
                {...props}
              >
                {children}
              </CarryLink>
            ) : (
              <Link href={href} className={linkClass} {...props}>
                {children}
              </Link>
            );
          }}
        />
        <div className={cn(pageContainer, styles.pageHead)}>
          <h1 className={styles.pageTitle}>
            <Title title={title} />
          </h1>
        </div>
      </div>
    </>
  );
}
