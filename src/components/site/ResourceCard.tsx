import { ArrowUpRight } from "lucide-react";
import { ExternalLink } from "@un-eosg/ui/components/external-link";
import { cn } from "@/lib/utils";
import styles from "./site.module.css";

/** Host name of a link without "www.", shown so readers know where it goes. */
export function linkHost(href: string) {
  return new URL(href).hostname.replace(/^www\./, "");
}

/** A compact link card for an external resource: title with an outward
 * arrow, one short line of description and the site it opens (in a new
 * tab, announced to screen readers). */
export function ResourceCard({
  title,
  description,
  href,
  headingLevel = 3,
  className,
}: {
  title: string;
  description: string;
  href: string;
  headingLevel?: 3 | 4;
  className?: string;
}) {
  const Heading = headingLevel === 4 ? "h4" : "h3";
  return (
    <ExternalLink href={href} className={cn(styles.resource, className)}>
      <span className={styles.resourceTop}>
        <Heading className={styles.resourceTitle}>{title}</Heading>
        <ArrowUpRight aria-hidden className={styles.resourceArrow} />
      </span>
      <span className={styles.resourceDescription}>{description}</span>
      <span className={styles.resourceHost}>{linkHost(href)}</span>
    </ExternalLink>
  );
}
