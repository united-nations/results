"use client";

import { usePublicJson } from "@/hooks/usePublicJson";
import type { BudgetSectionText } from "@/lib/programme-budget";
import { SourceCitation } from "../shared/card/SourceCitation";
import { SourceText } from "../shared/card/SourceText";

/** The pointer the site shows for each kind of section-only source note:
 * a plain pointer to the printed paragraph (the citation and "Show
 * original" next to it give the printed text), not a paraphrase of it.
 * Owner decision (December 2026): Sect. 23 prints no objective of its own
 * (para. 23.13 (a)); a note of an unknown kind stops the page. */
const noteLines: Record<string, (paragraph: string) => string> = {
  objective_printed_elsewhere: (paragraph) => `See para. ${paragraph}.`,
};

function Heading({ children }: { children: string }) {
  return (
    <h3 className="text-xs font-semibold tracking-[0.14em] text-foreground/65 uppercase">
      {children}
    </h3>
  );
}

/** Objective note and strategy of a budget section that no office owns,
 * as the budget prints them (with citation and "Show original"). Nothing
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
  return (
    <div className="space-y-6">
      {text.notes.length > 0 && (
        <section className="space-y-2">
          <Heading>Objective</Heading>
          {text.notes.map((note) => {
            const line = noteLines[note.kind];
            if (!line)
              throw new Error(`Unknown section note kind ${note.kind}`);
            return (
              <div key={note.kind} className="space-y-1">
                <p>
                  {line(note.paragraph)}
                  <SourceCitation
                    citation={{
                      symbol: text.symbol,
                      locator: `para. ${note.paragraph}`,
                      pages: [note.paragraphPage],
                    }}
                    original={[{ role: "paragraph", raw: note.raw }]}
                  />
                </p>
              </div>
            );
          })}
        </section>
      )}
      {text.strategy.length > 0 && (
        <section>
          <Heading>How it works</Heading>
          <SourceText
            className="mt-3"
            query={query}
            groups={text.strategy.map((entry) => ({
              title: null,
              paragraphs: [entry.text],
              source: entry.source,
              symbol: text.symbol,
              origin: entry.blocks,
            }))}
          />
        </section>
      )}
    </div>
  );
}
