"use client";

import { usePublicJson } from "@/hooks/usePublicJson";
import {
  PanelReadMore,
  PanelSection,
  PanelText,
} from "@/components/look/PanelKit";
import type { BudgetSectionText } from "@/lib/programme-budget";
import { budgetDocumentHref } from "@/lib/budget-citation";
import { BudgetSource } from "../shared/card/BudgetSource";
import { SourceText } from "../shared/card/SourceText";

/** The pointer the site shows for each kind of section-only source note:
 * a plain pointer to the printed paragraph (the citation and "Show
 * original" next to it give the printed text), not a paraphrase of it.
 * Owner decision (December 2026): Sect. 23 prints no objective of its own
 * (para. 23.13 (a)); a note of an unknown kind stops the page. */
const noteLines: Record<string, (paragraph: string) => string> = {
  objective_printed_elsewhere: (paragraph) => `See para. ${paragraph}.`,
};

/** The source link at the bottom of a section panel (owner, 21 Dec
 * 2026: no info marks): the page of the section's first printed text
 * (its objective note, else its strategy). Nothing for a section without
 * texts of its own. */
export function SectionSource({
  section,
  edition,
}: {
  section: string;
  edition: number;
}) {
  // The same file as SectionTexts (the browser cache serves it again);
  // its load state shows there.
  const file = usePublicJson<Record<string, BudgetSectionText>>(
    "/data/section-texts.json",
  );
  const text = file.data?.[section];
  if (!text) return null;
  const href = text.notes[0]
    ? budgetDocumentHref(text.symbol, text.notes[0].paragraphPage)
    : text.strategy[0]?.source;
  return href ? (
    <BudgetSource href={href} edition={edition} of={`Section ${section}`} />
  ) : null;
}

/** Objective note and strategy of a budget section that no office owns,
 * as the budget prints them (the one source link is SectionSource), each an
 * open panel section; a long text clips with "Read more" (r11). Nothing
 * for other sections. */
export function SectionTexts({
  section,
  query,
  registry,
}: {
  section: string;
  query?: string | null;
  /** The mandates.un.org list of the section (SourceText). */
  registry: string;
}) {
  const file = usePublicJson<Record<string, BudgetSectionText>>(
    "/data/section-texts.json",
  );
  if (file.failed)
    return (
      <p role="status" className="text-sm text-muted-foreground">
        The budget text could not be loaded.{" "}
        <button
          type="button"
          className="underline underline-offset-4"
          onClick={file.retry}
        >
          Try again
        </button>
      </p>
    );
  const text = file.data?.[section];
  if (!text) return null;
  const strategyGroups = text.strategy.map((entry) => ({
    title: null,
    paragraphs: [entry.text],
    source: entry.source,
    symbol: text.symbol,
    origin: entry.blocks,
  }));
  // Long texts in the one "Read more" of the panels; open when a search
  // word is inside.
  const strategyText = text.strategy
    .map((entry) => entry.text)
    .join(" ")
    .toLowerCase();
  const words = (query ?? "")
    .toLowerCase()
    .split(/\s+/)
    .filter((word) => word.length > 1);
  return (
    <>
      {text.notes.length > 0 && (
        <PanelSection question="What is its objective?">
          <PanelText>
            {text.notes.map((note) => {
              const line = noteLines[note.kind];
              if (!line)
                throw new Error(`Unknown section note kind ${note.kind}`);
              return <p key={note.kind}>{line(note.paragraph)}</p>;
            })}
          </PanelText>
        </PanelSection>
      )}
      {text.strategy.length > 0 && (
        <PanelSection question="What is its strategy?">
          <PanelReadMore
            length={strategyText.length}
            reveal={words.some((word) => strategyText.includes(word))}
            revealKey={query ?? ""}
          >
            <PanelText>
              <SourceText
                query={query}
                registry={registry}
                collapsible={false}
                groups={strategyGroups}
                cite="none"
              />
            </PanelText>
          </PanelReadMore>
        </PanelSection>
      )}
    </>
  );
}
