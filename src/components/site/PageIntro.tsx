import Link from "next/link";
import { SecondaryHeader } from "@un-eosg/ui/components/secondary-header";
import { pageContainer } from "@/lib/site-config";
import { cn } from "@/lib/utils";
import { CarryLink } from "./CarryLink";
import { pageTitles, type PageTitle } from "./page-titles";
import { isCurrentPage, siteSections, type SiteSection } from "./sections";
import styles from "./site.module.css";

function Title({ title }: { title: PageTitle }) {
  return (
    <>
      {title.strong}
      <span className="font-light">{title.rest}</span>
    </>
  );
}

/** The intro of the Secretariat and UN System pages: the sister-site
 * pattern, underline tabs (shared SecondaryHeader) and then the page
 * title (header B of r10; the only header since 10 Dec 2026). */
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
  return (
    // data-section-intro: section titles below step down (globals.css).
    <div data-section-intro>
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
  );
}
