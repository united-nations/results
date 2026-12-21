![WIP](https://img.shields.io/badge/status-WIP-yellow)

# UN Results

- **UN Secretariat:** Explore programme-budget results by priority area: one photo chapter per area with its 2025 achievements, the groups it serves and the programmes behind it. A sentence filter ("Show … results about … for … in … by …") narrows the results; side panels open a result, its programme and its budget section (objective, strategy, money).
- **UN System:** Explore UN country results frameworks. On the `extended` profile, also browse the 50 UN System organizations of the Mandate Registry by Sustainable Development Goal (CEB expenditure) or by System Chart type at `/system/` (also `/un-system/`), with their annual reports, strategic plans and results frameworks; elsewhere that page says that their results come soon.

The homepage at `/` opens with the UN Secretariat: a short introduction, the
links to the results and the deliverables, and a graphic with one mark per
result that flows into the nine priority-area tiles on scroll
(`src/components/home/ResultFlow.tsx`). In the extended profile the prototype
bar compares its shapes and hover styles (`?view=`, `?hover=`); the
"circle" version is the default and the only one elsewhere. The page HTML
carries only a count per area; the texts of the marks come from
`/data/home-previews.json`, which a static route handler writes at build time
and the graphic loads when the browser is idle. Featured results, the UN
system band (figures, two entries, the 17 Goals) and further resources follow.

The Secretariat Results page has one view, **Priority areas**
(`src/components/variants/n6-stories/`). The earlier versions and the other
concept views were removed on 10 Dec 2026 (they are in the git history); an
old `?view=` link shows the Priority areas. The page is white (the tinted
background was removed on 15 Dec 2026). In the extended profile the prototype
bar has the side-panel style (`?panel=`) and the layout of the list for one
country (`?view=reach`, default, or `?view=areas`). See
[Secretariat results concepts](docs/secretariat-results-concepts.md).

Each subtab has its own URL:

- `/secretariat/results/` — programme-budget results; `/secretariat/` opens this view.
- `/secretariat/deliverables/` — numerical and narrative deliverables.
- `/secretariat/peacekeeping/` — on the `extended` profile only: the results of the peacekeeping missions, support offices and service centres, from their 2026/27 budget reports (cards or map). The same profile has a switch in the prototype bar of the Results page that adds these results there (`?pk=with`). Feature flag `peacekeeping` in `config/site-variants.mjs`; see `docs/peacekeeping/PLAN.md`.
- `/system/organizations/` — on the `extended` profile, organizations with their reports, plans and results; elsewhere only the title and a "coming soon" box. `/system/` and the legacy `/un-system/` open this view.
- `/system/country-teams/` — country-team plans on UN INFO (map and side panel); reported indicators on the `extended` profile.

## Run locally

Use Node.js 24 (22.18 or later is supported) and pnpm 11.22.0.

```bash
pnpm install --frozen-lockfile
SITE_VARIANT=extended pnpm dev
```

Without `SITE_VARIANT` the site is the `public` profile (see
[Site profiles](#site-profiles)).

Open [localhost:3000](http://localhost:3000). For local site
settings, copy `.env.example` to `.env.local`.

## Site profiles

`SITE_VARIANT` selects one of three profiles at build time
(`config/site-variants.mjs`):

- `placeholder`: the home page says that a new results.un.org is coming soon.
  There are no other pages, data files or downloads.
- `public`: the site as it launches, and the profile that results.un.org
  shows. Each page has one fixed version, with no
  prototype bar, no Sources overlay (`?sources=1` does nothing) and no UN
  System organizations: their page says that their results come soon, and
  search does not list them.
- `extended`: everything, with the prototype bar to compare page versions
  (Deliverables, Organizations, Country teams, panel style) and the Sources
  toggle.

An unset `SITE_VARIANT` means `public`, so a build that names no profile
shows the site as it launches. An unknown value stops the build. Selection
happens at build time, so a change of profile needs a restart of `pnpm dev`
or a new build.

```bash
SITE_VARIANT=placeholder pnpm build
SITE_VARIANT=public pnpm dev
SITE_VARIANT=extended pnpm build
```

`pnpm build` ends with `scripts/prune-site-variant.mjs`. It removes from
`out/` what the profile must not publish (on `placeholder`, everything except
the home page, the 404 page and the Next.js assets; on `public`, the
organization results download), and it stops the build if a page of the
export has an organization result, a Sources note or the prototype bar that
the profile does not allow. The
[GitHub Pages workflow](.github/workflows/nextjs.yml) sets the profile of
results.un.org; the checks workflow builds all three.

See [Secretariat hierarchy](docs/secretariat-hierarchy.md) for the
reproducible audit of results outside subprogrammes and the
`NEXT_PUBLIC_DEBUG_HIERARCHY` development flag.

## Refresh the data

Secretariat amounts use Open UN's **2025 programme-budget expenditure**, including
regular budget (RB), other assessed (OA) and extrabudgetary (XB), from
`public/data/budget-ppb-expenditure-2025.json` of Open UN. Refresh the
local snapshot with `node scripts/prepare-secretariat-budget.mjs ../open`; it reads
the file at the pinned Open UN commit `0594235` (financial-data-v1.11) with
`git show` (not the working tree), checks its sha256, writes
`data/secretariat-expenditure-2025.json` and records the source commit, digest
and release. ITC prints its extrabudgetary spending in Swiss francs; the source
gives its US dollar equivalent at the rate the budget applies to 2025
expenditure (CHF 0.8322 per USD, A/81/6 (Sect. 13), table 13.5, footnote a),
already in the amounts (`chf.usdEquivalent`). The site shows that amount as US
dollars and does not convert again. The resident coordinator system counts its
special purpose trust fund spending (net of the regular-budget grant, which is
counted once) as extrabudgetary, as Open UN does; Section 1 includes it.
Section 23 (regular programme of technical cooperation) prints one component per
implementing office; the script binds each component row to its office as
`<office>|section:23`, so those results show their component's money
("technical cooperation (Section 23)"). An office total leaves its component out;
selections and the Secretariat total count it once.
The script fails when an entity with results has no 2025 row, unless the budget
prints a dash for it (a reviewed list in the script).

The Results page is about programmes and their results, not money (owner,
18 Dec 2026): the programme tiles, the budget browser (`?budget=1`) and the
section panels show no amounts, and there is no row for office money not
split by programme. Only the programme and office panels keep one fact,
"Expenditure in 2025, all sources", with its link to Open UN. That figure
follows one rule (`src/components/variants/shared/money/`, see
[the concepts](docs/secretariat-results-concepts.md)): each financial
allocation counts once. Every amount is in US
dollars: ITC's Swiss francs appear as their US dollar equivalent, never as
CHF. Filtering cards does not change expenditure. A zero or missing row is
"No reported expenditure", never "$0".

Amounts link to Open UN (`SISTER_SITES.open` in `src/lib/sister-sites.ts`,
`https://open.un.org`) at
`/secretariat/programme-budget/?year=2025&stage=expenditure#regular-budget=<node id>`;
Open reads the year and the stage from the URL and opens the panel of any node
of its `budget-ppb-expenditure-2025.json`, so the node ids of the pinned file
must be those of Open's deployed file (re-pin when Open UN changes it). Open
does not restore the funding sources from the URL: it starts with the regular
budget, so select RB, OA and XB there to match the figures shown here.

Lower-level entity and subprogramme headings show counts from the live Mandate Registry
`https://mandates.un.org/api/v1/programmes` response, snapshotted in
`data/secretariat-mandates-2027.json`. Refresh with
`node scripts/prepare-secretariat-mandates.mjs`; `--input <response.json>` supports
a separately downloaded API response. The importer verifies the budget cycle and
retains the retrieval time, source hash, canonical scope labels and row IDs.
Counts are distinct cited documents at the registry location, including its
subtree, and do not change with Results filters. Links use `section`, canonical
`subprogramme` and entity values with `ppb_version=ppb2027`. Mandate boxes link
directly to the registry without a tooltip. Groups combining several registry
locations and unmatched source headings link to the containing section without
an aggregate count; overlapping document counts are never summed.
Section headings show only their name and Details action, without mandate counts
or expenditure. Action boxes use dark-blue arrow circles: external links point
up-right, and Details points right into its sidebar.

The earlier local compatibility check remains reproducible with
`python scripts/audit-mandate-links.py ../programme-budget-data ../mandates` and
writes `data/mandate-compatibility-audit-2027.json`. Raw PPB hyperlinks are not
equivalent to the registry's resolved citation/document data and are not used for
the displayed counts.

The complete programme/section/entity comparison is in
`docs/references/programme-section-comparison-2027.html` (with a CSV alongside it
and structured data in `data/programme-section-comparison-2027.json`). Recreate
it with `node scripts/compare-programmes-sections.mjs ../open ../programme-budget-data`.

The entity directory uses `data/system-entities.json`: the organizations of
the Mandate Registry (`data/sources/mandates-un-system.json`), joined with a
local 2025 snapshot of Open UN's CEB SDG expenditure, entity expenditure
totals and organization grouping. Source URLs pinned to repository commits
are recorded in the snapshot. The scope, the CEB join and the choice of each
link (Mandates or this site) are in
[docs/organization-scope.md](docs/organization-scope.md) and
`docs/organization-scope.csv`, which the preparation script writes.
Names, descriptions and available logos come from the UN System Chart (a few
descriptions corrected by hand in the preparation script); types of
organization are the System Chart groups in Open UN's `entities.json`, with
UNAIDS under the Economic and Social Council by hand. Logos the
System Chart does not have were researched and saved under
`public/images/org-logos/`, each with its source, licence or terms and date in
`data/sources/org-logos.json` (ready to go into the System Chart Airtable);
organizations without any logo show their acronym. The earlier `data/systemchart-entity-documents.json` snapshot
is retained as an input for its cleaned strategic plan and results framework
links.

An organization is listed under each Goal for which it reports an amount to
CEB: expenditure, or budget for the seven organizations that report by Goal
as budget (ILO, IOM, ITU, UNCDF, WFP, WIPO, WMO; `goalAmounts` in the
snapshot). An organization with the same largest amount on two or more Goals
has no main Goal. The UN Secretariat card adds the CEB rows of UNODC and
Peacekeeping Operations (Peacekeeping has no card of its own, as on
Mandates). The regional commissions, UNCTAD, UNIDIR and UNRISD have no CEB row
of their own (their spending is in the UN Secretariat row); IMF and the World
Bank are not in the CEB data. ITC has its own CEB row. CEB rows of organizations that are not on
the Mandates list (UNFCCC, UNCCD, IARC, PAHO, UNITAID, IRMCT) have no card
(`removed` in the snapshot); their expenditure stays in the system and Goal
totals. Grouping the Goals by the five Ps (`?pillars=1`) is in the extended
profile only.
The **By function** view uses `data/system-entity-functions-2025.json`, sourced
from Open UN's CEB Standard II export, and assigns each entity to its largest
function allocation. Refresh that snapshot from the local Open UN checkout with
`node scripts/prepare-system-functions.mjs ../open 2025`.

The System section opens on **Results by organization**; **Country-team results
frameworks** contains the map and scope note. Subtabs are route links, so direct
links, reloads and browser history select the matching page. Related-resource
cards follow Open UN’s layout: Secretariat links to the Mandate Registry and
Open UN; organizations link to the System Chart and Open UN; country teams link
to UN INFO, Open UN and UNSDG.

The standalone Evaluations view is disabled: it has no public route, navigation
item or mounted component. Its implementation in
`src/components/SystemEvaluations.tsx` and supporting resources/data remain
available for future use.

**Country teams** (`/system/country-teams/`) shows, on the public profile, one
view: a map of the countries and territories with a UN country team plan on
UN INFO (one colour; stripes for a plan for several countries, the Caribbean
and the Pacific), region chips, a country search and a side panel per
country. The panel gives the plan's kind and years (and says when the latest
plan has ended and UN INFO publishes no later one), the period choice, the
places where the team reports its results (UN INFO, UNSDG, the team website),
a small preview of the framework (priorities, outcomes, output counts) and a
link to the plan on UN INFO. The page shows no money (owner, 15 Dec 2026);
the indicator cards ("Full detail") and the evaluation links are on the
`extended` profile only. The data is the plan snapshot in
`data/uninfo/plans/raw/` (`python/08-fetch_uninfo.py`), exported by
`python/10-export_uninfo_json.py` to `public/data/uninfo/plans/`. A UN INFO
workspace can list more countries than its plan is for (one Resident
Coordinator for Mauritius and Seychelles, or for Malaysia, Brunei Darussalam
and Singapore); `data/uninfo/plan-scope.json` records, after review, the
countries of each plan of such a workspace. Brunei Darussalam and Singapore
have no plan of their own: the map and the search say that the team in
Malaysia covers them, and they are not counted. Reporting links are in
`src/components/country-teams/reporting-links.json`. See
`docs/uninfo-methodology.md`.

The annual UN INFO expenditure (`python/09-fetch_uninfo_annual.py --years 2025`,
`python/11-export_uninfo_annual.py --year 2025`,
`public/data/uninfo/annual-expenditure-2025.json`), the CEB function input
(`data/system-function-expenditure-2025.json`) and the published country-team
benchmark (`data/un-country-team-spending.json`) are kept but not shown; the
download reads only the workspaces without a plan from the annual file.

The Country teams main page also offers one card per published indicator across
six frameworks: Kenya, Nepal, Ukraine, Afghanistan, Colombia and the shared
Pacific framework. The country/framework selector resets reporting periods and
filters when switching datasets. Kenya starts on July 2024–June 2025; other
frameworks prefer a populated annual interval ending in 2025, then a completed
interval with reported achievements. Full source reporting intervals remain
available through the period selector. Pacific currently publishes baselines
and targets without reached values; those missing achievements remain explicit.

Values lead each card, followed by the indicator description and compact
reported/target comparisons. Entity totals and population breakdowns remain
separate, without inferred totals. Known reporting entities appear directly in
card metadata. The unit filter offers units reported by common indicators;
selecting a unit restricts the cards to flagged common indicators with that unit.
Clearing the filter restores all results. Official SDG icons and goal links
appear on cards, with precise target/indicator links where supplied. Shared
catalogue mappings use a unique exact definition match and have dashed
underlines with explanatory tooltips, distinct from direct country links.

The export index is `public/data/uninfo/results/manifest.json`. Refresh all
indicator definitions, reporting cells and periods for a selected plan with
`uv run --no-project --python 3.13 --with-requirements python/uninfo-requirements.txt python python/13-fetch_uninfo_results.py --plan-id 1488`.
The included plan IDs are 1488, 1539, 2694, 1945, 2093 and 1517. Each successful
export updates the index; request hashes and retrieval dates are retained in
`data/uninfo/results/<plan-id>-sources.json`. Add `--metadata-only` to update SDG
mappings while retaining the existing observation snapshot and its retrieval date.
SDG groups can be sorted by goal number (with Non-SDG last) or by expenditure,
highest first, including the Non-SDG category. Changing sort preserves the open
group and the original goal numbers.
System Chart categories also show their share of total system expenditure and
can be sorted by chart order or expenditure. Category totals retain all source
expenditure, including UNODC even though it has no separate directory entry.

Category percentages use total CEB system expenditure as the denominator,
including Non-SDG and signed "Not specified" reconciliation differences. The
latter remain separate from the Non-SDG entry; displayed category shares can
therefore differ from 100% in total. Open UN combines accrual and budgetary
expenditure in this export. These allocations describe reported expenditure,
not mandates or measured impact.

To refresh the Mandates copy, fetch a local checkout of
`united-nations/mandates` and run (it reads the file with `git show` and
records the commit; it changes nothing in that checkout):

```bash
node scripts/sync-mandates-orgs.mjs ../mandates [origin/main]
```

To regenerate the snapshot, the scope document and copy available
organization logos, provide local Open UN and System Chart checkouts at the
given source commits:

```bash
node scripts/prepare-system-entities.mjs ../open ../un-system-chart-navigator <open-commit> <system-chart-commit>
```

It also reads `data/sources/mandates-un-system.json` and
`data/annual-reports-2025.json` (the hand-checked annual reports), and writes
`data/system-entities.json`, `docs/organization-scope.md` and
`docs/organization-scope.csv`. An organization of the Mandates list without
its own CEB row must be listed in `noCebRow` in
`scripts/lib/organization-scope.mjs`, or the script stops. These are explicit
preparation steps with no database access or runtime writes. The script
currently selects 2025.

### Organization results

The Organizations page leads each card and side panel with the
organization's results: a 2024 highlight sentence from its annual report (or,
once reviewed, results from its report for 2025), and an "Annual report"
button where a verified link exists. Three explicit preparation steps make this
data:

```bash
node scripts/prepare-un-impacts.mjs ../un-impacts <revision>
node scripts/prepare-annual-reports.mjs data/sources/annual-report-links-2025.csv
node scripts/prepare-system-results-2025.mjs
```

The first reads `data/input/impacts.csv` from a local checkout of
`kleinlennart/un-impacts` (impacts.unfck.org, compiled by hand by Lennart
Klein; the licence is still to be confirmed with him) and writes
`data/un-impacts-2024.json` with the revision and sha256. The map in
`scripts/lib/un-impacts-map.mjs` assigns every name to a card; Secretariat
departments go to "UN Secretariat" or "Peacekeeping Operations". An unknown
name throws. The same file lists the hand-picked first sentence of the
largest organizations (`featured`) and the rule that picks it for the others.
The second reads the reviewed CSV in `data/sources/` (notes in
the `.review.md` next to it) and writes `data/annual-reports-2025.json`
without the `notes` column, because candidate URLs there are not verified.
It keeps all 178 bodies; the page uses only the URL of the 46 organizations.
`scripts/lib/annual-report-map.mjs` maps each period text to a short label
(`covers2025` only for calendar 2025), strips review notes from titles and
withholds doubtful URLs (DPO/UNMAS); an unmapped period throws.
Results from the 2025 reports come from verified extraction files (one per
organization, with page, verbatim quote and PDF sha256; a web report without
PDF, such as PAHO's, lists its saved web pages and gives each result a
`sourceUrl` and a `textFragment`, linked as `#:~:text=`) in
`data/sources/system-results-2025/`;
`node scripts/prepare-system-results-2025.mjs` merges the reviewed results
into `data/system-results-2025.json` (type `ExtractedResult` in
`src/lib/system-results.ts`). It throws on a file that is not pass "verify",
an unknown organization, a period or web page without a label in
`scripts/lib/system-results-2025-map.mjs`, or a text fragment not found in
its quote. To re-import an organization, copy its new file over the old one
and run the script again. `tests/system-results*.test.mjs` check the
files. Official SDG artwork is stored locally in
`public/images/sdgs/01.jpg` through `17.jpg`, downloaded from
`https://sdgs.un.org/sites/default/files/goals/E_SDG_Icons-01.jpg` (substitute each
two-digit goal number). Copied organization logos live in
`public/images/system-entities/`.

The site builds from `data/ppb-2027.json`. Page content comes from the 2027
proposed programme budget exports. Priority filtering assigns each entity to its
largest spending priority in Open UN's 2025 financial reporting, summed across
funding sources.

Beneficiary filtering uses `data/oict-result-tags-2027.json`. The overview bars
count a result under each of its beneficiaries; those counts must not be summed
as a unique total. The achievements hierarchy displays each matching result
once. Results without a beneficiary group after the reviewed corrections (two,
see `docs/result-location-tags.md`) remain available through the "No
beneficiary tag" filter (`?for=none`).

Reviewed corrections to these tags live in `data/result-tag-overrides.json`;
`src/lib/tagged-budget-results.ts` applies them at load time and the raw tag
file stays unchanged. Each override names its result by budget symbol, section,
subprogramme, part kind and exact title, and records the raw value, the
corrected value, a reason with a quote from the result text, the reviewer and
the date. Loading fails when an override matches no tagged result, more than
one, or a raw value that has changed since the review.

Search and filters narrow the single budget-section hierarchy. Search matches result content, entity and
subprogramme names, priority areas, beneficiaries and location names. Priority area, beneficiary,
location and budget-structure filters combine with OR within each filter and AND
across filters. Global coverage is separate from country tags. All matching
budget sections are visible upfront, with no priority-area or beneficiary view
switch. Results use readable cards. The budget filter follows the part, section,
entity, subprogramme and component hierarchy; selecting a parent includes its
descendant results.

Search suggestions offer matching categories alongside a free-text option. Enter
keeps free-text search unless a suggestion is highlighted with the arrow keys.
Selecting a category adds that filter, clears the query and keeps the budget-section hierarchy.
Removable filter chips remain visible when the filter panel is collapsed.

Result sidebars show entity, subprogramme and priority-area context cards, related results from
the same subprogramme (or entity), and budget-document sources at the bottom.
Overview pages, sidebars and hover previews share the same minimal result card.

Priority-area sidebars use the official 2025 annual report's opening Context and
Our goals passages; effective functioning uses Our work and our people. The
extracted text, printed page numbers, PDF spread pages, source URLs and inspected
PDF hash are stored in `data/priority-area-introductions-2025.json`. PDF line breaks
are normalized to spaces; the source wording and section headings are retained.
The sidebars identify the report edition and link to the inspected UN-hosted PDF.
Priority-area context cards open the official annual-report sidebar, preserving
filters and returning to the source result when closed.
These passages provide annual-report context and do not change financial priority
assignments or budget results.

Entity and subprogramme overview text uses the objectives and strategies in the
programme budget snapshot. Keep this official source text intact when refreshing
the export; do not add separately written entity summaries.

Subprogramme numbers can recur in historical performance annexes with different
names. The importer preserves those as distinct groups, with a name suffix on
their IDs, so historical results do not inherit a different current subprogramme's
expenditure or mandate mapping. Section 23's named advisory areas are imported as
components beneath its sectoral and regional advisory-service groups.
Combined generic component headings retain their separately printed descriptive
title; subprogramme headings recover the full printed programme name rather than
displaying a component label or an invented shortened title.

The current snapshot was imported from export 6
(`data/processed/ppb2027/results-export-p127`, manifest `schemaVersion` 2)
of Programme Budget Data. Source revision: programme-budget-data `main` at
`dd01005` (the producer commit recorded in the export manifest), built with
the financial input `financial/2027.json` of release `financial-data-v1.11`
(sha256 `6dd2ab4d…`). Export 6 differs from export 5 (`c062420`) by one
result: para. 23.127 of A/81/6 (Sect. 23), the ECA response on energy
security, which the budget prints under its block heading with no title of
its own and no cross-reference (a reviewed exception in
`scripts/import-programme-budget.mjs`). The entity dimension hash changed
with the financial input; no entity field changed.
Export 2 (revision `6043959`, on GitHub) added a page and the printed text for
every paragraph, table and figure of a result (`results_source_blocks`), the
row of each cell of a two-row table, the printed unit lines, notes and series
names of figures (legend entries or axis titles), `null` for values the budget
prints as "–", the value as the chart prints it with its decimals
(`value_printed`, `value_decimals`), and the PPB part of each result. Exports 3
to 5 add:

- `results_source_notes`: reviewed notes on a printed figure whose chart and
  text differ (Figure 17.II prints 57 in the chart and 14 per cent in
  para. 17.29). The site shows both as printed, with the note next to the
  figure and its citation (`sourceNotes` of the result).
- The value axis of each figure series (`series_axis`, `series_axis_title`,
  `series_chart_type`): 29 figures print two value axes. The site draws one
  scale per side, never one shared scale for two units.
- The Office of the Victims' Rights Advocate (A/81/6 (Sect. 24), annex VII)
  as its own office (`vra`), no longer under OHCHR.
- The implementing office of each Section 23 result (`implementingEntity`).
  The 30 Section 23 results are results of that office like any other
  (src/lib/programme-budget.ts moves them); each names the result of the
  office's own section that it contributes to (`contributesTo`, from the
  printed cross-reference).
- Export 4: figures 20.V and 23.XII follow the printed PDF (the 2023 and
  2024 bars, 67 and 69, are actual values, not planned ones; column
  `series_source`). The "visible-only" decision is D28 on main.
- Export 5: the strategy of Section 23 as a section-level `narratives` row
  (para. 23.13 (b)–(c)), and a section-only source note
  (`objective_printed_elsewhere`: Section 23 prints no objective of its own).
  The importer keeps both in `sectionTexts` of `data/ppb-2027.json` (apart
  from `entities` and `budgetSections`, which the deliverables mapping
  reads); the Section 23 panel of the budget browser shows them. The
  evaluations file is in the export.

The importer accepts only `schemaVersion` 2. The checked-in
`data/programme-budget-extraction-source.bundle` holds the earlier producer
revision `27a9144`.

The evaluation activities of the budget (`data/evaluations-2027.json`) come
from `evaluations-2027.json` in the export directory (producer `dd01005`;
the same 61 blocks as `c062420`).
The import checks its sha256 (`d20fb48c…`), producer revision and clean code
state, and copies it unchanged. `--evaluations <file>` reads another file
(it must have the pinned sha256 too).

Import with one command (from this directory; the export directory holds
`manifest.json`, `portal-data/`, `entity-overlay-2027.json`,
`chart-annotations-2027.json` and `evaluations-2027.json`):

```bash
node scripts/import-ppb-2027.mjs ../programme-budget-data/data/processed/ppb2027/results-export-p127
# The export is git-ignored in Programme Budget Data. Build it from
# programme-budget-data main dd01005 with scripts/build_results_export.py
# (below), --financial-input the financial/2027.json of financial-data-v1.11.
```

Result ids (`?result=<id>`) are the sha256 of what names a result in the
budget: record kind, fascicle symbol, printed label and title
(`src/lib/budget-result-index.ts` `budgetResultId`). They no longer change
when an import adds a field or moves a result to another office. Links with
the ids of earlier imports open their result through
`data/result-id-aliases-2027.json`; after an import that changes a title or a
label, add the ids of the earlier snapshot:

```bash
git show HEAD:data/ppb-2027.json > /tmp/ppb-old.json
node scripts/result-id-aliases.mjs /tmp/ppb-old.json
```

A link with an id that is in neither the data nor the alias table shows a
message on the results page.

It checks the evaluations file first, runs three steps, then copies the
evaluations file; it stops at the first error:

1. `scripts/import-programme-budget.mjs` writes `data/ppb-2027.json`. The Open
   UN overview is the pinned file: `git show a015dd2:public/data/secretariat-overview-2025.json`
   in `../open` (sha256 `96d5c41c…`, checked), not the working tree of
   `../open`. Pass `--open-un <file>` to use another file. Chart labels that
   are only a dash (U+F02D Symbol-font minus, U+2012, `_`, `-`) become `–`;
   the import prints their count. Any other private-use character, an
   objective without one printed page, or a source block without raw text
   stops the import.
2. `scripts/match-oict-results.mjs` matches the result tags again. A tag row
   that matches no result stops it; a row whose result moved to another
   office (row 607: OHCHR to the Victims' Rights Advocate) is in its
   reviewed `reclassified` table.
3. `scripts/prepare-programme-backbone.mjs` rebuilds the programme backbone
   with the same result ids as the site. Its Open UN inputs are pinned too: the files
   `public/data/budget-ppb-proposed-2027.json`,
   `public/data/budget-ppb-expenditure-2025.json`,
   `src/data/sister-programmes-2027.json` and
   `src/components/zoom-treemap/PpbPanel.tsx` at Open UN commit `3916367`,
   read with `git show` from `../open`, each with a checked sha256. Run alone,
   the script needs `--open <Open UN checkout>`.

The deliverables (`public/data/secretariat-deliverables-2027.json`, made by
`python/14-import_secretariat_deliverables.py`) are bound to the parts of the
snapshot that their mapping reads: the entities without results and
`budgetSections` (`mappingProjectionSha256`), and the outline and objectives
datasets (`hashes.document_outline`, `hashes.results_objectives`). A results
import that changes only results keeps them valid; otherwise
`tests/secretariat-deliverables.test.mjs` fails until they are imported again
(see `docs/secretariat-deliverables.md`).

The earlier, manual form of the import:

```bash
results_export=../programme-budget-data/data/processed/ppb2027/results-export-advisory-components
node scripts/import-programme-budget.mjs \
  "$results_export/portal-data" \
  "$results_export/entity-overlay-2027.json" \
  ../open/public/data/secretariat-overview-2025.json \
  "$results_export/chart-annotations-2027.json"
```

With the Programme Budget Data and Open UN checkouts alongside this one, prepare
the 2027 results export in Programme Budget Data from committed extraction code:

```bash
cd ../programme-budget-data
uv run python scripts/build_results_export.py \
  --edition 2027 \
  --financial-input data/processed/financial/2027.json \
  --output data/processed/ppb2027/results-export-verified --replace
uv run python -m pipeline.verify.results_attribution \
  --published-data-dir data/processed/ppb2027/results-export-verified/portal-data
cd ../results
```

For a one-time replacement of a dedicated pre-manifest bundle, also pass
`--replace-legacy`. If the old folder contains unrelated assets, choose a new
output directory rather than deleting them. The builder reparses the selected official Word documents
into isolated intermediates and leaves financial assets unchanged. It rejects
source changes during the build. The importer verifies every bundle checksum
and reads a consistent captured copy; development exports made from uncommitted
extractor code are rejected. The snapshot retains the export manifest and source
fingerprints under `extraction`.

Then import the verified bundle:

```bash
results_export=../programme-budget-data/data/processed/ppb2027/results-export-verified
node scripts/import-programme-budget.mjs \
  "$results_export/portal-data" \
  "$results_export/entity-overlay-2027.json" \
  ../open/public/data/secretariat-overview-2025.json \
  "$results_export/chart-annotations-2027.json"
```

The importer checks that the entity overlay matches the budget exports and records
the input checksums. Chart annotations identify explicit missing values and
percentages from the Word charts. Review any unmapped entities or strategies
reported during the import. The original tag dashboard exports are preserved
in `data/oict/` for reference. The results pages use the proposed programme
budget snapshot.

After refreshing the budget snapshot, run `node scripts/match-oict-results.mjs`
to rebuild the beneficiary and location links. The script matches on document,
result type, and title, with reviewed exceptions for shortened and revised
titles. Unmatched tag entries are reported separately. If the rebuilt tags
change a value that `data/result-tag-overrides.json` corrects, the site fails to
load until the override is reviewed again. Locations use the UNDP
choropleth map and country names from Open UN. The bundled [UNDP basemap](https://github.com/UNDP-Data/dv-country-geojson)
is distributed under its [MIT license](public/data/world-map.LICENSE.txt).
To rebuild the location lookup as well, pass the Open UN
`public/data/geographic-expenses-2025.json` export and an ISO 3166-1 JSON file
from the `iso-codes` package as the two arguments. Either way the script
applies the UN names of `scripts/lib/un-location-names.mjs` (Türkiye, Taiwan
Province of China, Netherlands (Kingdom of the) …), so every view of a place
uses one name; then run `node scripts/build-card-world-dots.mjs` for the
cards. A set of places with a territory reads "countries and territories".

## Checks and publishing

```bash
pnpm lint
pnpm typecheck
pnpm format:check
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:browser
```

The [GitHub Pages workflow](.github/workflows/nextjs.yml) builds the static site
on pushes to `main`, with `SITE_VARIANT=public` (see
[Site profiles](#site-profiles)).

- [Customize the site](docs/customization.md)
- [Configure GitHub Pages](docs/github-pages.md)
- [Maintain dependencies and run checks](docs/maintenance.md)
