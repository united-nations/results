import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { CarryLink } from "./CarryLink";
import { isCurrentPage } from "./sections";
import styles from "./site.module.css";

export type SectionTab = {
  href: string;
  label: string;
  /** One short line under the label (hidden on narrow screens). */
  description?: string;
  icon?: LucideIcon;
  /** Query parameters the link carries from the current page. */
  carry?: readonly string[];
};

/** Page tabs of a section: a rounded track with a white, raised current tab.
 * Real links; the current one has aria-current="page". */
export function SectionTabs({
  items,
  activeHref,
  label,
  className,
}: {
  items: readonly SectionTab[];
  activeHref: string;
  /** Accessible name of the navigation. */
  label: string;
  className?: string;
}) {
  return (
    <nav aria-label={label} className={cn(styles.tabs, className)}>
      <ul
        style={{
          gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))`,
        }}
      >
        {items.map((item) => {
          const current = isCurrentPage(activeHref, item.href);
          const Icon = item.icon;
          const linkProps = {
            "aria-current": current ? ("page" as const) : undefined,
            className: styles.tab,
          };
          const content = (
            <>
              {Icon && (
                <span className={styles.tabIcon}>
                  <Icon aria-hidden />
                </span>
              )}
              <span className="min-w-0">
                <span className={styles.tabLabel}>{item.label}</span>
                {item.description && (
                  <span className={styles.tabDescription}>
                    {item.description}
                  </span>
                )}
              </span>
            </>
          );
          return (
            <li key={item.href}>
              {item.carry && !current ? (
                <CarryLink href={item.href} carry={item.carry} {...linkProps}>
                  {content}
                </CarryLink>
              ) : (
                <Link href={item.href} {...linkProps}>
                  {content}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
