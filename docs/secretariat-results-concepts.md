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

## New concepts

| View                       | Idea                                                                                                                                       | Main audience   | Big picture                   | Small picture                    |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | --------------- | ----------------------------- | -------------------------------- |
| Chapters (`n3-chapters`)   | One chapter per priority area, like an annual report: goal, beneficiaries, featured achieved results, the programmes behind them.          | Curious readers | Nine chapter cards at the top | Featured results in each chapter |
| Results index (`n4-index`) | A question to complete ("results about … for … in …") above a dense one-line list of all results, with an outline that follows the scroll. | Both            | Outline with counts           | About 25 results per screen      |

## Concepts of 2 Dec (round 3)

Owner feedback on round 2: the sentence filter of the Results index, the
photo chapters and the old zoomable tiles are the ideas to develop; everything
was too text-heavy and plain. Programme index, Two-pane explorer and Priority
accordion were removed from the switcher (they stay in git history).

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

The deliverables page has its own switcher. The current view (24 Nov,
categories and subcategories) is the only earlier version.

- 3,899 deliverables (3,059 numerical, 840 narrative) of 64 offices, in five
  categories with standardized subcategories and units.
- Numerical lines have 2025 planned and actual values and 2026 and 2027 plans.
- Quantities are added only within one standardized subcategory and unit.
  A 2025 delivery rate uses only lines that report both the plan and the
  actual (`src/components/deliverable-variants/shared/data.ts`).

| View                           | Idea                                                                                  | Main audience   |
| ------------------------------ | ------------------------------------------------------------------------------------- | --------------- |
| In numbers (`d1-numbers`)      | One figure per output type in plain words, each with the offices that deliver it.     | Curious readers |
| Output matrix (`d2-matrix`)    | Offices against output types: volume, or share of the 2025 plan delivered.            | Delegates       |
| Office profiles (`d3-offices`) | One sentence per office on what it delivered in 2025, with all lines in a side panel. | Both            |
| Delivery check (`d4-delivery`) | Planned against delivered for each numerical line, largest differences first.         | Delegates       |
