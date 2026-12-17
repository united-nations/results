The Secretariat’s Deliverables prototype reads the 2027 numerical and narrative
deliverables CSV exports from the sibling Programme Budget Data checkout.
With parsed 2027 fascicles available, refresh both exports and the snapshot from this repository:

```bash
(cd ../programme-budget-data && python3 -m pipeline.extract.deliverables 2027)
python3 python/14-import_secretariat_deliverables.py
```

The public snapshot is `public/data/secretariat-deliverables-2027.json`.
Input hashes, the source revision and unmatched source-unit names are retained
in `data/secretariat-deliverables-sources.json`. This uses the existing
deliverables extraction, separately from the verified results-only bundle.
Hierarchy metadata uses the same corrected, hash-bound results export as
`data/ppb-2027.json`. The current snapshot was imported on 17 December 2026
with the CSVs of programme-budget-data commit `8020601` (branch
`claude/results-data-fixes`: narrative titles, mission owners and subtotal
hierarchy corrected), extracted from the 48 fascicles listed in
`extraction.inputs` of `data/ppb-2027.json` (same checksums). The outline and
objective datasets were rebuilt at `c062420` from the same fascicles; they are
byte-identical to the snapshot's (`hashes.document_outline`,
`hashes.results_objectives`). The bundle holds only these two datasets and a
manifest of them:

```bash
(cd ../programme-budget-data && uv run python -m pipeline.main parse 2027 \
  && uv run python -m pipeline.extract.deliverables 2027)
python3 python/14-import_secretariat_deliverables.py \
  --source ../programme-budget-data --results-export <bundle directory>
```

The deliverables may come from a later programme-budget-data commit than the
results; the downloads cite each set's own commit.

Pass `--results-export <bundle directory>` when refreshing from a different
coherent export. The importer checks the outline and objective datasets
against the manifest checksums and against the checksums in the Results
snapshot (`hashes.document_outline`, `hashes.results_objectives`), and records
those source fingerprints beside the deliverables CSV hashes.

The mapping reads only part of `data/ppb-2027.json`: the entities without their
results (`performance`, `planned`, `origin`) and `budgetSections`. The importer
records the sha256 of the whole snapshot it read (`mappingSnapshotSha256`) and
of this projection (`mappingProjectionSha256`).
`tests/secretariat-deliverables.test.mjs` computes the projection of the
current snapshot and compares it. A results import that changes only results
keeps the deliverables valid; a change to entities, subprogrammes, sections,
budget sections, the outline or the objectives makes the test fail until the
deliverables are imported again.

The importer copies the upstream `standardized_subcategory` field to
`standardizedSubcategory` on every card. The source hierarchy and narrative text
retain the printed wording. Grouping uses the standardized label within its
original category and keeps quantitative units distinct.

Each numerical card represents a leaf row in its source table and keeps its
individual year/measure observations. Printed subtotals that add up those
leaves are excluded to avoid displaying overlapping totals and components
together; a subtotal stays only where the budget prints no items under it
(the Section 23 tables). Every numerical leaf has a unit and a standardized
subcategory. A narrative card's title is its own printed line.
The page groups lines by category, subcategory, numbered programme and source subprogramme. Lines without a named subprogramme retain their printed programme-wide or entity-wide scope. Programme numbers and titles come from the budget section in the Results snapshot. Sections that have no numbered programme appear under “No numbered programme”. Cards identify the reporting office. Each card’s information button opens its source document link, table reference and notes. Numerical subcategories with a shared explicit unit show sums of the matching leaf observations for each year and measure, with reporting coverage. Missing values are excluded. Subcategory and programme headings with a shared unit show 2025 achieved / targeted quantities. Opening a subcategory reveals the programme titles and cards together. The 2027 budget commonly provides
2025 actual and planned values, plus 2026 and 2027 plans. Charts show all three plans together in grey, with the 2025 actual alongside its plan in UN blue. Narrative deliverables belong
to the budget edition and are not presented as annual measured achievements.

Entity joins use source names or unique ownership of the source document in the
existing results snapshot. Unnamed subprogrammes in known shared sections use
the same section hosts as the results importer, including OHCHR for Section 24.
Printed names take precedence over section hosts; conflicting named units are
never replaced by the sole entity available in the results snapshot.
Special political missions (Section 3/Add.2–4) belong to the mission whose
numbered heading holds the table, and OHCHR owns its cross-cutting Table 24.1
(both from `sourceUnitPath`). Three mission headings differ from the entity
name and are listed in the importer's `SOURCE_UNIT_ALIASES` (the same three
as `nameAliases` in `scripts/import-programme-budget.mjs`). Unmatched units
would remain under their printed source identity in Other budget units; the
current snapshot has none. Beneficiary and location tags from results are not copied to deliverables.

Programme-wide and entity-wide tables retain distinct labels. Each record carries
`budgetSection` (ID, number and title), an optional `subprogramme` (ID and name),
and a descriptive `component` label where the source identifies one. The original
component number remains in `componentNumber`, and `sourceUnitPath` preserves the
source table's organizational context. Component descriptions come from printed
outline paths or the matching source component definition, including UNODC's
initial component title. ESCAP's component tables retain their parent subprogramme
even when its number is absent from the table caption. Historical annex names
remain distinct from differently named current subprogrammes with the same
number; no current programme attribution is inferred from a matching number alone.
`detailsAvailable` is true only for canonical entity/subprogramme IDs with an
existing sidebar payload. Historical deliverables-only programme groups retain
their accurate names and IDs while omitting an unavailable Details action.
The import contains 3,019 numerical leaves and 838 narrative leaves. The
post-publication review adds attribution and snapshot regression tests, plus
browser coverage for category filters, planned/actual labels, responsive cards
and keyboard navigation through the shared hierarchy.
