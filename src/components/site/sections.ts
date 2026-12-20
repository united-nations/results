import {
  Building2,
  Globe2,
  ListChecks,
  BadgeCheck,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import { SHOW_ORG_RESULTS, SHOW_PREVIEW } from "@/lib/site-variant";

export type SubSection = {
  href: string;
  label: string;
  /** One plain line: what the reader finds there. */
  description: string;
  icon: LucideIcon;
  /** Query parameters the tab link carries from the current page, e.g. the
   * area (`about`) from Results to Deliverables. */
  carry?: readonly string[];
};

export type SiteSection = {
  id: "secretariat" | "system";
  label: string;
  /** Who belongs to the section, in plain words. */
  scope: string;
  pages: readonly SubSection[];
};

/** The two sections of the site and their pages: one model for the header,
 * the mobile menu and the tabs of the page intro. */
export const siteSections: readonly SiteSection[] = [
  {
    id: "secretariat",
    label: "UN Secretariat",
    scope: "Departments, offices and missions",
    pages: [
      {
        href: "/secretariat/results/",
        label: "Results",
        description: "By area of work",
        icon: BadgeCheck,
      },
      {
        href: "/secretariat/deliverables/",
        label: "Deliverables",
        description: "Planned and delivered outputs",
        icon: ListChecks,
        carry: ["about"],
      },
      // In review: extended profile only (branch peacekeeping/explore).
      ...(SHOW_PREVIEW
        ? [
            {
              href: "/secretariat/peacekeeping/",
              label: "Peacekeeping",
              description: "What the missions report",
              icon: ShieldCheck,
            },
          ]
        : []),
    ],
  },
  {
    id: "system",
    label: "UN System",
    scope: "Funds, programmes, agencies and country teams",
    pages: [
      {
        href: "/system/organizations/",
        label: "Organizations",
        description: SHOW_ORG_RESULTS
          ? "Results, money by goal and reports"
          : "Coming soon",
        icon: Building2,
      },
      {
        href: "/system/country-teams/",
        label: "Country teams",
        description: "Frameworks by country",
        icon: Globe2,
      },
    ],
  },
];

const trim = (path: string) => path.replace(/\/+$/, "") || "/";

/** The section of a path: /secretariat/… and /system/… (and the older
 * Secretariat pages that still use the Secretariat frame). */
export function sectionOf(path: string | undefined) {
  if (!path) return undefined;
  const clean = trim(path);
  if (clean.startsWith("/system") || clean.startsWith("/un-system"))
    return siteSections[1];
  if (
    clean.startsWith("/secretariat") ||
    clean.startsWith("/beneficiaries") ||
    clean.startsWith("/locations")
  )
    return siteSections[0];
  return undefined;
}

/** True when `path` is the page `href` (or below it). */
export function isCurrentPage(path: string | undefined, href: string) {
  if (!path) return false;
  const clean = trim(path);
  const target = trim(href);
  return clean === target || clean.startsWith(`${target}/`);
}
