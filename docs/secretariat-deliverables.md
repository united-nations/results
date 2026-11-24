The Secretariat’s Deliverables prototype reads the 2027 numerical and narrative
deliverables CSV exports from the sibling Programme Budget Data checkout.
Refresh it from this repository with:

```bash
python3 python/14-import_secretariat_deliverables.py
```

The public snapshot is `public/data/secretariat-deliverables-2027.json`.
Results and Deliverables use `SecretariatDisplay.tsx` for the accordion,
section/subprogramme/component headings, sticky header stack and paginated
four-column desktop card grid. Leaf headings remain static and unindented;
inner sticky headings yield when the viewport would otherwise have less than
160 pixels of reading space. Opening another area anchors its header beneath
the site header; Show more preserves position and Show fewer returns to its
group heading.

Input hashes, the source revision and unmatched source-unit names are retained
in `data/secretariat-deliverables-sources.json`. This uses the existing
deliverables extraction, separately from the verified results-only bundle.
Hierarchy metadata uses the same corrected, hash-bound results export as
`data/ppb-2027.json`, currently retained at
`../programme-budget-data/data/processed/ppb2027/results-export-advisory-components`.
Pass `--results-export <bundle directory>` when refreshing from a different
coherent export. Its manifest must match the Results snapshot; the importer
checks the outline and objective datasets against the manifest checksums and
records those source fingerprints beside the deliverables CSV hashes.

Each numerical card represents a leaf row in its source table and keeps its
individual year/measure observations. Parent totals that contain those leaves
are excluded to avoid displaying overlapping totals and components together.
Cards and unlike units are never summed. The 2027 budget commonly provides
2025 actual and planned values, plus 2026 and 2027 plans. The selected year is
explicit; a planned value is labelled as planned. Narrative deliverables belong
to the budget edition and are not presented as annual measured achievements.

Entity joins use source names or unique ownership of the source document in the
existing results snapshot. Unnamed subprogrammes in known shared sections use
the same section hosts as the results importer, including OHCHR for Section 24.
Printed names take precedence over section hosts; conflicting named units are
never replaced by the sole entity available in the results snapshot.
Unmatched units remain under their printed source identity in Other budget
units. Beneficiary and location tags from results are not copied to deliverables.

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
The import contains 3,059 numerical leaves and 840 narrative leaves. The
post-publication review adds attribution and snapshot regression tests, plus
browser coverage for category filters, planned/actual labels, responsive cards
and keyboard navigation through the shared hierarchy.
