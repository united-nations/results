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

| Symbol   | Mission                                     | Kind    |
| -------- | ------------------------------------------- | ------- |
| A/80/596 | UNDOF                                       | mission |
| A/80/600 | MINURSO                                     | mission |
| A/80/607 | UNFICYP                                     | mission |
| A/80/614 | UNISFA                                      | mission |
| A/80/615 | UNMIK                                       | mission |
| A/80/621 | UNMISS                                      | mission |
| A/80/623 | MINUSCA                                     | mission |
| A/80/624 | MONUSCO                                     | mission |
| A/80/628 | UNSOS (Somalia support office)              | support |
| A/80/634 | UNIFIL (drawdown)                           | mission |
| A/80/605 | UN Global Service Centre / Base at Brindisi | support |
| A/80/611 | Regional Service Centre in Entebbe          | support |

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
- (Superseded by section 8.) **C. Report view**: one mission at a time (tabs or a select), the full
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

- (Superseded by section 8.) Missions (default): six highlights ("chosen to show the range, not a ranking"), then one card per mission with 2–4 lead figures, each with the report's aim (higher/lower) or a "Context" tag. The side panel: lead figures, then all indicators per component, then the narrative for 2024/25.
- (Superseded by section 8.) Report view: mission picker, all indicators in tables per component, with page links and a key.
- A CSV of all indicators and years: /data/peacekeeping-indicators-2026-27.csv.

**Not done**: the site's download catalogue and search index do not include peacekeeping yet; money (budget per mission) is not shown.

## 7. Round 2 plan: learn from the Secretariat results and the Open UN map (20 Dec 2026)

Owner request: copy the patterns of the Secretariat results pages and of the Open UN peacekeeping map; review and iterate.

### 7.1 What the Secretariat results do that peacekeeping does not yet do

| Pattern (Secretariat results)                                                                                        | Peacekeeping now                                                  | Change                                                                                                                                                         |
| -------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Panel state in the URL with `pushState`; Back closes the panel; "Copy link" (`share`)                                | `router.replace`, no share                                        | P1: push history, popstate, share link                                                                                                                         |
| Panel section headings are questions; one source mark per section; `PanelSourceLink` "Budget document" in the footer | "Lead figures", "All N indicators"; source line under each figure | P2: question headings ("Which figures does the mission report first?", "What else does it measure?", "What happened in 2024/25?"), footer link "Budget report" |
| UN blue only for links, selection, focus; data in `--data-ink*`, maps `--data-navy`                                  | Panel header dot in UN blue                                       | P3: use `--data-navy`                                                                                                                                          |
| Search: one record per result and per office, gated by profile                                                       | none                                                              | P4: one record per mission and per lead indicator, target `?mission=`; `SHOW_PREVIEW` only; search test resolver knows `?mission=`                             |
| Downloads: catalogue set, xlsx/csv/json, manifest, test, prune rule per profile                                      | a separate CSV route that returns 404 in public                   | P5: a `peacekeeping-indicators` set in the catalogue (Indicators, Values, Missions); prune from profiles without preview; remove the separate route            |
| Full records load lazily per office (`/data/results/<entity>/results.json`)                                          | all 13 missions (~400 KB) in the page payload                     | P6: page gets summaries (leads, counts); full framework per mission from `/data/peacekeeping/<mission>.json` (force-static)                                    |
| Featured: stable key, `why`, `evidence.quote` + page, `chosenBy`, `date`; test that the quote is printed             | short + reason, no quote                                          | P7: add `quote` (exact words of the indicator), `chosenBy`, `date`; test the quote                                                                             |
| Verdict only when printed (D4)                                                                                       | aim from the report wording only; no verdict                      | keep                                                                                                                                                           |

Not copied now (with reason): hashed indicator ids and an alias file. The URL uses only the mission key; indicator numbers are stable within one cycle. Revisit when a second cycle is added.

### 7.2 A map, from Open UN and the Results country map

Open UN (`/secretariat/peacekeeping-budget`) draws missions as points (bubble area = money) with `@undp/data-viz` and fetches the basemap from GitHub at run time. Results already has its own Equal Earth SVG map (`src/components/country-teams/geo.ts`, `CountryMap.tsx`), a bundled basemap (`public/data/world-map.geojson`, UNDP, MIT) and the UN boundary disclaimer popover. So:

- M1 Reuse `geo.ts` and the bundled basemap; no new dependency, no run-time fetch.
- M2 Mission points: the coordinates of Open UN (`public/data/secretariat-entities.json` `locations[]`, the same values) go into `data/peacekeeping-places.json` with the Open UN commit as the source and the Open UN note that a dot marks the area a mission works in, not an office. ISO3 for the country shape.
- M3 One point per mission, equal size (no money on this site; the dot does not rank). Missions and support offices in two neutral marks (filled navy, ring). Country of a mission shaded lightly.
- M4 View: the map frames Africa–Middle East–Europe (12 of 13); UNSOH (Haiti) is outside the frame, so the map shows a small labelled marker at the left edge, "UNSOH, Haiti ←", that opens the mission like a point. Labels with the acronym next to each dot; leader lines where dots crowd (UNIFIL/UNDOF, UNISFA/UNMISS, RSCE).
- M5 Click or Enter on a point opens the mission panel (same panel and URL as the cards). Points are buttons in the SVG with `aria-label`; the cards below remain the full list alternative. Hover shows acronym, place and indicator count.
- M6 Disclaimer popover (existing component) and the Open UN placement note under the map.
- (Superseded by section 8.) M7 Where: a new version "Map" in the prototype bar (map at the top, the mission cards below, no highlights), next to "Missions" and "Report view". If it works, it may later replace the highlights block in "Missions".
- M8 Link to Open UN's mission budget is NOT added now (cross-site rule: links go via section/entity; ask the owner).

### 7.3 Order of work

1. P1–P3, P7 (small). 2. Map version M1–M7. 3. P6 lazy loading. 4. P4 search, P5 downloads. 5. Review screenshots, a code review, iterate.

### 7.4 Review of round 2 (20 Dec 2026): decisions

- Public export: a 404 route and `notFound()` still write files under `output: export`. The prune script removes the page, the per-profile download files and fails if peacekeeping text is left in a public build. Static params are never empty.
- History: close goes back when the panel was opened on this page (depth 1); otherwise replaceState. The Report-view picker uses replaceState. An unknown `?mission=` throws. Focus returns to the mission card on close.
- P5 downloads through the catalogue; the separate CSV route goes.
- Map: the review proposed one wide frame with Haiti in it; on screen that frame was more than half empty ocean, so the main frame is 18° W–56° E and Haiti (UNSOH) is a small labelled inset in the Atlantic (no edge marker); paths projected at build time and clipped to the frame (no 787 KB fetch); no country shading (Abyei, Golan, Kosovo, Western Sahara); labels are the targets, with hand-set offsets stored apart from the Open UN points; Levant labels stacked with leader lines; map hidden on phones; the SVG is an image with a label that points to the cards, which stay the keyboard list.
- P4: one search record per mission, not per indicator.
- P7: the featured file stores the first words of each indicator as a guard against renumbering, plus chosenBy and date; no copy-locking test.
- P6 lazy loading: dropped (page is 88 KB gzipped).

### 7.5 Code review of round 2 (20 Dec 2026): fixed

- Next.js's fast path for replaceState does not update useSearchParams, so a panel opened by a link could not close. The page now reads `?mission=` with the Results page's URL helpers (useUrlSearch, updateUrlParams).
- A second close before the popstate is ignored; focus returns to the opener, else to the card.
- An unknown `?mission=` no longer breaks the page: the key is cleared and a notice names it (as the Results page does for an old `?result=`).
- Map: separate hit areas for label and dot (UNDOF's box covered UNIFIL); the tooltip flips below near the top and stays inside the frame; clip id from the mission key.
- Search opens the panel as a panel (focus); download keys are unique (RSCE prints 11.1.2 twice) and a test checks the keys.

## 8. Round 3 (21 Dec 2026): one view, cards and map

Owner's request: keep the Missions version, drop the highlights, one card
per mission with a few good results, a panel that reads like the report
(all components) with fewer numbers, the aim as a mark not a sentence, a
toggle between the cards and the map, and the kinds of Open UN.

- **Kinds.** Open UN groups the 13 accounts in three kinds
  (`peacekeepingAccountKind`, budgetCategory): 9 peacekeeping missions,
  2 support offices (UNSOS, UNSOH: they supply a force that is not a UN
  mission) and 2 service centres (RSCE, UNGSC). The extractor writes the
  same kinds; a test compares them with `data/peacekeeping-places.json`.
  Map: dot, square, ring.
- **Haiti.** A/80/567 is the ACABQ report on UNSOH's financing
  arrangements (1 Oct 2025 – 30 Jun 2026), not a budget report: it has no
  results framework. ACABQ's report on the UNSOH budgets (A/80/604/Add.8)
  cites the Secretary-General's reports A/80/630 and A/80/860, which are
  not in the downloads. Open: the owner decides whether to add them.
- **One view.** The Report view and the highlights are gone; the version
  bar too. A PillToggle "Cards / Map" (`?view=map`) switches the layout;
  phones get the cards in both.
- **Cards.** At most 3 leads: the big figure is the latest actual
  (2024/25), the bars 2022/23–2024/25, an arrow for the aim. MINUSCA's
  context lead (grave violations against children) left the card. New
  leads for UNSOS, RSCE and UNGSC (curated, for review).
- **Aim.** An arrow (up, down) by the bars; the key once per view. A lead's
  curated direction wins; other rows take the report's first word
  ("Increase…", "Decrease…", "Reduction…"). No arrow where the report sets
  no aim. Never colour for good or bad. A test checks that no curated aim
  contradicts the wording.
- **Panel.** The report order: a source link once, the narrative for
  2024/25, then each component with its expected accomplishments and one
  row per indicator (figure, the report's words, bars, aim). The support
  component is one closed disclosure at the end. No planning figures and
  no page links per row; "Same as last year's plan" and the source flags
  stay as small notes. The planning figures stay in the downloads.
- **Removed:** FrameworkTable, IndicatorSeries, PriorPlan, SupportTable,
  the highlights in the featured file.

### 8.1 Review of round 3, and fixes

- The map is an image: a list of mission buttons under it (by kind) gives
  keyboards and screen readers a way in, and is the focus target after a
  panel from the map closes. Focus goes only to a visible element.
- UNGSC's framework is one "support" component: with no substantive
  component, support shows open under its own title.
- The panel gives all the paragraphs of the 2024/25 narrative behind
  "Read more" (it gave 3).
- UNSOH: the data names the document (`document`: ACABQ report, the
  missing reports A/80/630 and A/80/860); the panel and card say so.
- The aim reads as a trend when it sits after the bars: it is now an
  "aim ↑" tag beside the big figure.
- UNGSC 1.3.1 ("Prompt processing … (number of days)") gets the aim
  "lower". "%" is added for a bare number where the text has "percentage"
  in its first four words (also UNISFA 2.1.1).
- `kindOf` follows Open UN's order (budget category, UNSOS by code, map
  kind). The support-office lead now says "mainly" a force that is not a UN
  mission (UNSOS also supports UNTMIS).

## 9. Plan: peacekeeping in the Secretariat results (version "With peacekeeping")

Owner, 21 Dec 2026: integrate the peacekeeping results into the Results
page as a new version, under peace and security, with country and
beneficiary tags, the missions in the list of offices, and the
peacekeeping budget next to the programme budget in the budget filter;
leave out context; decide later. The separate page stays.

### 9.1 Decisions

- **Version.** `PrototypeBar` gets a query key per group. A new group
  "Peacekeeping:" with "Programme budget only" (default) and "With
  peacekeeping" (`?pk=with`). `?view=reach|areas` is unchanged. Only where
  `SHOW_VERSIONS && SHOW_PREVIEW` (extended); public and placeholder get no
  peacekeeping data (the server adds it only under `SHOW_PREVIEW`), and
  the prune check also looks for accomplishment texts.
- **Unit.** One card = one expected accomplishment (EA) of a substantive
  component: a statement with measures, as a programme budget result. The
  indicators are its measures (panel). 70 EAs; an indicator per card would
  add about 290 cards. Service centres: all components count (UNGSC has
  only "support"). The standard mission support component is left out.
- **Context.** A reviewed per-indicator flag `context` (start: the leads
  with role "context"). A context indicator is never the card figure; an
  EA with only context indicators is left out.
- **Card figure.** The curated result lead of the EA, else the first
  indicator with a numeric 2024/25 actual, else the first printed 2024/25
  actual as a statement, else none. Period label "2024/25" (an optional
  `period` on the achievement and the highlight); `lowerIsBetter` from
  `aimOf`.
- **Area.** Missions and support offices: "Maintenance of international
  peace and security". Service centres: "Effective functioning of the
  organization" (as DOS). Peacekeeping cards sort after ranked cards.
- **Ids.** `sha256(["pko-result", cycle, symbol, ea.id, ea.text])`; throw
  on duplicates and on overlap with programme budget ids. A shared
  `?result=` link opens also with the switch off.
- **Places (ISO2).** MINUSCA CF, MONUSCO CD, UNMISS SS, UNISFA SD+SS (Abyei
  has no code; as the reviewed UNISFA override), UNIFIL LB, UNDOF SY,
  UNFICYP CY, MINURSO EH, UNMIK XK, UNSOS SO, UNSOH HT; RSCE and UNGSC no
  location (back office, rule 5 of docs/result-location-tags.md). A table
  with a reason per row; every code must exist in result-locations.json.
- **Beneficiaries.** A reviewed file `data/peacekeeping-result-tags-2026-27.json`,
  one entry per EA (1–2 groups from `beneficiaryColors`, reason, quote,
  startsWith guard, reviewedBy, date). Drafted by the agent with the r13
  rules, then checked by a second agent. The loader throws on a missing,
  unknown or stale entry or an unknown group.
- **Offices.** The missions join the office list (it is built from the
  results) in a group "Peacekeeping", in Open UN order. The unit panel of
  a mission is the mission report (`MissionReport`, taken out of the
  peacekeeping page), not the programme panel: no money, no mandates.
- **Budget tree.** New roots `budget:programme` (parent of every part) and
  `budget:peacekeeping` (missions, then their components as
  `programme:pk-<m>:<slug>`). Existing keys stay; with the switch off the
  `budget:*` roots and peacekeeping options are removed, so the parts are
  roots again. "In the budget" line: "Peacekeeping 2024/25 · MINUSCA
  (A/80/623)".
- **Result panel.** Its own panel: the key figure (2024/25, aim), all
  indicators of the EA as rows with years on click, who and where, the
  other EAs of the mission, the source link once, links to the mission
  panel and the peacekeeping page.
- **Search, downloads.** Search records for the results in preview only
  (target `?pk=with&result=`). Downloads stay separate sets.
- **Not in this step.** Money for missions; the home page counts stay
  programme budget only.

### 9.2 Open questions for the owner

1. Card unit: expected accomplishment (70 cards) or each indicator (about
   290)?
2. Service centres: under "Effective functioning", or left out?
3. UNDOF: SY only, or SY and IL?
4. Status: "Achieved in 2025" also counts 2024/25 results; a separate label?

### 9.3 Review of the plan, and the changes (21 Dec 2026)

- **Years.** The code stores a July–June year as `start + 0.5` with
  `period: "2024/25"` (src/lib/budget-time-series.ts). Peacekeeping
  figures use 2024.5 and the actual years only; no new `period` field.
  Planning figures and "unclear" (≥, ≤) actuals stay out of cards.
- **Status.** No `achievement` on peacekeeping results (else they count
  as "Achieved in 2025"). Own branch in the status: "2024/25 result".
- **Switch.** The page gets the peacekeeping results and their filter
  options as separate props (preview only) and merges them only with
  `?pk=with`; `resultById` always has them, so a shared `?result=` link
  opens. The "Peacekeeping:" choice sits in the bar's `children` with its
  own `useVariantSelection(…, "pk")`; "pk" joins `carry`. No change to
  `PrototypeBar`.
- **Budget tree.** The owner's two first levels with the existing node
  kind: `part:pb` "Programme budget" (parent of every part) and `part:pk`
  "Peacekeeping budget" (missions as entities, components as
  `programme:pk-<m>:<n>`). The View adds them only with the switch on;
  then each programme budget result gets `part:pb` in its keys.
- **v1 scope.** Missions and support offices (UNSOS; UNSOH when its
  framework is in). Service centres later (RSCE has 20 back-office EAs,
  some with the same title). The mission unit panel is a short summary
  with a link to the peacekeeping page. Peacekeeping units are not story
  tiles. Context: every indicator gets a reviewed class (result /
  context) before the beneficiary tags.

### 9.4 Built (v1, 21 Dec 2026)

- `?pk=with` ("Peacekeeping: With peacekeeping" in the prototype bar;
  preview of the extended profile only) adds 48 results: one per expected
  accomplishment of the substantive components of 9 missions and UNSOS's
  framework (51 EAs; left out: UNMISS 2.1, only context indicators, and
  UNDOF 1.4 and UNIFIL 1.3, plans only). UNSOH (A/80/630, now extracted)
  has plans only, so it is on the Peacekeeping page, not here. Area: Peace and Security. Status "2024/25 result" (not counted as
  achieved in 2025). Card figure: the curated lead, else the first result
  indicator with a numeric 2024/25 actual.
- Filters: the missions under "Peacekeeping" in the office list; the
  budget filter's first level is "Programme budget" / "Peacekeeping
  budget" (missions, then components); the mission countries join the
  place list.
- Panels: a result panel (key figure, all indicators with years on click,
  context indicators apart, who and where, the mission's other results,
  the report link); a mission panel (its results, links to the
  Peacekeeping page and the report). No money for missions.
- Reviewed files, drafted by agents: `data/peacekeeping-result-places.json`
  (one row per mission) and `data/peacekeeping-result-tags-2026-27.json`
  (groups and context indicators per EA). The build fails when a row is
  missing, out of date or names an unknown indicator, group or place.
- Not in v1: service centres, site-search records per result (the
  missions are in the search), mission tiles in the areas.

Open for the owner: the tags and context classes; UNDOF (SY, or also IL);
Kosovo and Western Sahara under "Member States"; the related-results
heading says "programme" for a mission.

### 9.5 Review of v1 and fixes (21 Dec 2026)

Fixed: a mission link with the switch off crashed (the budget panel now
gets the mission units too); a zero is no card figure unless lower is
better; "average number of days" gets "days" and lower-is-better; the
panel headings name the figure's own year (UNSOS reports calendar
years); the peacekeeping results are built only in the preview build, so
a tag problem cannot stop the public build; area headings count
"programmes and missions"; the years buttons name their indicator.
For the owner: the context classes are not consistent in places (MINUSCA
2.1.3 result vs 2.1.9 context; UNISFA 1.1; UNMISS 1.3.2 returnees as a
result). Known and older: a hydration warning in dev on any first load
with `?programme=`.

### 9.6 Merge with main (21 Dec 2026)

The panels follow the panel design of main: the path "Peacekeeping budget ›
MINUSCA › Expected accomplishment 1.1", the area above the title, Back with
its target, one source line at the bottom, one type scale, and the noun of
each body (mission, force, office). The version bar of the Results page is
gone on main; `PeacekeepingBar` has only the switch.

Profiles: the feature `peacekeeping` (`SHOW_PEACEKEEPING`) is on in
`extended` only: page, tab, search entries, download. The results on the
Results page also need `versions` and the switch (`?pk=with`).
`scripts/prune-site-variant.mjs` fails the build when another profile has a
peacekeeping text.
