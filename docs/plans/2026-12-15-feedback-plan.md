# Plan: user-testing feedback, 15 Dec 2026

Status: draft 2, after one review by an agent. No code is changed yet.

Items marked **DECIDE** need an owner decision. All other items have a
recommended default; the owner can change them.

How I work: one worktree branch `feedback/r15` from `main`, small commits,
a review agent on the diff after each phase. Other sessions commit to `main`
today, so the worktree keeps the work apart. At the end I give you the branch
and the worktree path. Merge and push stay with you (or tell me to push).
Before code: read the relevant `node_modules/next/dist/docs` guide, and check
the `@un-eosg/ui` catalogue before a new composition (AGENTS.md).

---

## 0. Problems found during research (read first)

1. **"925 achieved in 2025" includes planned results.** Rule D1
   (`src/lib/result-counts.ts`): a result is "achieved" when the budget prints
   a 2025 actual for it. Of the 925: 255 are in "Programme performance in
   2025", 448 are planned 2027 results that also print 2025 performance, and
   222 are other planned results that print a 2025 figure. You chose 925; I
   use it with the label "results achieved in 2025" (D1 stays). Tell me if
   this changes your choice.
2. **The organization scope is different on the three sites.** See §4.6.
3. **"Who are the UN organizations?" is protected by a test** that you approved
   this morning (`tests/site-variant-public.test.mjs`: the public title and
   lead must not say "achieve" or "results"). §4.1 changes that test.
4. **"Extended only" needs a new switch.** The profiles have `portal`,
   `versions`, `sources`, `orgResults`. I add one feature `preview` (true only
   in extended) for the 5 Ps and the evaluations, instead of misusing
   `versions`. In public, `?pillars=1` is ignored.
5. **Name of the transparency portal. DECIDE.** You wrote "transparency
   portal"; the sister-site decision of 4 Dec says the one name is "Open UN";
   the code says "UN Transparency Portal". Which label in Further resources?

---

## 1. Site-wide

1.1 **"UN Secretariat", not "Secretariat"**, in about 28 user-visible strings
(titles, home, search group labels, organizations panel, money notes, aria
labels, `/locations`, `/beneficiaries`). Code names stay.

1.2 **Sources in the intro, as on Open UN.** `PageTitle` gets optional
`sources` and `note`. `PageIntro.tsx` renders lead + sources as one paragraph
(links semibold, as Open UN), then the note. Max 2 lines: about 170
characters at 18 px and 48 rem. I count each lead.

1.3 **Empty local search → global search.** A button "Search the whole site
for "q"" in the empty states of results, deliverables, organizations and the
country search. It calls the existing `openOmniSearch(query)`.

1.4 **"Sustainable Development Goals", not "Goal", where there is space**
(intro, About, captions, the selected-goal box). Short chips and tiles keep
"Goal".

1.5 **Further resources: max 3 per row everywhere.** CSS cap of 3 columns
(today 5 at 80 rem), and an optional `rows` prop for the home page. The dead
`columns` prop goes.

## 2. Home page

2.1 Title: **"See what the UN achieves."**

2.2 **One results number:** "925 · results achieved in 2025".

2.3 Band titles: **"Results across the UN system"** and
**"UN Secretariat results in 2025"**.

2.4 **"Start with a question": DECIDE.** You wrote "maybe drop". Recommended:
drop it (the page is long, and the filters do the same). Option: keep it,
smaller, below the featured results.

2.5 Further resources, row 1: UN INFO, UNSDG Chair Report SDG results;
row 2: Mandates, Open UN / Transparency Portal (§0.5), System Chart.

2.6 **Hero version "numbers in a row"** (new `?view=`, extended; the default
also sets what public shows). The mosaic must not get wider. Two layouts to
try:

- **A.** Left 5 of 12 columns: the three numbers in one row above the two
  calls to action. Right 7 of 12: the mosaic (today 8 of 12, so slightly
  smaller).
- **B.** One row with the three numbers and the calls to action at the right
  (as the UN system band), and under it the mosaic at its current width
  (8 of 12), with the photo caption in the free 4 columns.
  I make both, compare them in screenshots, and recommend one as the default.

## 3. UN Secretariat pages

3.1 **Results intro** (164 characters without the title):

> **What does the UN Secretariat achieve, and for whom?**
> Results are changes that offices of the UN Secretariat help bring about.
> Each office reports a few in the [proposed programme budget for 2027],
> also [by budget section].

Link 1: <https://www.un.org/en/ga/fifth/81/ppb2027.shtml> (the Fifth
Committee page; Open UN uses it). Link 2 opens the budget browser (§3.4).
The source line at the bottom of the page goes, because the lead says it.

3.2 **Deliverables intro** (≈165 characters):

> **What does the UN Secretariat produce?**
> Deliverables are what each office produces: meetings, reports, training
> and advice. The [proposed programme budget for 2027] lists them, as planned
> and delivered.

A result is a change; a deliverable is an output. The two leads show this
without a comparison.

3.3 **"Selected results".** Each office reports about 4 results (175 of 236
units have exactly 4). Where the page shows the results of one office,
subprogramme or section (side panels, budget browser, entity pages), the
heading says "Selected results" with one short note.

3.4 **Budget sections easier to reach.** Add a URL key for the budget
browser (`?budget=1`; today it has none; I update
`tests/stories-panel-url.test.mjs`). Then the lead link (§3.1) and a small
"By budget section" button next to the result count both open it. The bottom
section stays. **DECIDE** if you want a third tab "Budget sections" instead.

3.5 **Units on result cards.** The structured data has few real units: 2
"(Hectares)", 17 "(Percentage)", 1 USD; "(Millions)" is a scale; some
"units" are text ("Number of operational tasks"). Plan:

- Read the measure word from `figure.unit` / `subtitle` (hectares, per cent,
  USD) and print it after the number: "1.6 million hectares", "45%".
- "cumulative" / "annual" become a small qualifier, not part of the label in
  brackets.
- Clean the label: remove "– (Hectares)" and "(cumulative)" also in the
  middle; "number of X …" → "X …".
  I check 30 sample cards and list the cards where no unit can be found.

3.6 **One "Member States" group everywhere.** The four "Member States in
<region>" tags (244 results) become "Member States" at load time
(`tagged-budget-results.ts`). Change also the filter (`memberStatesGroup`,
the indent), `beneficiary.ts`, `beneficiary-colors.ts`, `/beneficiaries`,
search, home counts, downloads. Old `?for=` values map to "Member States".
Before I do it, I check that each region-tagged result has that region in
its places; if not, I add the region to its places, so the place filter still
finds it.

3.7 **Beneficiary second lines. DECIDE.** Today only some groups have one, and
it is only the full tag name. (a) Remove all (recommended); (b) I write one
short description for each of the ~11 groups, you approve.

3.8 **Same filter on results and deliverables.** The deliverables page
(`d1-numbers`) takes the results parts: the visible search input, the
multi-select office chooser with the budget-structure toggle, the sticky bar,
the count and reset. It keeps its own sentence words.

3.9 **Country filter and global results.** Today `?in=AR` shows "For
Argentina" (results with up to 5 countries) and then all other matching
results by priority area. Global results (318) never match a country; 146
results have no place.

Recommended (version V1, built first, then a review agent and screenshots):

- **A reach badge on every card**, with or without a country selected:
  "Argentina", "Argentina + 4 others", "33 countries", "Global". So global
  results are clearly global, and the priority-area structure stays.
- **With a country selected, two sections:** "Argentina only" and "Argentina
  and other countries" (fewest countries first). Then one line:
  "318 global results are not tied to one country. Show them."
- Results with no place show only without a place filter (as now), with the
  badge "No specific place".
  A second version for comparison: today's layout with the badges only (V3).
  I do not build a "reach first" page; it changes the whole page for a problem
  that exists only with a country selected.

## 4. UN System › Organizations

4.1 Title **"What do UN organizations achieve?"** in all profiles. Public lead
(≈120 characters):

> The funds, programmes and specialized agencies of the UN system, with
> their plans, results frameworks and annual reports.

Sources after the lead (short, as Open UN): "Spending by Sustainable
Development Goal: [CEB]." Note under it: _"This page is a work in progress.
More detailed information on results will follow soon."_
The public test changes so it checks for the note instead.

4.2 **Group by the 5 Ps** → extended only (`preview`, §0.4).

4.3 **Drop** "What are the SDGs?" and the CEB / Open UN sentence below the
tiles.

4.4 **Gap below the selected-goal box** (margin between `.listTop` and the
grid).

4.5 **Organizations sooner.** Smaller goal tiles (icon only, name on hover
and focus, two rows), the search and the Goal / Type toggle in one "Filter"
box, then a heading "46 organizations" (count after filters) above the list.

4.6 **Scope of organizations. DECIDE.**

| Site         | Source                                            | Scope                                                                                                                                                                                                                    |
| ------------ | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Results      | CEB spending rows (Open UN)                       | 46                                                                                                                                                                                                                       |
| Mandates     | Airtable export `un-system-airtable.json` (1 Dec) | 50                                                                                                                                                                                                                       |
| System Chart | `un-entities.json`                                | 169, of which Mandates' scope is the categories Specialized Agencies, Related Organizations, Funds and Programmes, Other Entities, Research and Training, Regional Commissions, UNAIDS, and the Secretariat as one entry |

39 are on both Results and Mandates.

| Only on Results (7)                                                | Only on Mandates (11)                                                       |
| ------------------------------------------------------------------ | --------------------------------------------------------------------------- |
| UNFCCC, UNCCD, IARC, PAHO, UNITAID, IRMCT, Peacekeeping (own card) | ECA, ECE, ECLAC, ESCAP, ESCWA, UNCTAD, ITC, UNIDIR, UNRISD, IMF, World Bank |

On Mandates, the strategic plans and results frameworks are mostly newer
(2026–2029: WFP, UNICEF, UNHCR, UNFPA, WHO). Results has more results
frameworks (13 only on Results, 5 only on Mandates) and direct 2025
annual-report PDFs.

Note: the regional commissions, UNCTAD, ITC and UNIDIR are inside the "UN
Secretariat" row of CEB. Their spending is in the UN Secretariat figure; a
card must say that, not "no spending reported".

Options:

- **(a) Mandates scope (recommended).** Read-only copy of Mandates'
  `un-system-airtable.json` with a sync script (documented in README). List =
  Mandates' 50. Links: Mandates first, Results as fallback; the hand-checked
  2025 annual reports stay. New cards without own CEB rows say "Spending is
  part of the UN Secretariat figure" (or "not reported to CEB" for IMF and
  World Bank). Peacekeeping: **DECIDE** — keep its own card (money by goal
  stays correct) or fold it into the UN Secretariat as Mandates does.
  UNFCCC, UNCCD, IARC, PAHO, UNITAID, IRMCT leave the list.
- **(b) Keep the CEB scope, take the links from Mandates.** Small; the
  scope stays different.
- **(c) Union (57).** Most complete; differs from both sister sites.

To share the comparison: one table per organization (on which site, link
types, newer link) as a private artifact page that you can share with the
Mandates and System Chart teams, plus a CSV in `docs/` made by the sync
script.

4.7 **Peacekeeping must not be empty.** Link its card to
<https://peacekeeping.un.org/en/reports> (in our System Chart data) and to
<https://peacekeeping.un.org>. Needed in all options except "fold into the
UN Secretariat".

4.8 Further resources: **Transparency portal / Open UN, System Chart.**

## 5. UN System › Country teams

5.1 **No money on this page:** no expenditure figure, no money colours,
legend bins, tooltip money, money source line, no "expenditure" in texts.

5.2 **Map: country team or not.** The data is the UN INFO plan list: 157
countries with a plan (4 plans cover several countries; 2 plans ended before
2025: Paraguay 2024, Jordan 2022). The UNSDG says about 162 countries and
territories. So "no country team" is not exactly true for a few places.
**DECIDE:** legend (a) "UN country team" / "No Cooperation Framework on UN
INFO" (exact); (b) "UN country team" / "No UN country team" (simple, as you
asked; I check the 5 differences and fix the data or the colour).

5.3 **"Cooperation Framework"** (UN INFO name, 116 of 121 latest plans) in
lead, legend, tooltip, panel and the empty search text; "plan" only as a
short word after that.

5.4 **Map looks clickable:** the tooltip says "Click to see its Cooperation
Framework"; pointer and hover outline stay; the empty panel prompt shows also
in panel mode. No separate hint line (the lead says it).

5.5 **One intro text** (≈150 characters):

> **What does the UN do in each country?**
> In each country, the UN country team and the government agree a
> Cooperation Framework. Select a country to see it and its results, from
> [UN INFO].

The light second paragraph and the source line below the map go.

5.6 **Side panel:** three link boxes at the same full width (the text above
too); drop "UN INFO shows the full plan…"; evaluations → extended only;
add the gap between the first sentence and the first card; check all panel
spacing.

5.7 Further resources: **UN INFO, UNSDG, UNSDG Chair Report SDG results,
Transparency portal / Open UN, System Chart** (2 rows: 3 + 2).

---

## Order of work

1. Site-wide intro and wording (1.x), home (2.1–2.5).
2. Organizations (4.1–4.5, 4.7, 4.8) and country teams (5.x).
3. UN Secretariat intros, budget key, units, Member States, filters (3.1–3.8).
4. Organization scope (4.6), after your decision.
5. Prototypes: country filter (3.9) and home hero (2.6), then review and my
   recommendation.

After each step: lint, typecheck, unit tests, a review agent on the diff.
Tests I know will change: `site-variant-public`, `site-variants`,
`result-counts`, `sources` ("Results in 2025"), `search` ("Secretariat
results"), `editorial-order`, `ui-cleanup` (HomeShortcuts),
`stories-panel-url`, `system-groups.spec` (CEB link, 5 Ps), `uninfo.spec`
(resource order), `home-navigation.spec` (already out of date).

## Decisions needed

1. §0.5 "Open UN" or "Transparency portal" as the label?
2. §2.4 Drop "Start with a question"?
3. §3.4 Budget sections: lead link + button (recommended) or a third tab?
4. §3.7 Beneficiary second lines: remove, or write descriptions?
5. §4.6 Organization scope: (a), (b) or (c)? And Peacekeeping: own card or
   part of the UN Secretariat?
6. §5.2 Map legend: exact (a) or simple (b)?
7. May I use one headless browser for screenshots of the prototypes (§2.6,
   §3.9) and the layout checks? Your rule is no browser testing unless you
   ask.
