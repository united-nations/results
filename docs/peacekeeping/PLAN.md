# Peacekeeping results: plan (draft for review, 20 Dec 2026)

Branch `peacekeeping/explore`, worktree `~/worktrees/results-peacekeeping`.
Not for the public profile: everything sits behind the `preview` flag
(extended profile only) until the owner decides.

## 1. Source

The latest complete peacekeeping cycle is **2026/27** (1 July 2026 – 30 June
2027). Since this cycle the Secretary-General issues **one report per
mission** that holds both the budget performance for 2024/25 and the
proposed budget for 2026/27 (for example A/80/623, MINUSCA). These are the
reports that Open UN already links for peacekeeping money.

12 reports, all in `../programme-budget-data/data/downloads/pko2026/`
(Word and PDF, as downloaded from ODS):

| Symbol | Mission | Kind |
|---|---|---|
| A/80/596 | UNDOF | mission |
| A/80/600 | MINURSO | mission |
| A/80/607 | UNFICYP | mission |
| A/80/614 | UNISFA | mission |
| A/80/615 | UNMIK | mission |
| A/80/621 | UNMISS | mission |
| A/80/623 | MINUSCA | mission |
| A/80/624 | MONUSCO | mission |
| A/80/628 | UNSOS (Somalia support office) | support |
| A/80/634 | UNIFIL (drawdown) | mission |
| A/80/605 | UN Global Service Centre / Base at Brindisi | support |
| A/80/611 | Regional Service Centre in Entebbe | support |

A/80/567 (UN Support Office in Haiti, new) has no results framework: it is
listed with a note, no indicators. UNTSO and UNMOGIP are in the regular
budget (A/81/6 Sect. 5) and so are already on the Results page.
The `A/80/604/Add.N` files in the same folder are ACABQ reports: not used.

### What is in each report (section I.G "Results-based budgeting frameworks")

Per **component** (e.g. "Component 2: security, protection of civilians and
human rights"), **expected accomplishments** (e.g. "2.1 Enhanced explosive
threat mitigation and protection of civilians and human rights") and their
**indicators of achievement**, each with a five-year series printed inline:

> 2.1.15 Number of children released by parties to the conflict following
> dialogue (2022/23: 222; 2023/24: 118; 2024/25: 415; 2025/26: 450;
> 2026/27: 200)

- 2022/23, 2023/24, 2024/25 are **actuals**; 2025/26 and 2026/27 are
  **planned** (targets). Evidence: the 2025/26 report (A/79/765) printed
  "2023/24: 226; 2024/25: 1,000" for MINUSCA 1.1.1, and the new report
  prints "2023/24: 226; 2024/25: 593". The Brindisi and Entebbe charts
  label the series "Actual" and "Planned" and stop the actuals at 2024/25.
- Values: counts ("3,185"), percentages ("96 per cent"), with comparators
  ("≥ 28 per cent"), units ("6.4 million", "48 hours"), states ("yes",
  "no incidents"), "not applicable", "not available", and some free text
  ("1 national security sector reform strategy, 4 national policies…").
- Brindisi and Entebbe print some indicators as **charts** (Word charts with
  cached data: Planned and Actual per year). These carry a planned value
  for the past years too.
- The last component of each mission is "support" with **standard mission
  support indicators** (women international staff, recruitment days,
  property management index, accommodation, rations, …): the same in every
  mission, so they can be compared across missions.
- Outputs (the "planned outputs" lists of the old format) are no longer
  printed. Narrative: section I.B "Budget implementation for 2024/25".

First pass (stdlib Word reader, scratch): 371 indicators in 11 reports,
353 with a parsed series or chart, 18 qualitative (mostly the UNIFIL
withdrawal, where the indicators are statements without a series).

## 2. Extraction

`python/15-extract_peacekeeping_results.py` (stdlib only, like the reader
used in exploration), reading the Word files from
`PEACEKEEPING_SOURCE_DIR` (default `../programme-budget-data/data/downloads/pko2026`).

Output `data/peacekeeping-2026-27.json`:

```
{ meta: { cycle, retrieved, sources: [{symbol, sha256, url}] },
  missions: [{ id, acronym, name, kind, country, symbol, url,
               summary (I.B first paragraph), costEstimate2026_27 (gross, from II.A),
               components: [{ number, title, kind: substantive|support,
                 accomplishments: [{ id, text, indicators: [{
                   id, text, page?, chart: bool,
                   series: [{ period, kind: actual|planned, raw, value?, unit?,
                              comparator?, state? }],
                   theme, direction? }] }] }] }] }
```

- `raw` keeps the printed text. `value` only when the text is one number
  (with "million", "per cent", "hours", "days" units). Anything else stays
  text. No value is changed by hand; if a source error needs a fix, it goes
  through a correction file with a citation (owner rule), not in code.
- Page numbers: from the PDF (search the indicator number and its first
  words), so that each indicator links to `…&t=pdf#page=N`. If that is too
  unreliable, link to the report without a page.
- Build check (`tests/peacekeeping.test.mjs`): the sha256 of each source,
  counts per mission, every indicator has an id, every parsed value
  re-renders to its raw text, actual periods ≤ 2024/25.

### Target vs actual for 2024/25 (second step)

The 2025/26 reports (A/79/733 … A/79/767, also downloaded) print the
2024/25 **target**. Matching by indicator text (normalized, fuzzy, with a
reviewed match file) gives "planned 1,000, actual 593". Only exact or
reviewed matches are used. Whether a result "met" its target needs the
direction (more is better or less is better): set by a reviewed list, not
guessed; without it the site shows both numbers and no verdict.

## 3. Choosing "the most interesting results"

1. Themes by rule on the indicator and accomplishment text, reviewed:
   protection of civilians, human rights, children, conflict-related sexual
   violence, disarmament and demobilization, political process and
   elections, justice and prisons, State authority, mines and explosives,
   displacement and returns, ceasefire and border, mission support.
2. Lead indicators: substantive component, actual for 2024/25 is a
   number, about people or events on the ground (not counts of meetings).
   A curated file `data/peacekeeping-featured-2026-27.json` names 2–4 lead
   indicators per mission and 6–10 for the whole page; each entry has a
   one-line reason. Reviewed by an agent; the owner can edit it.
3. Mission support indicators go last, as a cross-mission comparison.

## 4. Display (extended profile, `?view=` versions, prototype bar)

Route `/secretariat/peacekeeping/` (a Secretariat page; peacekeeping is part
of the Secretariat). Header in the house style: a question title and a lead
with the source link, e.g. "What do UN peacekeeping missions achieve?"

Versions:

- **A. Missions** (default proposal): a map strip of the missions, then one
  card per mission (acronym, full name, country, people at a glance), with
  its 2–3 lead indicators as small charts (three actual bars, targets as
  outlined bars). A card opens a side panel with all indicators by
  component.
- **B. Topics**: the same lead indicators grouped by theme across missions
  (e.g. "Children": released children in MINUSCA, grave violations in
  MONUSCO and UNMISS). Good for readers who look for a subject.
- **C. Report view**: one mission at a time (tabs or a select), the full
  framework as in the report: component → accomplishment → indicator rows
  with the five-year series in a compact table and a sparkline.
- Optional **D. Mission support compared**: the standard support indicators
  as a table, missions in columns.

Also: a link from the Results page and the Secretariat menu (extended only),
search entries, a download (CSV/XLSX like the other pages), the Sources
overlay attributes.

Words: say "planned" and "actual", years as "2024/25". No "achieved" verdict
without a reviewed direction. Each figure links to its report.

## 5. Review and preview

- This plan: reviewed by an agent (data model, semantics, scope).
- Extraction: an adversarial check of a sample against the PDFs.
- UI: reviewed by an agent from screenshots of each version, then fixes.
- Preview: static build (SITE_VARIANT=extended) served on a spare port,
  Cloudflare quick tunnel (as before). The owner's server on :3000 stays
  untouched.

## Open questions for the owner

1. Page place: `/secretariat/peacekeeping/` (own page) or a tab/filter on
   the Results page, or both.
2. Show the 2025/26 and 2026/27 targets, or only actuals?
3. Show mission support indicators at all?
4. Money (2026/27 proposed cost per mission) on the cards: yes or no.

## 6. Decisions after review (20 Dec 2026)

**Data review** (plan reviewer, then a check of all 371 indicators against the PDFs):
- All values, pages and wordings match the PDFs. Indicator counts per report match the PDFs exactly (UNSOH has no framework).
- Chart data in Brindisi (A/80/605): a hand-typed data label is what the PDF prints, so it wins over the bar value (1.2.1: 94 % not 91 %; 1.2.5: 40 % not 39 %).
- Years 2025/26 and 2026/27 are called "planning figures" and are hidden by default. A past value printed with ≥ or ≤ is "unclear". UNSOS uses calendar years; 2025 is unclear.
- Doubtful source values stay as printed and get a flag (data/peacekeeping-source-flags-2026-27.json); no value is changed.

**Plan vs actual** (python/16-compare_prior_plans.py): the 2024/25 planning figure comes from the 2025/26 reports (A/79/7xx), matched by exact wording only (126 of 371 indicators; RSCE none). Where the 2024/25 "actual" is printed exactly as last year's plan (UNFICYP 9 of 12, MINUSCA 13 of 25, 38 in all), the page shows a neutral note: it may be a plan, not a measured result. UNFICYP left the highlights for this reason.

**Display**: two versions on /secretariat/peacekeeping/ (preview profiles only):
- Missions (default): six highlights ("chosen to show the range, not a ranking"), then one card per mission with 2–4 lead figures, each with the report's aim (higher/lower) or a "Context" tag. The side panel: lead figures, then all indicators per component, then the narrative for 2024/25.
- Report view: mission picker, all indicators in tables per component, with page links and a key.
- A CSV of all indicators and years: /data/peacekeeping-indicators-2026-27.csv.

**Not done**: the site's download catalogue and search index do not include peacekeeping yet; money (budget per mission) is not shown.
