# Secretariat results: prototype views

The Secretariat results page had a prototype switcher (`?view=<id>`) with the
main historical stages of the page and new concepts side by side, on the same
data. On 10 Dec 2026 the owner kept only **Priority areas** (`n6-stories`);
all other views and the switcher were removed (the last commit with them is
`9e5df13`). An old `?view=` link shows the Priority areas. This file records
why the concepts looked the way they did.

## The problem

- 951 results, 99 entities, 234 programme units (167 subprogrammes and 67
  entities without subprogrammes), 37 budget sections, 9 priority areas,
  13 beneficiary groups.
- The individual results are the most interesting content, but there are too
  many to read at once. Every grouping that makes them manageable adds levels,
  and every level adds clicks between the overview and a result.
- Money, mandates, objective and strategy exist only at the programme-unit
  level and above. A result is easiest to understand in the context of its
  programme unit.
- 267 results are achieved results (2025). 684 are planned results (2027).

Two audiences:

- **Curious readers**, possibly involved in funding decisions, who do not know
  the UN budget. They ask: what does the Secretariat do (priority areas), for
  whom (beneficiaries), and what does it achieve (results). Programme names
  ("Electoral assistance") tell them more than entity acronyms ("DPPA").
- **Delegates**, who know entity acronyms or the budget structure and want to
  follow those lines, and to find money and mandates.

## The main observation

The programme unit is the natural unit of meaning. It has a descriptive name, a
goal, money, mandates and a median of 4 results. A two-level structure
(group → programme unit, with results as its evidence) covers the whole
Secretariat in 234 readable rows. Deeper levels (part, section, entity) are
labels on a unit, not levels the reader must open.

## Views of 2 Dec to 10 Dec

Owner feedback on round 2: the sentence filter of the Results index, the
photo chapters and the old zoomable tiles are the ideas to develop; everything
was too text-heavy and plain. Programme index, Two-pane explorer and Priority
accordion were removed from the switcher; on 2 Dec, after round 3, Chapters
and Results index were removed too (all stay in git history). "Priority
areas" (`n6-stories`, first called Stories) is the default view; site links
point only to it. The finder and the zoom map stayed in the switcher until
10 Dec 2026; then they were removed (in git history).

| View                                         | Idea                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Results finder (`n5-finder`, removed 10 Dec) | The sentence filter as the hero, a slim visual band (topic strip, achieved/planned, map), then result cards by programme; a Programmes table compares money and mandates.                                                                                                                                                                                                                                                                                                                                |
| Priority areas (`n6-stories`)                | A strip of compact area pills (photo thumbnail, name, result count), then one photo chapter per area: goal, groups served as chips (each sets the page's "for"), results, programme tiles. With any filter or search (`for`, `in`, `by`, `q`) the chapters give way to one compact list of the matches grouped by area (small headers, no photos). Side panels lead from a result to its subprogramme, programme and budget section (objective, strategy, money); "Browse by budget section" at the end. |
| Zoom map (`n7-zoom`, removed 10 Dec)         | A treemap of the Secretariat sized by results, all funds or regular budget; zoom from areas to offices and programmes to result cards. The zoom path is in the URL.                                                                                                                                                                                                                                                                                                                                      |

Shared parts in `src/components/variants/shared/`:

- `sentence/`: "Show … results about … for … in … by …", with an office
  popover that switches between offices and the budget tree. The state is in
  the URL (`show`, `about`, `for`, `in`, `by`, `q`); a completed change adds
  one history entry.
- `card/`: the result card and detail panel. The graphic comes from
  `src/lib/result-highlight.ts`: a real figure (progress to a higher target,
  a trend, or the value), or the measure statement; never invented.
- `src/components/look/` (site-wide, moved out of `variants/shared/`): area
  tokens and primitives, plus `tokens.css`/`tokens.ts` (colour roles: UN blue
  only for links, selection and focus; `--data-ink` for neutral data;
  `--data-navy` for UN System money; one `statusColors` palette; type scale;
  radii, shadows, motion ≤400ms with `--duration-ambient` as the one
  exception), `SidePanel`/`PanelHeader`, `PillToggle` and `SortMenu`. Peace
  and Security uses #5272d8 as data colour (not UN blue). Area Inside these views each area has a
  brighter data colour of (mostly) the same hue, chosen so that all nine are
  distinct; Development in Africa, Disarmament and Justice and International
  Law moved hue. The identity colours are kept in `areaIdentityColor()`.
  Area names are the annual report website titles.
- `money/`: one money rule for all views. Money is 2025 expenditure from
  all funding sources (or the regular budget where offered). An office counts
  its whole budget line; programmes with results get their own share and the
  rest is "reported for the office as a whole". CHF (ITC) is converted to
  USD at the rate the budget applies to 2025 expenditure (0.8322 CHF per
  USD, A/81/6 (Sect. 13), table 13.5, footnote a), as Open UN does.
  Peacekeeping operations are not included. Nothing is shown as $0.
  `scope.ts` holds the money scope labels used site-wide (`moneyScope.all`,
  `.results`, `.matching`, `.ceb`); "reported only for the whole office"
  always shows the whole office (`officeTotal`). Section 23 (regular
  programme of technical cooperation) is split over its 11 implementing
  offices: each office's component is a budget line of its own
  (`<office>|section:23`), the figure of its Section 23 results, labelled
  "technical cooperation (Section 23)". It is not part of the office total
  (`officeTotal` leaves it out, owner 18 Dec 2026); a selection of results
  counts it beside the office, and the Secretariat total counts it once.

## Site revamp (round 4, 2 Dec)

The whole site follows the look of the results views. The UN logo in the
header and the UN footer are unchanged; template files are untouched, the new
frame is in `src/components/site/`. Home (`src/components/home/`),
Organizations (`src/components/system-orgs/`), Country teams
(`src/components/country-teams/`) and all deliverables views were rebuilt in
place. `/beneficiaries/` and `/locations/` point to the Results page.

## Rounds 5–7 (3–4 Dec)

- Round 5 tried a flatter restyle; the owner rejected it, so round 6 went back
  to the round-4 look and kept only content and logic: one results list (2025
  achievements first; "New for 2027" only for the 33 results without a 2025
  value), the budget path in the side panels, search in the filter bar, the
  filter count fix, CHF in USD. No left-side accent borders anywhere. No
  "lead" result: all cards in a chapter are equal (sorting by impact is a
  later step).
- Round 7: Home has the three Secretariat figures and its two buttons in the
  hero, then a UN System band (organizations, countries with a plan, two
  buttons, the 17 Goals as square tiles; the count per Goal only on hover).
  The side-by-side "Two ways in" cards are gone. Result cards in a row share
  subgrid rows. Organizations: UNODC is part of "UN Secretariat"; CEB "Non-SDG"
  (X00) spending is "Other mandated work"; the Goal grouping is "the five Ps
  of the 2030 Agenda" (a common reading, not an official mapping). Country
  teams has two views: "Entry point" (default; links to UN INFO, UNSDG and the
  country-team site, the plan in short, evaluations) and "Full detail".

## Earlier versions

The past views were restorations of the main historical stages, found in the
git history and the Codex sessions of this project. They used the current data
and the current sidebars; their own components were copies of the old code.
All four were removed on 10 Dec 2026 (last commit with them: `9e5df13`).

| View                          | Date   | Source commit | What it was                                                                                                                              |
| ----------------------------- | ------ | ------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Directory (`v1-directory`)    | 16 Nov | `ac809b6`     | Priority-area expanders (annual-report headlines) listing entities with one-line descriptions; sub-groups for Peace and Security.        |
| Lens tabs (`v2-tabs`)         | 17 Nov | `cdb8b01`     | Sub-tabs for entities and priority areas, beneficiaries and locations (map); result search; budget-structure filter.                     |
| Zoomable tiles (`v3-zoom`)    | 20 Nov | `b623225`     | All results as tiles coloured by priority area; zoom into priority area, entity and subprogramme; grouping and compact/readable toggles. |
| All sections open (`current`) | 1 Dec  | `54a48a9`     | Overview lists and minimap above one long hierarchy of budget sections. The default view.                                                |

## Shared data for the views

- `src/lib/secretariat-context.ts`: priority-area goals from the 2025 annual
  report, objective and strategy of each programme unit, plain short names of
  priority areas.
- `src/lib/m49-regions.ts`: UN M49 region and subregion per location code
  (`data/m49-subregions.json`, copied from the Open UN repository), through the
  ISO2/ISO3 pairs of `public/data/world-map.geojson`. Taiwan and Kosovo take
  the region of China and Serbia, as UN statistics include them there.
- `src/components/variants/shared/units.ts`: programme units, headline order
  (achieved results with a measure first), and rule-based short office names.

## Priority-area photos

`public/images/priority-areas/` holds the chapter photo of each priority area
from the Annual Report 2026 website (https://www.un.org/en/annualreport),
scaled to at most 2,000 px wide. Caption, place, date and credit come from the
report PDF (`sg_annual_report_2026_en.pdf`); they and the source URL of each
image are in `data/priority-area-photos.json`.

The Chapters view and the priority-area side panel show the photos.

# Secretariat deliverables: prototype views

The deliverables page has its own switcher. All five views were rebuilt in
place on 2 Dec in the look of the results views (area colours, cards, the
640px SidePanel, a compact sentence bar). "Categories" keeps its 24 Nov
idea and switcher label.

- 3,857 outputs (3,019 counted, 838 described in words) of 94 offices and
  the two Section 23 budget units, in five categories with standardized
  types and units.
- Counted outputs have 2025 planned and delivered values and 2026 and 2027
  plans. The site calls one budget line an "output".
- Quantities are added only within one standardized type and unit.
- Totals rule (every view): the big figure adds up all outputs that report
  a 2025 result; "% of plan" uses only outputs that report both the plan
  and the result, and always says how many those are ("94% of plan · 602
  of 727 outputs"). The plan bar: hatched track = plan, black tick = 100%,
  faded fill when fewer than half the outputs can be compared
  (`src/components/deliverable-variants/shared/data.ts`, `shared/kit.tsx`).
- Colours: area colours only for marks that belong to one area (a card, an
  office); neutral `--data-ink` for totals of several areas; the site
  `statusColors` for delivery status; UN blue only for links, selection
  and focus.
- Filter: the white compact sentence bar of the results views, as chips:
  "Outputs of [any type] by [any office] about [any topic] [Search]", the
  count and Reset at the end, then the view's sort (`SortMenu`) or toggle
  (`shared/Sentence.tsx`, `shared/filter.ts`). Faceted counts; no count
  until the data is loaded and the URL is read.
- The filter is in the URL, with the finder's keys where they mean the
  same: `about` (topic slug), `by=entity:<id>`, `q`; plus `show=counted|words`
  and `type=a` or `type=a.<subcategory-slug>`. A choice adds a history
  entry (Back undoes it); typing replaces it. d2 keeps its office search in
  `q`.
- Totals: d1 and d4 say how the totals relate in one line: "3,857 outputs
  planned for 2025: 3,019 have a number; 2,405 report both plan and result".
- Names: budget lines without an office are "Other work", as in the
  results views.
- Office money (d3, office panels): spending of the whole office in 2025,
  all budget lines and funding sources. The Results views count only the
  programmes with results, so they can show less for the same office.

| View                           | Idea                                                                                                                                                                                                                          | Main audience   |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| Categories (`current`)         | Five category tabs, then each output type with its 2025 total and plan bar, and its outputs as cards (3 first, more on request).                                                                                              | Both            |
| In numbers (`d1-numbers`)      | Headline with the output count, three large 2025 figures, then per category one tile per output type (total, plan bar, offices); smaller types as rows; panel ranks offices.                                                  | Curious readers |
| Output matrix (`d2-matrix`)    | Entities against types of deliverables, under the five categories: counted types as a heat map (or share of plan), types in words by name. A click on a category zooms in on it (`?focus=`). Below 640px: one type at a time. | Delegates       |
| Office profiles (`d3-offices`) | Headline with the office count; per area (or sorted by money or outputs), the 3 largest offices as cards (main figure, plan bar, money) and the rest as rows; the panel has money, counted outputs and services.              | Both            |
| Delivery check (`d4-delivery`) | Share of outputs delivered as planned or more, a status bar and a histogram, then the largest shortfalls or excesses as cards.                                                                                                | Delegates       |
