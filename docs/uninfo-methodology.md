# UN INFO processing

## What the public site shows

`/system/country-teams/` (public profile) has one view: the map, the region
chips, a country search and a side panel per country. No money is shown
(owner, 15 Dec 2026).

- **Map.** One colour for each country or territory with a published
  Cooperation Framework or UNDAF results hierarchy on UN INFO; stripes for a
  plan for several countries (the Caribbean, 22; the Pacific, 14). The
  tooltip (hover) gives the plan kind and years, and says when the latest
  plan has ended. Brunei Darussalam and Singapore are drawn without a plan;
  their tooltip says that the UN country team in Malaysia covers them.
- **Figures.** The countries and territories with a plan (155 in the
  17 Dec 2026 snapshot) and the distinct latest plans (121). The home page
  shows the same two numbers.
- **Side panel.** Opening a country selects its latest plan
  (`latest_plan_id`: latest start date, then end date, then plan ID), not the
  plan of a reporting year. The meta line gives the plan kind, its years,
  "shared with N other countries and territories" for a multi-country plan,
  and "Ended 2025; UN INFO publishes no later plan" when the latest plan has
  ended (the reader's date). A period toggle offers the country's other
  plans; the labels give years only (Ethiopia's July–June plans read
  "2025–2030"), and two plans with the same years also say "own plan" or
  "shared plan". The panel lists where the team reports (UN INFO, UNSDG, the
  team website: `src/components/country-teams/reporting-links.json`), a
  preview of the framework (priorities, outcomes, output counts) and a link
  to the plan on UN INFO.
- **Titles.** Fully or nearly fully uppercase source titles show in sentence
  case; UN, SDG, UNSDCF, UNDAF, DRR, HIV, AIDS and the place names in
  `properNames` (`src/components/country-teams/data.ts`) keep their case. A
  test checks that no country name of the manifest is lowercased.
- **Names.** UN INFO uses ISO-style names; the page, the search and the
  download use UN M49 names (`unName()`), e.g. "Türkiye", "Kosovo (under
  UNSC resolution 1244)", "State of Palestine" (UN INFO: "occupied
  Palestinian territory"). The header search keeps the UN INFO names as
  aliases.
- **Download** (`un-country-teams-2025.*`): one row per country with its
  latest plan, its years, its status on the retrieval date ("Current",
  "Ended 2025"), the UN INFO workspace, the number of countries the plan is
  for, and the reporting links.

The indicator cards ("Full detail") and the evaluation links are on the
`extended` profile only; `scripts/prune-site-variant.mjs` removes their files
(`results/<id>.json`, `evaluations.json`) and the old year folders from the
public export.

## Plan scope: workspace countries and plan countries

A UN INFO workspace is the space of a country team. One Resident Coordinator
can cover several countries, and the workspace then lists them all, even when
its plan is for one of them: workspace 105 lists Mauritius and Seychelles
(Seychelles has its own plan 2245 in workspace 54), workspace 26 lists
Malaysia, Brunei Darussalam and Singapore. The plans of these workspaces name
only Mauritius and Malaysia.

`data/uninfo/plan-scope.json` records, after review, the countries of every
plan of a multi-country workspace: `"workspace"` (all its countries: the
Caribbean plans 1031 and 1193, the Pacific plan 1517) or a list of ISO3 codes
(2244: MUS; 1038 and 2674: MYS), with the evidence. The exporter fails when a
plan of a multi-country workspace has no entry, so a new plan in such a
workspace needs a review. The manifest keeps both lists per plan
(`workspace_countries`, `plan_countries`); a country gets only the plans it is
in. Workspace countries outside the plan with no plan of their own go to
`covered` (BRN, SGP, `covered_by: ["MYS"]`); they are not counted as
countries with a plan.

## Plan periods

Framework periods vary by country. Ethiopia's published plans span July 2020–June
2025 and July 2025–June 2030. Kenya has a July 2022–June 2027 plan, while Nepal's
2023–2027 plan uses calendar years. Available plans are ordered by their
actual start date, end date and source plan ID. Some plan names give other
years than the plan's dates (Togo 1953 and Lebanon 1496: "2023-2026", dates
2023–2027); the site shows the dates.

## Freshness

The snapshot was retrieved on 17 December 2026 (`provenance.json`, the
manifest's `retrieved_at`, the download's source line). Compared with the
17 November 2026 snapshot: Uruguay's 2026–2030 plan (2687, published
8 December 2026) was added, and Iran's plan 1530 now ends in 2029 (was 2027).
Re-run the fetch and the export before a release; the fetch makes about 870
read-only requests (11 minutes with 4 workers).

UN INFO does not hold every current framework: Paraguay (2025–2029) and
Argentina (2026–2030) announce newer frameworks on their team websites than
the latest plan on UN INFO. The site says "ended" rather than guessing.

## Finances (kept in the data, not shown)

The site showed money until 15 December 2026; the data and scripts remain.
Financial requests use explicit `planIds` and include all reported financial
years for the selected plan. The API's `workspaceIds` parameter otherwise
selects its newest plan, which can hide an older plan's financial observations.
Parent and child hierarchy finances overlap. The plan payloads
(`public/data/uninfo/plans/<id>.json`, read by the side panel for the
framework) still carry `resources`, `agencies` and `projects`; the page's
embedded manifest drops the plans' `expenditure`.

The former map circles used calendar-year **2025** expenditure.
`python/09-fetch_uninfo_annual.py` explicitly binds finance requests to published
plan IDs active in the selected year and passes `financeYears`. The annual
country-team workspace totals sum reported `Total Expenditure` across all SDG
groups, including the unclassified group.
`python/11-export_uninfo_annual.py` prepares
`public/data/uninfo/annual-expenditure-2025.json`, with the exact source query,
year, retrieval time and reconciliation values. The 2025 global UN INFO amount
is $15,521,335,435.275 before display rounding; it matches the sum of unique
workspace totals. The download uses this file only for the workspaces that
have no published plan (PRK, ARE, KWT, MMR, NIC). The manifest also retains
full-period expenditure summaries: these sum a non-overlapping framework
finance frontier, using a parent's reported expenditure when present and
descending only when it is absent.

## Scope comparison

Not shown on the site since 10 Dec 2026: the owner found the comparison of all
UN system expenditure with UN INFO framework expenditure not substantiated, and
the page also dropped its ranking of the largest country teams. The annual
payload still carries the values below; this section documents them.

The compact context note above the map showed three zero-based bars with explicit
years on every label:

- CEB UN system expenditure (2025): **$64.4 billion**.
- UN country teams (2024): **$43.5 billion**.
- Country-framework expenditure reported in UN INFO (2025): **$15.5 billion**.

The second amount is the rounded, published figure from the
[UN80 country-team reconfiguration briefing](https://www.un.org/un80-initiative/sites/default/files/2026-01/UN80%20Look%20Public%20WP5%20UNCT%20Reconfiguration_for%20distribution_FINAL.pdf).
It is stored in `data/un-country-team-spending.json`, including its source year,
published precision and attribution to CEB 2024 expenditure data. The briefing
does not provide the full filters or calculation. This amount is intentionally
not converted or extrapolated to 2025. It is not an independently reproduced
country-team ledger total, and the difference against 2025 UN INFO is not a
same-year funding or reporting gap.
The retained current CEB export does not reproduce the slide's country-level
or system total; the relevant vintage or population filters remain unresolved.
This does not disprove the briefing's country-team label. Country-team spending
is combined agency expenditure, not the operating budget of Resident
Coordinator offices.

The annual payload also retains contextual CEB activity figures, which are not
the middle bar: development ($22.526462039 billion) plus humanitarian assistance
($25.100379972 billion). Their snapshot is `data/system-function-expenditure-2025.json`, copied from
Open UN's `public/data/function-geography-2025.json`. That export uses E06 rows
from CEB's country/function dataset; source metadata and hashes remain in the
snapshot. Its system total differs from the entity-spending control by about
$1.14 because of source precision, which is recorded in the annual payload.
All displayed ratios use the entity-spending control as their denominator.

The UN development system funding report defines operational activities for
development to include development and humanitarian assistance. The latest
formal report found during this investigation reports **2024** ($48.5 billion,
74% of UN system expenditure); it is definition/context evidence, not the source
of the displayed country-team amount. See the
[DESA funding report, paragraphs 32–34](https://digitallibrary.un.org/record/4114681)
and [CEB function methodology](https://unsceb.org/statistics/expenses-by-function/).

UN INFO's 2025 reported amount is equivalent to **24.1%** of overall CEB system
expenditure in the same year. This ratio is not an audited coverage rate. No
ratio is shown against the differently dated country-team benchmark. The bars
compare scale across explicitly labelled years; they are not an
accounting partition. UN INFO covers Cooperation Framework workplans rather
than every development-system financial transaction. Country coverage alone
does not establish monetary coverage.

The [2025 SWEO evaluation](https://www.unaids.org/sites/default/files/2025-09/2025_New-Generation-UN-Country-Teams_en_0.pdf)
documents incomplete or outdated workplan data (printed p.75, paragraph 169),
inconsistent entity participation across all 13 sampled workplans (p.77,
paragraph 180), incompatible reporting systems and duplicate entry (p.79),
and difficulty disaggregating regional commissions' budgets by country. These
are documented limitations, not a quantified explanation for every dollar of
the gap. CEB also includes humanitarian, regional and global activities. The
difference cannot be assigned wholly to headquarters costs or unreported work.
Definitions, percentages and sources stay inside the chart's collapsed expander.

## Entity finance breakdowns (not shown)

All system-page amounts use `formatBudget` from `@un-eosg/ui/format-budget`, the
same formatter used by Open UN. It rounds compact USD amounts consistently and
keeps tiny non-zero amounts distinct from zero.

`python/10-export_uninfo_json.py` adds nullable resource metrics and entity
allocations to plan payloads. Country/shared-framework totals use a non-overlapping
frontier of framework observations. Overall entity records use the agency totals
already returned by the source agency/project grouping. Node entity records roll
each reported agency/project finance row up its stable parent-ID chain into the
corresponding output, outcome and strategic priority. These allocations are
alternative views of the same spending and must not be summed across levels.

Every reported dated project finance row is retained: the API's agency totals
include these rows even where dates share one project ID. An investigation of
the retained snapshot found that the resulting allocations match the aggregate
framework finances except for 38 nodes in Mali plan 1024, where source groupings
differ. Direct agency/framework records for that plan are retained in
`data/uninfo/plans/raw/agency_framework_finances.json` and take precedence over
the project roll-up. To refresh a selected plan's direct groupings:

```sh
python3 python/12-fetch_uninfo_agency_finances.py --plan-ids 1024
python3 python/10-export_uninfo_json.py
```

The fetcher requires curl and uses public, read-only API requests. Its stored
scope and retrieval time identify the explicitly requested plan IDs. Omitting
`--plan-ids` requests all published plans and can take substantially longer.
Absent financial observations stay unreported rather than fabricated zeroes;
amounts are never prorated to force reconciliation.

## Fetch and process

Run these commands from the repository root with Python 3.13 and uv.

```sh
uv run --no-project --python 3.13 --with-requirements python/uninfo-requirements.txt python python/08-fetch_uninfo.py
uv run --no-project --python 3.13 --with-requirements python/uninfo-requirements.txt python python/10-export_uninfo_json.py
uv run --no-project --python 3.13 --with-requirements python/uninfo-requirements.txt python python/09-fetch_uninfo_annual.py --years 2025
uv run --no-project --python 3.13 python python/11-export_uninfo_annual.py --year 2025
uv run --no-project --python 3.13 --with-requirements python/uninfo-requirements.txt python -m unittest discover -s python/tests -p test_uninfo_integrity.py
```

The fetcher retrieves all public plan records, their strategic priorities,
outcomes and outputs, source workspace countries and full-plan financial
observations. It paginates searches and retries transient request failures.
All requests complete before the new raw snapshot is published.

The source snapshot in `data/uninfo/plans/raw/` retains framework IDs, parent
and plan links, complete titles, descriptions and dates, plus financial responses.
The exporter writes one payload per
source plan in `public/data/uninfo/plans/<id>.json` and creates
`public/data/uninfo/plans/manifest.json` with the retrieval date, country
membership (from the reviewed plan scope, `data/uninfo/plan-scope.json`),
available plans, plan expenditure totals, workspace and plan countries, the
countries covered by a team without a plan of their own, and the latest plan
IDs. Countries sharing a framework read the same plan payload. The
year-indexed folders `public/data/uninfo/2022…2026/` are historical snapshots
that no page reads; the export drops them. After a new export, re-run
`node scripts/export-unct-evaluations.mjs` (the evaluation index follows the
latest plans) and `node scripts/write-downloads-manifest.mjs`.

Source IDs establish framework identity. Duplicate dated descriptions of a source
ID retain the latest end date when parents, codes and financial observations
agree. Conflicting amounts and orphaned parents fail export. Published root
outcomes and outputs retain their null parent and actual level. Regression
checks verify every exported identity, description, parent, finance join and
country-to-plan relationship, including its basemap representation.

## Country-framework evaluation links (extended profile only)

The UNSDG [country-team evaluation listing](https://unsdg.un.org/resources/unct-key-documents?f%5B0%5D=country_document_type_api:Eval&page=0)
is a separate document source. The 20 November 2026 discovery snapshot covers
all 18 paginated pages and 207 entries, including repeated uploads and documents
that the source classifies as evaluations but are actually terms of reference,
inception reports, drafts or supporting files.

`data/unct-evaluations-source.json` retains the listing inventory and document
verification evidence. `public/data/uninfo/evaluations.json` contains the compact
links indexed by existing UN INFO plan ID. Links require an explicit evaluated
framework cycle and matching country or shared workspace. Publication year alone
does not establish the evaluated period. Sidebars list all verified reports
across the country's retained plans and verified historical reports, grouped into the latest framework (current
period) and previous periods, independently of the selected financial period.
Each report retains its own evaluated cycle. Cover previews are explicitly
marked placeholders until real cover images are extracted.
`data/unct-evaluation-country-reports.json` retains evidence for additional
country reports whose cycles have no exact retained financial plan. These do
not get invented plan IDs. Reports predating the latest framework appear under
previous periods; those covering its time span appear under current period,
retaining their own explicit evaluated dates rather than claiming an exact
framework match. Regional scope conflicts, preliminary reports and ambiguous
cycles remain excluded. `node scripts/export-unct-evaluations.mjs` combines the
plan-bound reports and this reviewed inventory into the public country groups.
Duplicate uploads of the same report are shown
once. Non-final documents and unresolved matches are omitted from direct report
links. The sidebar always links to the full source listing; an absent match does
not mean that no evaluation exists.

To rediscover the complete listing, install Playwright's Chromium runtime and run:

```sh
pnpm exec playwright install chromium
node scripts/fetch-unct-evaluation-listing.mjs /tmp/unct-evaluation-listing.json
```

The crawler follows and validates pagination, checks every item range and the
final total, records page hashes and writes the inventory atomically only when
complete. This discovery output does not overwrite reviewed plan matches.
Inspect each report's actual title, document type and evaluated cycle before
updating the source evidence and public link index. Unavailable or ambiguous
documents stay unresolved rather than acquiring a country-only match.

## Shared UI (the former financial sidebar)

The former sidebar used `FinancialDetailPanel`, the shared
`FinancialPanelPeriodSelector`, drawer controls, `FinancialBreakdownRow` and
financial comparison rows from `@un-eosg/ui`. The existing year-selector API delegates to
the same selector. Its background uses Results' neutral `secondary` token.

The reusable components are published on the shared UI repository's `main`
branch. Results pins the published Git commit through pnpm. Shared component
source, Storybook examples and registry entries live in that library.

## Public API investigation on 17 November 2026

Public endpoints expose indicator results with baseline, target, and reached
observations, alongside framework descriptions and finances. Unauthenticated
requests to the following endpoints returned HTTP 200. Their base URL is
`https://api.uninfo.org/v1.0`.

| Endpoint                          | Read-only request and available data                                                                                                                                                                                                                                 |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /plan/public/search`        | `{"workspaceIds":[21],"planTypeIds":[3,7],"year":2024,"limit":10}` returns published Cooperation Framework and UNDAF plans. Afghanistan's plan ID is 1945.                                                                                                           |
| `GET /plan/public/1945`           | Full published plan, entity prototypes, metric definitions, assessments, milestone records, and framework hierarchy. Indicator prototypes have `coreentityTypeId: 7` and define metrics 1 Baseline, 2 Target, and 3 Reached.                                         |
| `POST /plan/public/entity/search` | `{"planIds":[1945],"coreentityTypeIds":[7],"limit":100,"page":1}` returns country-specific indicators with names, units, calculation metadata, stable IDs, and parent outcome/output IDs. Pagination reports 133 Afghanistan indicators. Georgia's plan 774 has 108. |
| `POST /planEntityCell/search`     | `{"planEntityIds":[112861],"limit":100,"page":1}` returns disaggregation cells, category labels, and their assessments. Link `planEntityId` to the indicator, then `assessmentVersion.properties.value` by `metricId` and `timeframeId`.                             |
| `POST /timeframe/search`          | `{"timeframeIds":[17,18,1289],"limit":100}` resolves reporting intervals. ID 17 is calendar 2024, 18 is calendar 2025, and 1289 is the custom interval July 2023–December 2024.                                                                                      |

The vaccine indicator 112861 has separate cells for measles and Penta-3.
In the published response, cell 458036 reports measles baseline 74% in custom
timeframe 1289, reached 72.9% in 2024, and target 90% in 2025. Cell 458035
reports Penta-3 baseline 61% in timeframe 1289, reached 78.7% in 2024, and target
80% in 2025. These observations demonstrate that measured results can support a
country indicator view with disaggregation and year-specific comparisons.
The baseline and target reporting periods need to stay visible.

The results importer paginates published indicator entities, batches their
IDs into cell searches, resolves timeframe IDs, and retains the raw observations,
units, parent relationships, and source IDs. Values include percentage strings,
numbers, free text, and blanks. Preserve their types and disaggregations
through processing. Aggregate only indicators with compatible units, definitions,
reporting periods, and calculation metadata.

The generic `POST /indicator/search` returned indicator catalogue entries with
empty `planEntities` in the sampled response. Supplying `planIds` did not make
those rows country observations. The country entity search above provides the
verified path for country-specific indicator records. The administrative
`GET /plan/indicator/evaluate/1945` returned HTTP 401.

The country result-card prototype retains explicit `planEntitySdgs` associations,
including goal, target and global SDG indicator references. The importer checks
the nearest tagged ancestor when no direct association exists and labels that
as a parent-framework link. It never borrows tags from sibling or child results.
The shared indicator catalogue also exposes `primarySdgGoalId` and
`sdgIndicators`. A unique exact title match (after stripping markup, folding case
and normalizing whitespace) supplies additional catalogue mappings, explicitly
labelled as such rather than as country-reported SDG measurements. Ambiguous
matches are excluded. These links describe relevance; they do not establish
equivalence between a delivery result and every linked global SDG indicator.
The prototype displays goal links in card metadata and folds multiple precise
target/indicator links into a compact disclosure. The reporting period stays in
the section selector rather than repeating on every card.

The unit filter uses the source `isCommonIndicator` flag and reported unit.
Its options contain only units of flagged common indicators; selecting any
option excludes unflagged indicators even if their unit label matches. Without
a selected unit, all indicators remain visible. The metadata-only fetch mode
preserves the earlier observation snapshot and records a separate metadata
retrieval timestamp and request hashes.

Other available leads include framework-cycle dates, means-of-verification form
definitions, SDG links, milestone planned/actual dates and comments, and
assessment disaggregation by designed category, agency, location, or partner
where populated. The map uses the annual financial snapshot described above.

The API documentation and the public portal's API calls supplied the endpoint
references. [UN INFO API documentation](https://api.uninfo.org/docs),
[public portal JavaScript](https://uninfo.org/main.js),
[Afghanistan public plan](https://api.uninfo.org/v1.0/plan/public/1945),
[Georgia public plan](https://api.uninfo.org/v1.0/plan/public/774).

## Multi-framework result-card coverage (extended profile only)

`public/data/uninfo/results/manifest.json` indexes six complete published
indicator exports: Kenya (1488, 87 indicators), Nepal (1539, 87), Ukraine
(2694, 109), Afghanistan (1945, 133), Colombia (2093, 39) and the Pacific shared
framework (1517, 84). This selection varies regional context, fiscal/calendar
reporting and single/shared workspaces. It is an exploratory selection, not a
statistical sample. The Pacific framework covers the 14 countries listed in its
source workspace; its observations are not allocated to individual countries.

Each import fetches every page of indicator definitions and reporting cells.
The source files record request bodies, response hashes and row counts. A full
refresh uses `python/13-fetch_uninfo_results.py --plan-id <id>` through the
requirements-based `uv run` command in README. Metadata-only refreshes preserve
observation timestamps and record their own retrieval date. Missing indicator
cells and blank source assessments remain missing, rather than becoming zeros
or invented narrative achievements. The Pacific export currently contains
baselines and targets but no reached assessments; the UI explicitly states that
limitation while keeping its definitions and targets browsable.

Changing framework remounts its result controls, preventing filters or reporting
periods from one framework carrying into another. The default interval favours
non-custom reporting periods ending in 2025 with a reached observation, then a
completed non-custom interval with reached observations. Target-only intervals
remain selectable but do not displace a populated 2025 interval by default.
Section-level period labels retain exact custom dates and fiscal month bounds;
card footers do not repeat those dates. Baseline dates stay visible with their
values in expanded details. Even a framework with no target/reached reporting
periods can retain its indicator-definition cards.

Reporting entity labels use only agencies attached to that indicator's source
cells, deduplicated by agency ID. They are associations in the indicator snapshot,
not a claim that every listed agency reported an achieved value in the selected
period. Parent-outcome finance allocations are not used as result attribution.
The compact paired bars compare only compatible numeric values within one
indicator and preserve separate agency/population cells. Categorical scales and
narratives stay textual; ambiguous numeric grouping is not silently reinterpreted.
There is no aggregation of results across indicators or countries.
