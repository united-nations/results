import type { CSSProperties, ReactNode } from "react";
import type { RelatedResource } from "@/lib/related-resources";
import { ResourceCard } from "@/components/site/ResourceCard";
import styles from "@/components/site/site.module.css";

/** "Further resources": compact link cards to related UN websites, at
 * most 3 per row. `rows` sets the rows by hand (e.g. 2 + 3 on the home
 * page); otherwise the cards wrap in rows of 3. */
function rowsOf(
  resources:
    readonly RelatedResource[] | readonly (readonly RelatedResource[])[],
): (readonly RelatedResource[])[] {
  if (resources.length === 0) return [];
  return Array.isArray(resources[0])
    ? (resources as readonly (readonly RelatedResource[])[]).slice()
    : [resources as readonly RelatedResource[]];
}

export function RelatedResources({
  id,
  resources,
  headingLevel = 2,
  title = "Further resources",
  children,
}: {
  id: string;
  resources:
    readonly RelatedResource[] | readonly (readonly RelatedResource[])[];
  headingLevel?: 2 | 3;
  title?: string;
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
      {rowsOf(resources).map((row, index) => (
        <ul
          key={index}
          className={styles.resourceGrid}
          style={{ "--count": Math.min(row.length, 3) } as CSSProperties}
        >
          {row.map(({ title, description, href }) => (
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
      ))}
      {children && <div className="mt-4">{children}</div>}
    </section>
  );
}
