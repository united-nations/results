"use client";

import { usePublicJson } from "@/hooks/usePublicJson";
import {
  PanelReadMore,
  PanelSection,
  PanelText,
} from "@/components/look/PanelKit";
import type { BudgetSectionText } from "@/lib/programme-budget";
import { SourceCitation } from "../shared/card/SourceCitation";
import { SourceText, sourceTextMark } from "../shared/card/SourceText";

/** The pointer the site shows for each kind of section-only source note:
 * a plain pointer to the printed paragraph (the citation and "Show
 * original" next to it give the printed text), not a paraphrase of it.
 * Owner decision (December 2026): Sect. 23 prints no objective of its own
 * (para. 23.13 (a)); a note of an unknown kind stops the page. */
const noteLines: Record<string, (paragraph: string) => string> = {
  objective_printed_elsewhere: (paragraph) => `See para. ${paragraph}.`,
};

type SectionNote = BudgetSectionText["notes"][number];

/** The citation of a section note: inline, or the mark beside the
 * heading when it is the only one. */
function NoteCitation({
  symbol,
  note,
  variant = "inline",
}: {
  symbol: string;
  note: SectionNote;
  variant?: "inline" | "mark";
}) {
  return (
    <SourceCitation
      citation={{
        symbol,
        locator: `para. ${note.paragraph}`,
        pages: [note.paragraphPage],
      }}
      original={[{ role: "paragraph", raw: note.raw }]}
      variant={variant}
      label={variant === "mark" ? "Source of the objective note" : "Source"}
    />
  );
}

/** Objective note and strategy of a budget section that no office owns,
 * as the budget prints them (with citation and "Show original"), each an
 * open panel section; a long text clips with "Read more" (r11). Nothing
 * for other sections. */
export function SectionTexts({
  section,
  query,
}: {
  section: string;
  query?: string | null;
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
        <PanelSection
          question="What does it aim to achieve?"
          source={
            text.notes.length === 1 ? (
              <NoteCitation
                symbol={text.symbol}
                note={text.notes[0]}
                variant="mark"
              />
            ) : undefined
          }
        >
          <PanelText>
            {text.notes.map((note) => {
              const line = noteLines[note.kind];
              if (!line)
                throw new Error(`Unknown section note kind ${note.kind}`);
              return (
                <p key={note.kind}>
                  {line(note.paragraph)}
                  {text.notes.length > 1 && (
                    <NoteCitation symbol={text.symbol} note={note} />
                  )}
                </p>
              );
            })}
          </PanelText>
        </PanelSection>
      )}
      {text.strategy.length > 0 && (
        <PanelSection
          question="How does it work?"
          source={sourceTextMark(strategyGroups, "Source of the strategy")}
        >
          <PanelReadMore
            length={strategyText.length}
            reveal={words.some((word) => strategyText.includes(word))}
            revealKey={query ?? ""}
          >
            <PanelText>
              <SourceText
                query={query}
                collapsible={false}
                groups={strategyGroups}
                cite={strategyGroups.length === 1 ? "none" : "inline"}
              />
            </PanelText>
          </PanelReadMore>
        </PanelSection>
      )}
    </>
  );
}
