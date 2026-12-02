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
  className,
}: {
  eyebrow?: ReactNode;
  /** The h1. Use <span className="font-light"> for a light second part. */
  title: ReactNode;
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
      <div className={cn(pageContainer, styles.introInner)}>
        <div className="min-w-0">
          {eyebrow && <p className={styles.introEyebrow}>{eyebrow}</p>}
          <h1 className={styles.introTitle}>{title}</h1>
          {lead && <p className={styles.introLead}>{lead}</p>}
        </div>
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

const copy: Record<SiteSection["id"], { title: ReactNode; lead: string }> = {
  secretariat: {
    title: "UN Secretariat",
    lead: "What its offices achieve, for whom, and what they deliver.",
  },
  system: {
    title: "UN System",
    lead: "How UN organizations and country teams serve the Global Goals.",
  },
};

/** The intro of the Secretariat and UN System pages, with their page tabs. */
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
      title={
        <>
          {copy[id].title}
          {page && <span className="sr-only">: {page.label}</span>}
        </>
      }
      lead={copy[id].lead}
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
