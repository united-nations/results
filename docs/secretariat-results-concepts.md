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
