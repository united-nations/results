import { PanelSourceLink } from "@/components/look/PanelKit";
import styles from "./card.module.css";

/** The one source of a side panel (owner, 21 Dec 2026: no info marks in
 * the side panels): at the bottom, a link to the page of the budget
 * document that holds the panel's text, and under it the document
 * symbol and the page. The symbol and the page come from the link
 * (documents.un.org `s=` and `#page=`); a link without them throws. */
export function BudgetSource({
  href,
  edition,
  of,
}: {
  href: string;
  edition: number;
  /** For the error message: what the source belongs to. */
  of: string;
}) {
  const url = new URL(href);
  const symbol = url.searchParams.get("s");
  const page = /^#page=(\d+)$/.exec(url.hash)?.[1];
  if (!symbol || !page)
    throw new Error(`No symbol and page in the source of ${of}: ${href}`);
  return (
    <DocumentSource
      href={href}
      label={`Read the original in the proposed programme budget for ${edition}`}
      place={`${symbol}, page ${page}`}
    />
  );
}

/** The look of the source line: the link, then `place` (the document
 * symbol and the page). Also for documents that are not the programme
 * budget (the budget reports of the peacekeeping missions). */
export function DocumentSource({
  href,
  label,
  place,
}: {
  href: string;
  label: string;
  place: string;
}) {
  return (
    <div className={styles.resultSource}>
      <PanelSourceLink
        href={href}
        label={label}
        srName={`${label}, ${place}`}
      />
      <p>{place}</p>
    </div>
  );
}
