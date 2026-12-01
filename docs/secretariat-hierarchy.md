# Secretariat hierarchy

The Results view shows all matching budget sections upfront in budget-section
order, then named subprogramme or entity. Priority-area and beneficiary bars and
filters narrow this single hierarchy without adding a grouping level or
duplicating cards. An entity heading is used when the result
has no subprogramme. Source components form a further level where applicable.
Budget sections and numbered programmes are different concepts; for example,
programme 10 spans sections 12 and 13.

Budget-section headings stick directly beneath the site header. There is no
priority-area accordion or reserved space for its heading. Lower-level sticky
headers, pagination and scope-aware mandate, expenditure and Details actions
remain available. Sections spanning several priorities appear only once and
retain the applicable editorial entity groups from every priority.

The annual report's editorial entity groups remain available in priority-area
entity lists. In Results, “Regional commissions” and “United Nations offices at
Geneva, Nairobi and Vienna” are omitted beneath individual budget sections.
Mission categories, peacekeeping missions and Special Representatives remain
because they distinguish groups within a shared section. These presentation
choices do not change source records, entity assignments or financial scopes.

## Results outside subprogrammes

Reproduce the audit against the checked-in snapshots with:

```bash
node scripts/audit-secretariat-hierarchy.mjs
```

The JSON output includes source hashes, counts by priority, performance/planned
kind and entity, and a separate deliverables comparison. Results are counted
once per card, matching `src/lib/budget-result-index.ts`; beneficiary/location
tags do not multiply them. “Outside subprogramme” means no subprogramme in the
snapshot context (`entity.overview` for results), rather than a claim that the
source document has missing data.

For the snapshots inspected on 1 December 2026:

| Cards               | Total | Outside a subprogramme | Share |
| ------------------- | ----: | ---------------------: | ----: |
| Results, all        |   951 |                    224 | 23.6% |
| Performance results |   267 |                     77 | 28.8% |
| Planned results     |   684 |                    147 | 21.5% |
| Deliverables        | 3,899 |                  1,058 | 27.1% |

Of the 97 entities with results, 66 have only results outside subprogrammes,
30 have only subprogramme results, and one (OHCHR) has both: two overview
results and 24 subprogramme results. Peace and security has 124 of 168 results
outside subprogrammes; sustainable development has 11 of 297.

On the page these results appear under entity names, such as Office for Outer
Space Affairs, UNHCR and individual political missions. Those headings use the
same visual treatment as subprogramme headings. The duplicate entity heading
for the International Court of Justice is suppressed because the budget-section
heading already has that name. There is no generic “Entity-wide results” label.

Deliverables use a separate hierarchy: deliverable category, standardized
subcategory, numbered programme, then subprogramme or a programme-wide/entity-wide
scope. Those scope headings remain pending further presentation decisions.

## Development labels

Set `NEXT_PUBLIC_DEBUG_HIERARCHY=true` in `.env.local`, or start with:

```bash
NEXT_PUBLIC_DEBUG_HIERARCHY=true pnpm dev
```

This adds pink labels after hierarchy and card titles in the Secretariat Results
and Deliverables views. Labels identify the semantic category, including entity
fallbacks, budget sections and numbered programmes. They are
hidden from assistive technology so accessible names remain unchanged.

Budget-section labels distinguish “Budget section / programme” when the section
title matches its numbered programme's title (ignoring case and whitespace),
and “Budget section / not a programme” otherwise. A section belonging to a
programme is not sufficient: section 13, International Trade Centre, belongs to
programme 10, Trade and development, but its title is not that programme's name.

The flag defaults to off. Restart the development server after changing it;
static deployments require rebuilding because public Next.js environment
variables are fixed at build time. Do not enable it for a normal production build.
