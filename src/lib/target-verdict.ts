// The budget's own verdict on a result's planned target (owner decision
// D4): "which met the planned target", "which exceeded the planned target
// of 90 per cent", "which did not meet the planned target of …". The site
// quotes the phrase from the result narrative; it never sets a value
// against a target itself and never writes a verdict of its own.
// Pure (tests load this file directly).
//
// The rules (final review r7, B1 and B2):
// - The quote is the printed phrase from its first word to the end of its
//   clause. A number keeps its separators and decimals ("1,000 clients",
//   "26.5 million actions", "87.6 per cent").
// - A negation stays in the quote ("did not meet", "without meeting",
//   "The target was not met").
// - One quote holds one verdict: a sentence with two verdicts ("exceeded
//   the target of 60 … and did not meet the planned target of 34,500")
//   gives no quote.
// - An unclear phrase ("contributed to meeting the target", "partially
//   met the target") gives no quote, and so do verdicts that disagree.

/** The verb of a verdict and the target it names: "did not meet the
 * planned target", "exceeded its target", "met the cumulative planned
 * targets", "did not meet the planned 2025 target". */
const activeVerdict =
  /\b(did not (?:fully )?meet|without meeting|met|meeting|exceeded|exceeding|surpassed|surpassing)\s+(?:the\s+|its\s+|their\s+)?(?:planned\s+)?(?:cumulative\s+)?(?:planned\s+)?(?:\d{4}\s+)?targets?\b/gi;

/** The passive form: "The target was not met", "the planned targets for
 * 2025 were not fully achieved". */
const passiveVerdict =
  /\b(?:the\s+)?(?:planned\s+)?targets?(?:\s+for\s+\d{4})?\s+(?:was|were)\s+(not\s+)?(?:fully\s+)?(?:met|exceeded|achieved|reached)\b/gi;

/** Words that change a verdict that follows them in a way the quote would
 * hide ("not met", "partially met", "contributed to meeting"). */
const unclearBefore =
  /\b(?:not|never|without|to|almost|nearly|partially|partly|largely|mostly|broadly|substantially|fully)\s+$/i;

/** The end of the clause that names the target: a semicolon, a colon, the
 * end of the sentence (a full stop that is not a decimal point: "26.5"),
 * or a word that starts a new clause (", which", ", of which", " owing
 * to", ", bringing …"). A bare comma does not end it: it can separate digits ("1,000") or
 * the items of the target ("of 95 per cent, 92 per cent and 91 per cent,
 * respectively"; "of 9 evaluation, inspection and synthesis reports"). */
export const clauseEnd =
  /[;:]|[.!?](?=\s|$)|,\s+(?:(?:of|in|for|by|with|from|to|through|among)\s+(?:which|whom)|which|as|while|whereas|but|although|though|despite|owing|due|because|since|thus|thanks|largely|mainly|mostly|primarily|among|\w+ing)\b|\s+(?:owing|due to|because|while|whereas|but|although|though|despite|which|thanks to)\b/;

/** Longest quote on a card; a longer phrase is cut at a word and ends with
 * " …" inside the quote marks. */
const longest = 90;

export type TargetVerdict = {
  /** The phrase as printed in the narrative (exact substring). */
  printed: string;
  /** What the card quotes: `printed`, or its start and " …". */
  quote: string;
};

type Found = {
  start: number;
  /** End of the verb and target words (before the "of …" or "for …"). */
  end: number;
  negative: boolean;
  active: boolean;
};

/** The sentence spans of a text: a full stop, "?" or "!" followed by
 * white space ends a sentence ("26.5" and "1,000" do not). */
function sentenceOf(text: string, index: number) {
  const ends = /[.!?](?=\s)/g;
  let start = 0;
  for (const match of text.matchAll(ends)) {
    if (match.index >= index) return start;
    start = match.index + 1;
  }
  return start;
}

/** The phrase from the verdict to the end of its clause: "of" or "for"
 * and the target it names, or nothing. Stops before the next verdict. */
function phraseOf(text: string, found: Found, next: number) {
  const rest = text.slice(found.end, next);
  const tail = /^\s+(?:of|for)\s/i.test(rest)
    ? rest.slice(
        0,
        rest.search(clauseEnd) === -1 ? rest.length : rest.search(clauseEnd),
      )
    : "";
  return text.slice(found.start, found.end + tail.length).trimEnd();
}

/** The one verdict phrase of a narrative, or null when it prints none,
 * more than one, verdicts that disagree, or a phrase that is unclear
 * (several measures: the card could not say which value the verdict is
 * about; the panel shows the whole text). */
export function targetVerdict(narrative: string): TargetVerdict | null {
  const found: Found[] = [
    ...[...narrative.matchAll(activeVerdict)].map((match) => ({
      start: match.index,
      end: match.index + match[0].length,
      negative: /^(?:did not|without)/i.test(match[1]),
      active: true,
    })),
    ...[...narrative.matchAll(passiveVerdict)].map((match) => ({
      start: match.index,
      end: match.index + match[0].length,
      negative: Boolean(match[1]),
      active: false,
    })),
  ].sort((a, b) => a.start - b.start);
  if (!found.length) return null;
  // Unclear: a word before the verdict that changes it.
  if (
    found.some((entry) =>
      unclearBefore.test(
        narrative.slice(Math.max(0, entry.start - 20), entry.start),
      ),
    )
  )
    return null;
  // Two verdicts in one sentence: no quote (never join two verdicts).
  const sentences = found.map((entry) => sentenceOf(narrative, entry.start));
  if (new Set(sentences).size !== sentences.length) return null;
  // Verdicts that disagree: no quote.
  if (new Set(found.map((entry) => entry.negative)).size > 1) return null;
  // The quote: the one active verdict ("did not meet the planned target of
  // 48"), else the one passive verdict ("The targets were not met").
  const active = found.filter((entry) => entry.active);
  const chosen =
    active.length === 1
      ? active[0]
      : active.length === 0 && found.length === 1
        ? found[0]
        : null;
  if (!chosen) return null;
  const next = found.find((entry) => entry.start > chosen.start)?.start;
  const printed = phraseOf(narrative, chosen, next ?? narrative.length);
  const quote =
    printed.length <= longest
      ? printed
      : `${printed.slice(0, longest).replace(/\s+\S*$/, "")} …`;
  return { printed, quote };
}
