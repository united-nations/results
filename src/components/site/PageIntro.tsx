import type { ReactNode } from "react";
import { pageContainer } from "@/lib/site-config";
import { cn } from "@/lib/utils";
import { ColorStrip } from "./ColorStrip";
import type { StripSegment } from "./identity";
import { SectionTabs } from "./SectionTabs";
import { isCurrentPage, siteSections, type SiteSection } from "./sections";
import styles from "./site.module.css";

/** Full-bleed page intro on the warm band, compact (about 130px at 1440 so
 * the page content starts high): optional eyebrow, the h1 (40px/700), a
 * one-line lead (hidden below 640px), an optional slot on the title row
 * (tabs) and an optional colour strip along the bottom edge. Pass it to
 * `SiteShell`'s `intro`. */
export function PageIntro({
  eyebrow,
  title,
  lead,
  aside,
  segments,
  segmentsLabel,
  hideTitle = false,
  className,
}: {
  eyebrow?: ReactNode;
  /** The h1. Use <span className="font-light"> for a light second part. */
  title: ReactNode;
  /** The h1 for screen readers only: the page content has its own visible
   * title, and the band shows only the aside (the section tabs). */
  hideTitle?: boolean;
  lead?: ReactNode;
  /** Right-hand slot on wide screens, below the lead on narrow ones. */
  aside?: ReactNode;
  segments?: readonly StripSegment[];
  /** What the strip stands for (each segment then names itself on hover). */
  segmentsLabel?: string;
  className?: string;
}) {
  return (
    <div className={cn(styles.intro, className)}>
      <div
        className={cn(pageContainer, styles.introInner)}
        data-title-hidden={hideTitle || undefined}
      >
        {hideTitle ? (
          <h1 className="sr-only">{title}</h1>
        ) : (
          <div className="min-w-0">
            {eyebrow && <p className={styles.introEyebrow}>{eyebrow}</p>}
            <h1 className={styles.introTitle}>{title}</h1>
            {lead && <p className={styles.introLead}>{lead}</p>}
          </div>
        )}
        {aside && <div className={styles.introAside}>{aside}</div>}
      </div>
      {segments && (
        <ColorStrip
          segments={segments}
          label={segmentsLabel}
          className={styles.introStrip}
        />
      )}
    </div>
  );
}

const titles: Record<SiteSection["id"], string> = {
  secretariat: "UN Secretariat",
  system: "UN System",
};

/** The intro of the Secretariat and UN System pages: their page tabs and
 * the colour strip. The section name is the h1 for screen readers only;
 * the site header and the page's own title already say it visibly. */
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
  return (
    <PageIntro
      title={`${titles[id]}${page ? `: ${page.label}` : ""}`}
      hideTitle
      segments={section.segments}
      segmentsLabel={section.segmentsLabel}
      aside={
        <SectionTabs
          items={section.pages}
          activeHref={activeHref}
          label={`${section.label} pages`}
        />
      }
    />
  );
}
