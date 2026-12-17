# Place filter on /secretariat/results/: how to show results for one country

Status (11 Dec 2026): proposals, reviewed by an independent subagent. Built so far: the global search offers "Secretariat results in <place>" for each country, region and subregion (src/lib/search/build-index.ts); with one country as the place, the list starts with a "For <country>" section (results tagged with at most 5 countries) and orders each area group with fewer countries first (src/components/variants/n6-stories/MatchList.tsx, place-order.ts). This is a smaller step than P6 below: it keeps the area groups. P3, P4 and P6 wait for the owner's decisions in section 6.

Changes from the review are marked **[R]**.

## 0. Update 12 Dec 2026: the tags are corrected (P4 done, wider than planned)

The second tag review (round r12, rules and process in `docs/result-location-tags.md`) read all 951 results. It changes 350 tags (114 results without a tag get one) as reviewed per-result overrides in `data/result-tag-overrides.json` (P4 option (a), now 385 overrides in all); the raw file stays unchanged. An override can now also add a tag to a result without a tag row (`raw: null`). Two independent reviewers checked the 324 changes of the first pass: 318 OK, 0 wrong, 6 unsure. The unsure ones are settled, two rules are clearer, and the regional-set fix from the review adds 26 ECLAC changes.

| tag          | before | after |
| ------------ | ------ | ----- |
| global       | 393    | 318   |
| no location  | 141    | 148   |
| 1 country    | 108    | 146   |
| 2–5          | 105    | 135   |
| 6–50         | 86     | 121   |
| more than 50 | 118    | 83    |

Main changes: the missions, envoys, panels and the mixed commission get their mandate countries (rule 2; panels of experts are tagged with the country under sanctions, which answers open question 7); regional offices get their coverage set; results that name the countries of the work get those countries; internal management goes from "global" to "no location" (89 results), and back-office results of Geneva, Nairobi and Vienna lose their host-country tag; the regional commissions' sets are the region they serve (no Japan or Germany in ECLAC sets, no France or the US in ESCAP sets), and set errors are fixed (Taiwan out of the ESCAP sets, Djibouti in ESCWA, Bangladesh in the LDCs, four SIDS added, ECA subregional offices complete).

Effect on one country (results matching / of these, at most 5 countries): Sudan 67/4 → 74/8, Afghanistan 42/0 → 42/4, Haiti 53/5 → 58/11, Libya 58/2 → 60/8, Yemen 32/1 → 37/8, Lebanon 59/36 → 61/42, Lesotho 48/0 → 50/0. Japan 55 → 27 and Germany 60 → 28 (the ECLAC and ESCAP membership no longer counts).

Date questions, not changed: Lao PDR stays in the LDC set (it graduated on 24 Nov 2026; the results are for 2025–2027). The United States left ECLAC and ESCAP in 2026, but this does not matter here: it is outside both regions, so the region rule removes it. Open data points for a person, from the agents' notes: the ECA Southern Africa set (settled in round r13: the 11 members of ECA in Southern Africa, SADC 16 for the SADC framework result), the ODA sets R496 and R497 (the Asia-Pacific workshop is settled in r13, see `docs/result-location-tags.md`), the ITC 109-country set, Sudan in "sub-Saharan Africa" (UNODC), and the 2026 Water Conference hosts.

What this means for the proposals below: section 2 numbers are from before this update. The "For <country>" section (built) now fills for missions countries; P6 and P3 still wait. P3 is easier now: the recurring sets match official groups.

## 1. How the code builds the list (as of commit 1c309e0 + dirty tree)

- `src/app/secretariat/results/page.tsx` → `SecretariatOverview.tsx` builds 951 results from `indexedBudgetResults` (PPB 2027). `locations` comes from `taggedEntities` (`src/lib/tagged-budget-results.ts`) = `data/oict-result-tags-2027.json` (838 rows, from the external tag dashboard) + `data/result-tag-overrides.json`. No tag row → `locations: null`.
- Results are sorted by priority area (report order) only.
- Filter: `placeKeys()` in `sentence-filter.ts` gives each result its country codes plus `region:<M49 region>` and `subregion:<M49 intermediate region or subregion>` (22 subregions). `?in=X` keeps a result when its key set has X. A `"global"` result matches only `in=global`, never a country.
- **The codes are ISO2, not ISO3**: the URL is `?in=SD`, not `?in=SDN`. (`sanitizeSentence` drops `in=SDN` silently, so that URL shows the unfiltered page.)
- List mode (`View.tsx`, `listMode`) → `MatchList.tsx`: one group per priority area with matches, in report order. Each group shows 6 cards (3 on phones), chosen by `leadResults()` in `n6-stories/model.ts`: editorial rank first, then "strong" 2025 figures, then spread over offices. **Place specificity has no effect on the order.**
- The card already says the place: `resultWhere()` in `shared/card/world.ts` → "Sudan", "Chad and Gabon", "54 countries in Africa", "56 countries".

## 2. Numbers

All 951 results: 393 global, 141 with no location tag, 417 with a country list.
Country list size over the 417: 1 → 108; 2–5 → 105; 6–20 → 68; 21–50 → 18; >50 → 118 (median 5, max 109).

| `in=`              | matches | 1   | 2–5 | 6–20 | 21–50 | >50 | name in title or narrative              |
| ------------------ | ------- | --- | --- | ---- | ----- | --- | --------------------------------------- |
| SD Sudan           | 67      | 0   | 4   | 19   | 9     | 35  | 4 (and "Sudan" also hits "South Sudan") |
| SS South Sudan     | 52      | 1   | 5   | 3    | 9     | 34  | 4                                       |
| UA Ukraine         | 35      | 1   | 2   | 0    | 0     | 32  | 4                                       |
| AF Afghanistan     | 42      | 0   | 0   | 4    | 9     | 29  | 0                                       |
| HT Haiti           | 53      | 3   | 2   | 9    | 10    | 29  | 5                                       |
| LS Lesotho (small) | 48      | 0   | 0   | 5    | 9     | 34  | 0                                       |
| BT Bhutan          | 40      | 0   | 2   | 5    | 4     | 29  | 1                                       |
| VU Vanuatu         | 38      | 0   | 0   | 5    | 4     | 29  | 1                                       |

So for every country tested, 70–90 % of the matches are results for 21+ countries. A small country gets a list that is almost the same as its region's list.

### Where the big lists come from

The large lists are **membership groups**, not a "many countries" judgement. 176 of the 204 results with more than 5 countries use one of about 14 recurring sets:

| uses   | size | offices                           | what the set is                    |
| ------ | ---- | --------------------------------- | ---------------------------------- |
| 32     | 56   | ECE                               | ECE member States                  |
| 31     | 54   | ECA, OSAA, UNOAU, DPO, ITC, UNODC | all African States                 |
| 26     | 60   | ECLAC                             | ECLAC members                      |
| 25     | 56   | ESCAP                             | ESCAP members                      |
| 15     | 20   | ESCWA                             | ESCWA (Arab) members               |
| 5      | 43   | DESA, UN-OHRLLS                   | least developed countries          |
| 4      | 22   | DPPA                              | League of Arab States              |
| 4      | 32   | UN-OHRLLS                         | landlocked developing countries    |
| 4 each | 9–16 | ECA, ECLAC, ESCAP, OOSA           | subregional sets (e.g. 14 Pacific) |

Some tags look wrong: ODA "Member States from the Asia-Pacific region…" lists 89 countries, Sudan among them.

### The largest gap: country offices have no tags

The tag file has no rows for the special political missions, envoys and panels. Their results have `locations: null`, so **they never show under `in=`**. 17 offices whose name names a country are in this state, about 40 results, for example:

- Sudan: PESG-SUDAN (2), PoE-Sudan (2), PoE-S.Sudan (2)
- Afghanistan: UNAMA (4), ASM-AQMT (2)
- Haiti: BINUH (3), PoE-Haiti (2)
- Libya: UNSMIL (4), PoE-Libya (2); Colombia: UNVMC (4); Yemen: OSESG-Yemen (3), PoE-Yemen (2); Lebanon: UNSCOL (3); Myanmar: OSESG-Myanmar (2); Cyprus: GOM-Cyprus (2); Western Sahara: PESG-WS (2); DRC: GoE-DRC (2)
- Only IIIM (SY), IIMM (MM) and UNMOGIP (IN, PK) have tags.

So for Afghanistan the page shows 42 results and **none** of them is about Afghanistan only; the 4 UNAMA results are not in the list. This is a data gap, not a ranking problem. No ranking can fix it.

### Regions

`region:` and `subregion:` keys match a result when **one** of its countries is inside.

| key                       | matches | 1   | 2–5 | 6–20 | 21–50 | >50 | all countries inside | <25 % inside |
| ------------------------- | ------- | --- | --- | ---- | ----- | --- | -------------------- | ------------ |
| region:Africa             | 181     | 35  | 55  | 39   | 17    | 35  | 108                  | 13           |
| region:Asia               | 224     | 22  | 60  | 38   | 17    | 87  | 66                   | 73           |
| region:Europe             | 139     | 37  | 5   | 8    | 4     | 85  | 37                   | 67           |
| region:Americas           | 154     | 14  | 24  | 16   | 14    | 86  | 33                   | 71           |
| region:Oceania            | 48      | 0   | 4   | 6    | 9     | 29  | 4                    | 10           |
| subregion:Northern Africa | 81      | 0   | 16  | 21   | 9     | 35  | 1                    | 49           |
| subregion:Eastern Africa  | 145     | 26  | 34  | 34   | 17    | 34  | 31                   | 37           |

For a region, "number of countries" is the wrong measure of specificity: the 54-country ECA result is specific to Africa. "Share of the result's countries inside the region" is the better measure. ECE (56) and ECLAC (60) sets cross regions (ECE has 11 Asian and 2 American members), so ECE results show under Asia and Americas.

## 3. The question about the priority-area split

Direct answer: **with a place filter, no — drop the priority-area groups as the top level.** Reasons:

1. For a place, the area of a result mostly tells which office tagged the place, not what the reader wants. Sudan: 26 results in "Economic growth" (ESCWA, OHRLLS), 27 in "Development of Africa" (ECA, OSAA), 12 in "Peace and security". The area split is a proxy for "which regional body".
2. The report order puts "Economic growth" first. So the first 6 cards for Sudan are ESCWA results for 20 Arab States. The 4 results that name 2–5 countries (all "Peace and security") come in the second group, and the order inside that group ignores the number of countries (editorial rank and "strong figure" come first), so 22-country DPPA results can come before them. (Not checked card by card.)
3. The area stays visible on each card (colour dot and name), and `about=` still filters by area. Nothing is lost.

With other filters (`about=`, `for=`, `by=`, `show=`) the area split still helps and can stay. With a free-text search alone it is open (not in scope here).

## 4. Proposals

### P1. Sort by specificity inside the existing area groups (smallest change)

- Reader sees: the same 5 area groups; inside each, results with fewer countries come first.
- Rule: when `where` is a country, order by `locations.length` ascending, then the current `leadResults` order. Editorial rank does not apply with a place filter.
- Files: `n6-stories/model.ts` (`leadResults` gets an optional `place`), `MatchList.tsx` and `AreaPanels.tsx` (pass it), `View.tsx` (pass `filter.state.where`).
- Cost: small (≈40 lines + tests).
- Risk: does not fix the main problem. The specific results stay in group 2 of 5 for Sudan. The reader still must scroll through 6 ESCWA cards first.
- Recommendation: no, except as a first step.

### P2. Specificity tiers replace the area groups when a place is set

- Reader sees, for `in=SD`:

```
67 results for the Sudan

Specific to the Sudan and up to 4 other countries · 4
  [Peace] Strengthened peacebuilding in Abyei …            Sudan and South Sudan · DPO
  [Peace] Preparedness for transition and withdrawal …    4 countries · DPO
  [Peace] Reduced threats to international peace …        4 countries · DPPA
  [Peace] Service provision and justice response on CRSV  5 countries in Africa · OSRSG-SVC

The Sudan with a group of countries (6–50) · 28                         [Show all]
  ESCWA · 17 results for 20 Arab States
  DPPA · 4 results for the 22 States of the League of Arab States
  UN-OHRLLS, DESA · 5 results for the 43 least developed countries
  ECA · 2 results for 6 North African States

The Sudan among more than 50 countries · 35                            [Show all]
  ECA, OSAA, UNOAU, … · 31 results for all 54 African States
  4 others (88–109 countries)
```

- Rule (country): tier 1 = 1–5 countries; tier 2 = 6–50; tier 3 = more than 50. Tier 1 opens with all cards; tiers 2 and 3 start closed or show 3 cards. Inside a tier: fewer countries first, then current `featuredResults` order.
- Rule (region / subregion): tier 1 = all countries of the result are inside the region; tier 2 = some inside, ≥25 %; tier 3 = the rest.
- Files: `View.tsx` (list branch chooses grouping), `MatchList.tsx` (generalise `AreaMatch` to a group with a label, not a `Story`; today the group id is the chapter id `story-x`, used by the dots, strip and `#story-x` links), new `n6-stories/place-tiers.ts`, `listCountText`, tests `tests/*.test.mjs`.
- Cost: medium. The coupling of list groups to chapter ids (dots, strip, panel focus fallback) is the main work.
- Risk: thresholds 5 / 50 are a choice; a country with 0 results in tier 1 (Afghanistan, Lesotho today) shows an empty first tier — show one line "No result names Afghanistan alone or with a few countries" instead of hiding the tier, so the reader knows. Two group schemes on one page (areas in browse, tiers in list) can confuse; the area colour on each card keeps the link.
- Recommendation: ~~yes, together with P3 and P4~~ **[R]** no: replaced by P6.

### P3. Name the group instead of the count

- Reader sees "All 54 African States", "ESCWA members (20)", "Least developed countries (43)" on the card and in the tier-2/3 summary lines, in place of "54 countries in Africa" or "56 countries".
- Rule: a small table of recurring country sets (about 14, see §2) keyed by the sorted code list, with a label; exact match only. Other sets keep the current `resultWhere` text.
- Files: new `data/location-groups.json` (hand-made labels, with source), new `src/lib/location-groups.ts`, `shared/card/world.ts` (`resultWhere`), build check that fails loudly when a set that is used 3+ times has no label (so a re-import cannot silently drop labels).
- Cost: small to medium (labels need a check by the owner; the sets drift when membership changes).
- Risk: a set that is almost a group (one country missing) gets no label. Labels may be read as an official membership claim.
- Recommendation: yes. It also helps the browse mode cards. It lets tier 2/3 collapse into "office · N results for <group>" lines, which is the real fix for the "100 countries" noise.

### P4. Fill the gap: give country offices their country

- Reader sees: UNAMA under Afghanistan, BINUH and PoE-Haiti under Haiti, PESG-SUDAN and PoE-Sudan under the Sudan, in tier 1.
- Options:
  - (a) Reviewed entries in `data/result-tag-overrides.json` per result (about 40). Fits the current review process; most work; stays correct per result.
  - (b) A new office → countries table (`data/office-locations.json`, 17 offices) applied in `tagged-budget-results.ts` when a result has no tag row. Less work; one decision per office; a result of a mission that is about a region (UNOWAS, UNOCA, UNRCCA, OSESG-Horn, OSESG-GL) needs care and stays out.
  - (c) Ask the owners of the tag dashboard to tag Section 3. Right source; slow; out of our hands.
- Files: (a) data file only; (b) data file + `src/lib/tagged-budget-results.ts` (+ a test).
- Cost: (a) medium data work; (b) small.
- Risk: it changes data the site presents as "tagged"; the source note must say where the tag came from. PoE-S.Sudan: the regex gives SD and SS; the panel is on South Sudan only.
- Recommendation: yes, and first. Without it, P2 gives an empty or near-empty tier 1 for Afghanistan, Libya, Yemen, Colombia, Lebanon. Owner decides (a), (b) or (c).

### P5. A blended relevance score (text mention, beneficiary, office type)

- Signals measured:
  - Country name in title or narrative: 0–5 per country (Sudan 4, Afghanistan 0, Lesotho 0). Weak; and "Sudan" also matches "South Sudan", "Niger" matches "Nigeria" unless the match is careful.
  - Beneficiary: the beneficiary tags are groups ("Youth", "Member States in Africa"), not countries. No signal for a country.
  - Country office: strong, but those results have no tags today (see P4). After P4 it is the same as "1 country".
- Reader sees: one list ordered by a score, no groups.
- Cost: medium; hard to explain ("why is this result third?").
- Risk: opaque order; weights are arbitrary; in this data, "number of countries" already carries almost all the signal.
- Recommendation: no. Use the plain tier rule (P2). Keep text mention only as a tie-break inside tier 1, if at all.

### P6. **[R]** Two sections: "For the Sudan" and "The Sudan as part of …" (from the review; replaces P2's numeric tiers)

- Reader sees, for `in=SD`:

```
67 results for the Sudan · 393 global results also apply [show]

For the Sudan · 4  (6 more after P4: PESG-SUDAN 2, PoE-Sudan 2, PoE-S.Sudan 2 [check])
  [Peace] Strengthened peacebuilding in Abyei …            Sudan and South Sudan · DPO
  [Peace] Preparedness for transition and withdrawal …    4 countries · DPO
  [Peace] Reduced threats to international peace …        4 countries · DPPA
  [Peace] Service provision and justice response on CRSV  5 countries in Africa · OSRSG-SVC

The Sudan as part of …                     (closed lines, smallest group first)
  6 North African countries, as tagged (ECA) · 2
  20 Arab countries, as tagged (ESCWA) · 17         <- only 15 use the exact 20-set; 2 others go to "Other"
  22 League of Arab States countries, as tagged (DPPA) · 4
  43 least developed countries, as tagged · 5
  54 African countries, as tagged · 31
  Other groups (6–109 countries) · 4+
```

- Rule (country): section 1 = results with 1–5 countries, plus (after P4) the country office results. Open, flat list, all cards (no 3-card cut on phones). Section 2 = one closed line per **exact** recurring country set that has a label (P3), smallest set first; each line opens the existing "See all" drawer. Sets without a label go to "Other groups". No 6–50 / >50 thresholds.
- Global results: not mixed in; one line with their count and a link to `in=global`.
- Files: as P2 (`View.tsx`, `MatchList.tsx`, new `n6-stories/place-groups.ts`, `listCountText`, the footer "N other areas have no matching results"), plus P3 files. Tests that assume area groups in list mode: `stories-list-mode`, `ui-cleanup`, `result-counts`, `site.spec` (names per the review; check before work).
- Cost: medium (same as P2 + P3; P3 becomes required, not optional).
- Risk: depends on P3 labels for the recurring sets; when membership tags drift, results fall into "Other groups" (the build check of P3 catches this). Empty section 1 (Afghanistan, Lesotho, Vanuatu today): the line must say why, e.g. "No result is tagged for Afghanistan alone. Country missions are not tagged yet." until P4 is done.
- Recommendation: **yes, build this in place of P2.**

## 5. Recommendation **[R] changed**

Build now, in this order:

1. **P4 option (a)**: reviewed per-result overrides in `data/result-tag-overrides.json` for the country offices (about 40 results). **[R]** (a) not (b): it keeps a trace per result. Note: any P4 option changes `locations` for every user of it (home-page numbers in `home-data.ts`, downloads `lib/downloads/secretariat.ts`, search index, country panel), so country counts change site-wide. Panels of experts monitor sanctions and do not deliver in the country: consider a separate "about the Sudan" wording for them.
2. **P3**: label table for the ~14 recurring sets; descriptive wording ("54 African countries, as tagged"), exact-set match only, build fails when a set used 3+ times has no label.
3. **P6**: two sections when `in=<country>`; no priority-area groups then; area chip stays on each card. Keep the area groups for `in=global`, `in=none` and for filters without a place.
4. One line for global results.

Not now: P1 (not worth a separate step), P2 (numeric tiers; replaced by P6), P5 (blended score).
Region filters (`region:`, `subregion:`): keep today's behaviour until the owner decides (open question 3). The "share inside the region" rule is a second hidden rule.

## 6. Open questions for the owner

1. P4: tag country offices via per-result overrides (a), an office table (b), or wait for the tag dashboard (c)?
2. Thresholds 5 / 50: accept, or use three named tiers without numbers?
3. Region filter: does "Africa" mean "results for African countries" (today) or "results for Africa as a region" (P2 rule)?
4. Group labels (P3): acceptable to show "All 54 African States" as a label made by us from tags?
5. Keep the area split for `for=`, `by=`, `show=` and text search, or switch those too (e.g. by relevance for text)?
6. Should `in=SDN` (ISO3) work? Today it silently shows the unfiltered page. Accept ISO3, or show a clear message.
7. **[R]** Panels of experts and sanctions bodies: tag them as "in the Sudan", "about the Sudan", or leave them untagged?
8. **[R]** Order when `in=` is combined with a text search or `about=`: same two sections (proposed), or area groups?

## 7. Review (independent general-purpose subagent) and what changed

The reviewer re-counted from `rows.json` and confirmed all numbers (one detail: the 141 untagged = 113 with no tag row + 28 with an empty list, e.g. DOS) and the code claims (`placeKeys` excludes global; groups from priority areas; card text from `world.ts`).

| Review point                                                                                                                                          | Severity | Change in this doc                                                                                                                                                 |
| ----------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Numeric tiers group by size, but the reader thinks by "who"; tier 6–50 mixes 20 ESCWA results with LDC results; the cut at 50 means nothing           | High     | **Changed**: new P6 (two sections, group lines by named set) replaces P2 as the recommendation                                                                     |
| P4 first; an empty "specific" section is false while UNAMA results exist                                                                              | High     | **Changed**: P4 is step 1; empty-section text names the gap                                                                                                        |
| P4 changes counts site-wide (home, downloads, search, country panel); PoE panels monitor, they do not deliver in-country; prefer per-result overrides | High     | **Changed**: P4 (a) chosen; risks and open question 7 added                                                                                                        |
| Group labels make noisy tags look official                                                                                                            | Medium   | **Changed**: wording "as tagged", exact match, build check                                                                                                         |
| 393 global results disappear without a word                                                                                                           | Medium   | **Added**: one line with count and link                                                                                                                            |
| Dropping area groups costs more (count line, footer, dots/strip/anchors, 4 test files)                                                                | Medium   | **Added** to P6 files; area groups kept for `in=global` / `in=none`                                                                                                |
| Region "share inside" rule is a hidden second rule                                                                                                    | Medium   | **Changed**: region behaviour left as is, owner decides                                                                                                            |
| ISO3, phones 3-card cut, search + place order, Sudan/South Sudan in text match and OmniSearch                                                         | Low      | **Added**: phones show all of section 1; open questions 6, 8. Checked: Western Sahara (EH) has region keys (Africa / Northern Africa), so that risk does not apply |

Not checked by either side: official membership counts of ESCWA, ECA etc. against the tag sets; card-by-card order of the current Sudan list.
