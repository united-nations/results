# Secretariat hierarchy

The hierarchy view of the Results page ("All sections open": every budget
section upfront, sticky section headings, pagination) was removed on 10 Dec
2026, together with the other earlier views; the last commit with it is
`9e5df13`. The Results page now has one view, Priority areas
(`src/components/variants/n6-stories/`), where the budget structure opens in
side panels. The audit below stays valid: it reads the data snapshots, not the
page.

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

Deliverables use a separate hierarchy: deliverable category, standardized
subcategory, numbered programme, then subprogramme or a programme-wide/entity-wide
scope. Those scope headings remain pending further presentation decisions.

## Development labels

Set `NEXT_PUBLIC_DEBUG_HIERARCHY=true` in `.env.local`, or start with:

```bash
NEXT_PUBLIC_DEBUG_HIERARCHY=true pnpm dev
```

This adds a pink label ("Result") after the titles of the older result cards
(`src/components/ResultCard.tsx`). The labels of the removed hierarchy view
(budget sections, entities, programmes) are gone with it. Labels are hidden
from assistive technology so accessible names remain unchanged.

The flag defaults to off. Restart the development server after changing it;
static deployments require rebuilding because public Next.js environment
variables are fixed at build time. Do not enable it for a normal production build.
