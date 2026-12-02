# Secretariat results: prototype views

The Secretariat results page has a prototype switcher (`?view=<id>`). It shows
the main historical stages of the page and new concepts side by side, on the
same data. This file records why the new concepts look the way they do.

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

## Current views (from 2 Dec)

Owner feedback on round 2: the sentence filter of the Results index, the
photo chapters and the old zoomable tiles are the ideas to develop; everything
was too text-heavy and plain. Programme index, Two-pane explorer and Priority
accordion were removed from the switcher; on 2 Dec, after round 3, Chapters
and Results index were removed too (all stay in git history). Stories is the
default view.

| View                         | Idea                                                                                                                                                                      |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Results finder (`n5-finder`) | The sentence filter as the hero, a slim visual band (topic strip, achieved/planned, map), then result cards by programme; a Programmes table compares money and mandates. |
| Stories (`n6-stories`)       | A photo mosaic of the nine areas, then one photo chapter per area: goal, groups served as chips, featured results, programme tiles; details only in side panels.          |
| Zoom map (`n7-zoom`)         | A treemap of the Secretariat sized by results, all funds or regular budget; zoom from areas to offices and programmes to result cards. The zoom path is in the URL.       |

Shared parts in `src/components/variants/shared/`:

- `sentence/`: "Show … results about … for … in … by …", with an office
  popover that switches between offices and the budget tree. The state is in
  the URL (`show`, `about`, `for`, `in`, `by`, `q`); a completed change adds
  one history entry.
- `card/`: the result card and detail panel. The graphic comes from
  `src/lib/result-highlight.ts`: a real figure (progress to a higher target,
  a trend, or the value), or the measure statement; never invented.
- `look/`: area tokens and primitives. Inside these views each area has a
  brighter data colour of (mostly) the same hue, chosen so that all nine are
  distinct; Development in Africa, Disarmament and Justice and International
  Law moved hue. The identity colours are kept in `areaIdentityColor()`.
  Area names are the annual report website titles.
- `money/`: one money rule for all three views. Money is 2025 expenditure from
  all funding sources (or the regular budget where offered). An office counts
  its whole budget line; programmes with results get their own share and the
  rest is "reported for the office as a whole". CHF (ITC) is never converted.
  Peacekeeping operations are not included. Nothing is shown as $0.

## Earlier versions

The past views are restorations of the main historical stages, found in the
git history and the Codex sessions of this project. They use the current data
and the current sidebars; their own components are copies of the old code.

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

- 3,899 outputs (3,059 counted, 840 described in words) of 64 offices and
  budget units, in five categories with standardized types and units.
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
- Filter: a compact sentence bar of chips, "Show [all outputs] of [any
  type] by [any office] about [any topic]" (`shared/Sentence.tsx`,
  `shared/filter.ts`), with faceted counts and no count until the data is
  loaded.
- Office money (d3, office panels): spending of the whole office in 2025,
  all budget lines and funding sources. The Results views count only the
  programmes with results, so they can show less for the same office.

| View                           | Idea                                                                                                                                             | Main audience   |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ | --------------- |
| Categories (`current`)         | Five category tabs, then each output type with its 2025 total and plan bar, and its outputs as cards (3 first, more on request).                 | Both            |
| In numbers (`d1-numbers`)      | Three large 2025 figures, then per category one tile per output type (total, plan bar, offices); smaller types as rows; panel ranks offices.     | Curious readers |
| Output matrix (`d2-matrix`)    | Offices against output types as a heat map in area colours, or share of plan in status colours. Below 640px: one type at a time, offices ranked. | Delegates       |
| Office profiles (`d3-offices`) | Per area, the 3 largest offices as cards (main figure, plan bar, money) and the rest as rows; the panel has money, counted outputs and services. | Both            |
| Delivery check (`d4-delivery`) | Share of outputs delivered as planned or more, a status bar and a histogram, then the largest shortfalls or excesses as cards.                   | Delegates       |
