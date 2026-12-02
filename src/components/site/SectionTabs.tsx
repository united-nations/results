import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { isCurrentPage } from "./sections";
import styles from "./site.module.css";

export type SectionTab = {
  href: string;
  label: string;
  /** One short line under the label (hidden on narrow screens). */
  description?: string;
  icon?: LucideIcon;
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
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={current ? "page" : undefined}
                className={styles.tab}
              >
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
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
