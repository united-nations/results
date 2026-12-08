// Short headlines of the 2025 results (Organizations page: the text of
// the cards and the panel, owner decision 8 Dec 2026; no person has read
// them yet, see the review file). Tier 1 only: the
// headline is the verified statement with words removed, nothing added or
// changed (except the case of the first letter). The words that may go:
// - the organization's name or code as the subject at the start, only
//   when a verb follows it ("WFP reached …", "WFP also reached …"). The
//   name stays when "'s" or a noun follows it ("WHO's surveillance
//   systems", "IOM shelter operations", "The OPCW Secretariat"): it says
//   whose work it is, and without it the phrase can lose its article
//   (review V6 #5). A verb: a lower-case word in -ed (not a noun such as
//   "seed") or a common irregular past form;
// - the plain year phrase when the result covers 2025 (no period label):
//   "In 2025, " at the start, or "in/during 2025" at the end of a clause
//   (before "." or ";") with no other year in that clause. Never in the
//   middle of a clause ("still operating in 2025, in the United States").
// Every other word stays: figures, qualifiers, negations, other dates,
// credit words. checkHeadline proves that only these words went and that
// the numbers are unchanged; it does not prove that the meaning is the
// same, so a person must read the headlines. The build
// (system-results-2025.mjs) throws on any headline that fails the check.
// Anything else (reorder, other words) is Tier 2: a draft for a person.

/** Names an organization's statements use for it as the subject. The
 * card code and CEB name, the extraction file's acronym and name, and a
 * few spellings of the reports. "UN" alone is never one (too broad). */
const extraAliases = {
  "UN Women": ["UN-Women"],
  UNITAID: ["Unitaid"],
  "UN Secretariat": ["The Secretariat"],
};

export function organizationAliases({ code, names = [] }) {
  const all = [code, ...names, ...(extraAliases[code] ?? [])].filter(
    (name) => name && name !== "UN",
  );
  // Longest first, so "UN Women" wins over a shorter overlap.
  return [...new Set(all)].sort((a, b) => b.length - a.length);
}

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Words in -ed that are not past-tense verbs. */
const notVerbs = new Set([
  "seed",
  "need",
  "speed",
  "feed",
  "bed",
  "red",
  "hundred",
  "united",
  "related",
  "based",
  "dedicated",
  "integrated",
  "combined",
  "advanced",
  "expanded",
]);
/** Common irregular past forms (and "has", "is", "was"). */
const irregular = new Set([
  "led",
  "made",
  "built",
  "brought",
  "began",
  "became",
  "set",
  "met",
  "ran",
  "held",
  "sent",
  "gave",
  "took",
  "grew",
  "kept",
  "won",
  "saw",
  "spent",
  "drew",
  "wrote",
  "sold",
  "bought",
  "taught",
  "found",
  "put",
  "cut",
  "lent",
  "rose",
  "has",
  "had",
  "have",
  "is",
  "was",
  "were",
]);
const adverbs = new Set(["also", "further", "jointly", "directly"]);

/** True when `words` (the tokens after the organization's name) start
 * with a verb, perhaps after one adverb ("also reached"). */
export function verbFollows(words) {
  const word = adverbs.has(words[0]) ? words[1] : words[0];
  if (!word || !/^\p{Ll}/u.test(word)) return false;
  return irregular.has(word) || (/ed$/.test(word) && !notVerbs.has(word));
}

/** Tokens: words (numbers with their separators: "1,100", "26.3",
 * "2024-2025"), the possessive "'s", and single punctuation marks. */
export function tokens(text) {
  return (
    text.match(
      /['’]s(?![\p{L}\p{N}])|[\p{L}\p{N}]+(?:[-–.,/][\p{L}\p{N}]+)*|[^\s\p{L}\p{N}]/gu,
    ) ?? []
  );
}

/** The Tier 1 headline of a statement, or null when no word can go. */
const yearPattern = /(?:19|20)\d\d/;

export function tier1Headline({ statement, periodLabel, aliases }) {
  let text = statement;
  if (periodLabel === null) {
    text = text.replace(/^(?:In|During) 2025, /, "");
    // "… in 2025." / "… in 2025;" at the end of a clause with no other year.
    text = text
      .split(/(?<=;) /)
      .map((clause) => {
        const match = / (?:in|during) 2025(?=[.;]?$)/.exec(clause);
        if (!match) return clause;
        const rest = clause.slice(0, match.index);
        return yearPattern.test(rest)
          ? clause
          : rest + clause.slice(match.index + match[0].length);
      })
      .join(" ");
  }
  const names = aliases.map(escape).join("|");
  if (names) {
    // "WFP reached …" → "Reached …"; the name stays before "'s", a noun,
    // "and" (a shared subject) or a capitalised word.
    const match = new RegExp(`^(?:${names}) `, "u").exec(text);
    if (match && verbFollows(tokens(text.slice(match[0].length))))
      text = text.slice(match[0].length);
  }
  text = text.charAt(0).toUpperCase() + text.slice(1);
  return text === statement ? null : text;
}

/** Spans that Tier 1 may remove, as token lists. `atStart`: the org name
 * may go only at the start of the sentence (after a removed year phrase or
 * a kept "The"). */
function removable({ periodLabel, aliases }) {
  const year =
    periodLabel === null
      ? {
          start: [
            ["In", "2025", ","],
            ["During", "2025", ","],
          ],
          end: [
            ["in", "2025"],
            ["during", "2025"],
          ],
        }
      : { start: [], end: [] };
  const names = aliases.map((name) => tokens(name));
  return { year, names };
}

/** Proves that `headline` is the statement with only Tier 1 words removed.
 * Returns { ok: true } or { ok: false, reason }. */
export function checkHeadline({ statement, headline, periodLabel, aliases }) {
  if (typeof headline !== "string" || !headline.trim())
    return { ok: false, reason: "empty headline" };
  if (headline.length >= statement.length)
    return { ok: false, reason: "not shorter than the statement" };
  const source = tokens(statement);
  const target = tokens(headline);
  if (target.join(" ") !== tokens(headline.replace(/\s+/g, " ")).join(" "))
    return { ok: false, reason: "white space" };
  const { year, names } = removable({ periodLabel, aliases });
  const same = (a, b, first) =>
    a === b ||
    (first && a.toLowerCase() === b.toLowerCase() && a.slice(1) === b.slice(1));
  const fits = (at, run) => run.every((word, k) => source[at + k] === word);
  // The run ends its clause (before "." at the end, ";" or the end) and
  // the clause has no other year.
  const clauseEnd = (at, length) => {
    const next = source[at + length];
    if (!(
      next === undefined ||
      next === ";" ||
      (next === "." && at + length === source.length - 1)
    ))
      return false;
    let from = at;
    while (from > 0 && source[from - 1] !== ";") from -= 1;
    return !source.slice(from, at).some((word) => yearPattern.test(word));
  };
  const memo = new Map();
  // i: next statement token; j: next headline token; start: only removed
  // words or a kept "The" so far.
  const walk = (i, j, start) => {
    const key = `${i},${j},${start}`;
    if (memo.has(key)) return memo.get(key);
    let result = false;
    if (i === source.length) result = j === target.length;
    else {
      if (j < target.length && same(source[i], target[j], j === 0))
        result = walk(
          i + 1,
          j + 1,
          start && j === 0 && /^the$/i.test(source[i]),
        );
      if (i === 0)
        for (const run of year.start)
          if (!result && fits(i, run)) result = walk(i + run.length, j, start);
      for (const run of year.end)
        if (!result && fits(i, run) && clauseEnd(i, run.length))
          result = walk(i + run.length, j, start);
      if (start)
        for (const run of names)
          if (
            !result &&
            j === 0 &&
            fits(i, run) &&
            verbFollows(source.slice(i + run.length))
          )
            result = walk(i + run.length, j, false);
    }
    memo.set(key, result);
    return result;
  };
  if (!walk(0, 0, true))
    return { ok: false, reason: "not the statement with Tier 1 words removed" };
  return { ok: true };
}

/** Throws unless every headline passes checkHeadline. `items`: results
 * with id, statement, periodLabel, headline (optional) and aliases. */
export function assertHeadlines(items) {
  const failed = [];
  for (const item of items) {
    if (item.headline === undefined) continue;
    const check = checkHeadline(item);
    if (!check.ok) failed.push(`${item.id}: ${check.reason}`);
  }
  if (failed.length)
    throw new Error(`Headlines that are not Tier 1:\n${failed.join("\n")}`);
}
