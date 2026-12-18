import type { ReactNode } from "react";
import { SiteFooter } from "./SiteFooter";
import { Masthead } from "./site/Masthead";
import { HeaderVersionScript } from "./site/HeaderVersion";
import { PrototypeBar } from "./prototype/PrototypeBar";
import { SourceOverlayLoader } from "./sources/SourceOverlayLoader";
import { pageContainer } from "@/lib/site-config";
import { cn } from "@/lib/utils";
import { SHOW_SOURCES } from "@/lib/site-variant";

/** Page frame of this site: skip link, prototype tooling, the project
 * header (UN lockup unchanged), an optional full-bleed intro, the main
 * column and the unchanged UN footer, plus the Sources overlay (off unless
 * ?sources=1). No authentication or data access. */
export function SiteShell({
  children,
  activeHref,
  topBar,
  intro,
}: {
  children: ReactNode;
  /** The current page or section, for the header's active state; defaults
   * to the URL. */
  activeHref?: string;
  /** Tooling shown above the site header, outside the page (prototypes). */
  topBar?: ReactNode;
  /** Full-bleed page intro above the main column (see site/PageIntro). */
  intro?: ReactNode;
}) {
  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:start-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-background focus:px-4 focus:py-2.5 focus:font-medium focus:text-un-blue-text focus:shadow-lg focus:outline-2 focus:outline-un-blue"
      >
        Skip to main content
      </a>
      {/* Sets the pre-paint versions on <html> before the first paint. */}
      <HeaderVersionScript />
      {/* A section page always gets a bar, so the Sources toggle is there
          (a bare bar when the page has no versions). */}
      {topBar ??
        (intro && <PrototypeBar options={[]} groups={[]} defaultId="" />)}
      <Masthead activeHref={activeHref} />
      <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
        {intro}
        <div
          className={cn(
            pageContainer,
            // Without an intro the page title starts 2rem under the header,
            // as on the sister sites; under an intro the filter bar follows
            // the lead closely (owner, 18 Dec 2026).
            intro ? "pt-4 pb-12 sm:pb-16" : "pt-8 pb-12",
          )}
        >
          {children}
        </div>
      </main>
      <SiteFooter />
      {/* Developer overlay: where each element comes from (?sources=1),
          extended profile only. Mounted here, not in app/layout.tsx,
          which is a template file. */}
      {SHOW_SOURCES && <SourceOverlayLoader />}
    </>
  );
}
