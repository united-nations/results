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

| View                              | Idea                                                                                                                                       | Main audience   | Big picture                                                   | Small picture                                          |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | --------------- | ------------------------------------------------------------- | ------------------------------------------------------ |
| Programme index (`n1-programmes`) | Each programme unit is one row with one headline result. A row opens in place to show all its results, its goal, money and mandates.       | Both            | All 234 units in one list, grouped by topic, budget or entity | A real result on every row; all results one click away |
| Two-pane explorer (`n2-explorer`) | A tree with four readings (topic, beneficiary, budget, entity) beside a reading pane with the results of the selection.                    | Delegates       | The tree stays visible                                        | The reading pane                                       |
| Chapters (`n3-chapters`)          | One chapter per priority area, like an annual report: goal, beneficiaries, featured achieved results, the programmes behind them.          | Curious readers | Nine chapter cards at the top                                 | Featured results in each chapter                       |
| Results index (`n4-index`)        | A question to complete ("results about … for … in …") above a dense one-line list of all results, with an outline that follows the scroll. | Both            | Outline with counts                                           | About 25 results per screen                            |

## Earlier versions

The past views are restorations of the main historical stages, found in the
git history and the Codex sessions of this project. They use the current data
and the current sidebars; their own components are copies of the old code.

| View                                | Date   | Source commit | What it was                                                                                                                              |
| ----------------------------------- | ------ | ------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Directory (`v1-directory`)          | 16 Nov | `ac809b6`     | Priority-area expanders (annual-report headlines) listing entities with one-line descriptions; sub-groups for Peace and Security.        |
| Lens tabs (`v2-tabs`)               | 17 Nov | `cdb8b01`     | Sub-tabs for entities and priority areas, beneficiaries and locations (map); result search; budget-structure filter.                     |
| Zoomable tiles (`v3-zoom`)          | 20 Nov | `b623225`     | All results as tiles coloured by priority area; zoom into priority area, entity and subprogramme; grouping and compact/readable toggles. |
| Priority accordion (`v4-accordion`) | 24 Nov | `93e4d4b`     | One priority area open at a time; sections and subprogrammes as sticky headings with money, mandates and details.                        |
| All sections open (`current`)       | 1 Dec  | `54a48a9`     | Overview lists and minimap above one long hierarchy of budget sections. The default view.                                                |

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

`public/images/priority-areas/` holds the chapter-opener photo of each priority
area from the Secretary-General's annual report 2025. They are the embedded
images of the PDF (no text overlay), scaled down for the web. Caption, place,
date, credit and PDF page are in `data/priority-area-photos-2025.json`; the PDF
is the copy whose SHA-256 is recorded in
`data/priority-area-introductions-2025.json`. Replace them with originals from
UN Photo later. The 2026 report could not be downloaded automatically
(un.org answers 403; the A/81/1 document has no photos).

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
