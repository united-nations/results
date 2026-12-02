import type { CSSProperties, ReactNode } from "react";
import type { RelatedResource } from "@/lib/related-resources";
import { ResourceCard } from "@/components/site/ResourceCard";
import styles from "@/components/site/site.module.css";

/** "Further resources": one row of compact link cards to related UN
 * websites (one column per link, at most 4 per row). */
export function RelatedResources({
  id,
  resources,
  headingLevel = 2,
  title = "Further resources",
  children,
}: {
  id: string;
  resources: readonly RelatedResource[];
  headingLevel?: 2 | 3;
  title?: string;
  /** Kept for existing callers; the row now always has one column per
   * link (at most 4). */
  columns?: 2 | 3;
  children?: ReactNode;
}) {
  const Heading = headingLevel === 3 ? "h3" : "h2";
  return (
    <section aria-labelledby={id} className={styles.resources}>
      <div className={styles.resourcesHead}>
        <Heading id={id} className={styles.resourcesTitle}>
          {title}
        </Heading>
      </div>
      <ul
        className={styles.resourceGrid}
        style={
          {
            "--count": Math.min(resources.length, 4),
          } as CSSProperties
        }
      >
        {resources.map(({ title, description, href }) => (
          <li key={href}>
            <ResourceCard
              title={title}
              description={description}
              href={href}
              headingLevel={headingLevel === 3 ? 4 : 3}
            />
          </li>
        ))}
      </ul>
      {children && <div className="mt-4">{children}</div>}
    </section>
  );
}
