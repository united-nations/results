"use client";

import { useId, useState, type ReactNode } from "react";
import { ChevronDown, FileText } from "lucide-react";
import {
  budgetDocumentHref,
  pageText,
  type BudgetCitation,
  type OriginalBlock,
} from "@/lib/budget-citation";
import { cn } from "@/lib/utils";
import styles from "./card.module.css";

/** The pages of a citation, each a link into the PDF: "p. 15",
 * "pp. 15–16". */
function Pages({ citation }: { citation: BudgetCitation }) {
  const { pages, symbol } = citation;
  if (!pages.length) return null;
  const link = (page: number) => (
    <a
      key={page}
      href={budgetDocumentHref(symbol, page)}
      target="_blank"
      rel="noreferrer"
      className={styles.citeLink}
      aria-label={`${symbol}, page ${page} (opens the PDF in a new tab)`}
    >
      {page}
    </a>
  );
  return pages.length === 1 ? (
    <>p. {link(pages[0])}</>
  ) : (
    <>
      pp. {link(pages[0])}–{link(pages.at(-1)!)}
    </>
  );
}

/** One printed block, verbatim: white space as printed (the tab after a
 * paragraph number, line breaks between table rows), then its Word
 * footnotes. */
function OriginalLine({ block }: { block: OriginalBlock }) {
  return (
    <>
      <p className={styles.originalText} data-role={block.role}>
        {block.raw}
      </p>
      {block.footnotes &&
        block.footnotes.split(" | ").map((note) => (
          <p key={note} className={styles.originalNote}>
            {note}
          </p>
        ))}
    </>
  );
}

/** The source of a block of budget text (C2), behind one small icon
 * button: the button (accessible name "Source", aria-expanded) shows and
 * hides the citation "A/81/6 (Sect. 30), paras 30.49–30.50, p. 15", with
 * the page linked to the PDF, and the "Show original" button that opens
 * the text as printed (paragraph numbers, "(a)" markers, note letters and
 * notes; no edits). The citation stays in the page (hidden), so nothing
 * of it is lost; focus stays on the button when it opens or closes, and
 * the citation follows it in the tab order. `extra`: more printed matter
 * for the original view (e.g. the values of a figure as printed). The one
 * source control of every side panel. */
export function SourceCitation({
  citation,
  original,
  originalFrom,
  extra,
  label = "Source",
  className,
}: {
  citation: BudgetCitation;
  original?: readonly OriginalBlock[];
  /** Where the original text comes from when it is not the text as
   * printed (R9), shown above it: "Text from the Word version of A/81/6
   * (Sect. 3)/Add.2 …". */
  originalFrom?: string;
  extra?: ReactNode;
  /** Accessible name and tooltip of the icon button. */
  label?: string;
  className?: string;
}) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const [open, setOpen] = useState(false);
  const hasOriginal = !!original?.length;
  return (
    <div className={cn(styles.cite, className)}>
      <button
        type="button"
        className={styles.sourceButton}
        aria-label={label}
        title={label}
        aria-expanded={shown}
        aria-controls={`${id}-source`}
        onClick={() => setShown((value) => !value)}
      >
        <FileText aria-hidden className="size-3.5" />
      </button>
      <div id={`${id}-source`} hidden={!shown} className={styles.citeDetails}>
        <p className={styles.citeLine}>
          {/* One inline run of text, links inside it: the spaces after the
              commas and after "p." stay (they would be lost at the edges of
              flex items). */}
          <span>
            {citation.symbol}
            {citation.locator && `, ${citation.locator}`}
            {citation.pages.length > 0 && ", "}
            <Pages citation={citation} />
            {!citation.pages.length && citation.missReason && (
              <span data-miss-reason={citation.missReason}>
                , page not located
              </span>
            )}
          </span>
          {hasOriginal && (
            <button
              type="button"
              className={styles.citeToggle}
              aria-expanded={open}
              aria-controls={id}
              onClick={() => setOpen((value) => !value)}
            >
              {open ? "Hide original" : "Show original"}
              <ChevronDown
                aria-hidden
                className={open ? "size-3.5 rotate-180" : "size-3.5"}
              />
            </button>
          )}
        </p>
        {hasOriginal && (
          <div
            id={id}
            role="region"
            aria-label={`Original text, ${citation.symbol}${citation.locator ? `, ${citation.locator}` : ""}${citation.pages.length ? `, ${pageText(citation.pages)}` : ""}`}
            hidden={!open}
            className={styles.original}
          >
            {open && (
              <>
                {originalFrom && (
                  <p className={styles.originalNote}>{originalFrom}</p>
                )}
                {original!.map((block, index) => (
                  <OriginalLine key={index} block={block} />
                ))}
                {extra}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
