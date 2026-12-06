import { highlightParts } from "./text";
import styles from "./card.module.css";

/** Text with the words of the search `query` marked (<mark>); plain text
 * without a query. Matching is the same as the search (see
 * highlightParts). */
export function Highlight({
  text,
  query,
}: {
  text: string;
  query?: string | null;
}) {
  if (!query?.trim()) return text;
  return highlightParts(text, query).map((part, index) =>
    part.match ? (
      <mark key={index} className={styles.mark}>
        {part.text}
      </mark>
    ) : (
      part.text
    ),
  );
}
