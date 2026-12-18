# Where a result applies: tag rules and the corrected tag layer

Status (17 Dec 2026): rules written for the second tag review (round r12); the third review (round r13, below) adds the beneficiary groups.

## Why a corrected layer

The country tags of the Secretariat results come from the external tag dashboard
(`data/oict-result-tags-2027.json`, 838 rows for 951 results). People made these
tags by hand. They are a good start, but they have errors and many omissions:

- 113 results have no tag row (they get place tags in r12 and groups in r13). 79 of them name countries in their text. Most
  are the results of country missions, envoys and panels (UNAMA, BINUH, UNSMIL,
  PoE-Sudan …), so a country page never shows them.
- Large membership sets (all ECLAC members, all African States) are used for
  results whose text names only one or two countries.
- Wrong codes: Bangladesh (BD) for Barbados (BB), the Sudan (SD) in ESCAP sets.

We do not change the raw file. The corrections live in
`data/result-tag-overrides.json`; `src/lib/tagged-budget-results.ts` applies
them at load time. Each correction names the result by a stable key, keeps the
raw value that the reviewer saw (the load fails when the raw tag changes), and
gives a reason and a quote from the result text.

## The question a location tag answers

"In which countries does this result's change happen, or which countries is it
specifically for?" Not: which office did it, where a meeting took place, or
which countries are mentioned in passing.

## Rules

Evidence comes only from the result itself: its title, its narrative and its
performance measures. The office's mandate counts too (rule 2). Background text
of the budget section (strategy, cooperation paragraphs) does not count.

1. **Named countries.** When the text names the countries where the work was
   done or that received the support, the tag is exactly those countries.
   Example: "ECLAC supported Paraguay in …" → PY, not the 60 ECLAC members.
2. **Country mandate.** An office whose mandate is one country or a fixed
   set of countries (a mission, an envoy, a panel or group of experts on one
   country, a mixed commission) tags its mandate countries on each of its
   results, unless the text is clearly about something else. Panels of experts
   are tagged with the country under sanctions: their results are about that
   country, even though they do not deliver services there.
3. **Whole region.** When the text describes work for a whole region or
   membership without naming countries ("member States of the region"), the tag
   is the region that the office serves: for a regional commission, its
   regional members and associate members, not its members from outside the
   region (ECLAC: 33 States + 14 associate members, not Japan or Germany;
   ESCAP: no France, Netherlands, United Kingdom or United States). A few
   countries named as examples inside region-wide work do not narrow the tag.
4. **Global.** Work for all Member States, a global norm, an
   intergovernmental body, or a global service is "global", not a list of 190
   countries. A global result that names a country as one example stays global.
   When the main subject of a result is one country (for example a report on
   Afghanistan), the tag is that country.
5. **No place.** Internal management and support of the Secretariat
   (staffing, finance, IT systems, oversight, back-office services) has no
   location. It stays untagged ("no location"), not "global", also when the
   office that does it sits in Geneva, Nairobi or Vienna. Exception, by a
   plain test: physical work on a named UN site (buildings, conference rooms,
   campus, visitor services) is tagged with the country of the site, e.g.
   Headquarters premises → US, Palais des Nations → CH.
6. **Not a location.** A country named only as a venue, a host of an office
   or a meeting, a donor, or a comparison is not tagged.
7. **Codes.** Use only codes from `data/result-locations.json`. Do not use the
   map-only shapes of the dashboard (II, QQ, KU …). Membership sets follow the
   official membership of the body.
8. **When in doubt, keep the raw tag.** A correction needs a clear reason and
   a quote. Doubtful cases are listed in the review notes, not changed.

## Process (round r12)

1. A script lists all 951 results with their raw tag, the current tag (after the
   67 corrections of round r7), the country names found in the text, and the
   text.
2. Five review agents, one per group of priority areas, apply the rules and
   propose corrections with a reason and a quote. A sixth agent checks the
   recurring membership sets against official membership lists.
3. A script turns the accepted proposals into entries of
   `data/result-tag-overrides.json` and checks every code.
4. An independent agent reviews the corrections; disputed ones are fixed or
   dropped.

## Who a result serves: beneficiary groups (round r13)

Status (17 Dec 2026): third tag review (round r13).

### Where the groups come from

The tag dashboard gives each result one or two groups ("Beneficiary" and
"BeneficiaryTwo" in `data/oict/DataENG.js`). `scripts/match-oict-results.mjs`
copies them to `data/oict-result-tags-2027.json`. There are 13 groups; the
site shows the four "Member States in <region>" groups as one group,
"Member States" (`beneficiaryGroup` in `src/lib/tagged-budget-results.ts`).
The region stays in the place tags.

The dashboard tags are partly office conventions, not evidence from each
result. Every UNEP result has "Climate and environment", every UNRWA result
"Refugees …", every regional commission result "Member States in <its
region>", and support offices have "enabling". The second group is more often
specific to the result. Some office conventions are wrong for single results:
DPO had "Refugees, minorities and other groups in vulnerable situations" on 14
of its 16 results, including counter-drone guidelines and police unit
evaluations, and ESCWA results of subprogramme 2 ("Gender justice, population
and inclusive development") had "Women and girls" on a budget forecasting
model.

### Rules

1. **Groups of the dashboard only.** Use the 13 groups of the raw file, at most
   two groups that the site shows (the regional Member States groups count as
   one).
2. **Evidence from the result.** A group needs words in the title, narrative
   or measures of the result that name it or its members: "Security Council and
   the Committee" → International community; "Haitian National Police" →
   Public administration; "return of refugees", "former combatants",
   "Indigenous communities", "vulnerable populations" → Refugees, minorities
   and other groups in vulnerable situations.
3. **Office constituency.** A generic group that describes whom the office
   serves (International community, Member States of the office's region,
   Public administration, enabling) stays as tagged. A specific group (Women
   and girls, Youth, Private sector, Refugees …, Climate and environment, LDCs
   …) needs rule 2, unless the whole mandate of the office is that group
   (UNRWA, UN-Women, UNEP, UN-OHRLLS, ITC for developing countries).
4. **Country work.** A mission or envoy whose result is about one country or
   region gets "Member States in <that region>" (Syria, Yemen, Lebanon, Iraq
   and Kuwait, Cyprus, Central Asia: Europe, Central Asia and Western Asia).
   Global work for "Member States" is "International community", as the
   dashboard does for the Office of Counter-Terrorism.
5. **Panels of experts** report to the Security Council and its sanctions
   committee: International community. The country under sanctions is a place
   (rule 2 of the place tags), not a beneficiary.
6. **Section 23.** Most Section 23 results repeat a result of the office's own
   section. They get the same groups when the Section 23 text supports them.
7. **No group.** When the text names no group, the result has no override and
   stays under "No beneficiary tag" (`?for=none`), as a result without a place
   stays under "No location tags". These are the two results of the Geneva
   International Discussions.

### What round r13 changed

- 111 of the 113 results without a dashboard row get groups (`raw: null`):
  the 83 results of the special political missions in A/81/6 (Sect. 3)/Add.2–4
  (missions, envoys, panels of experts, UNOWAS, UNOCA, UNRCCA) and 28 of the 30
  Section 23 results. `?for=none` goes from 113 to 2.
- 33 tagged results get corrected groups under rules 2 and 3. Specific groups
  without support are removed or replaced (10 DPO results that had "Refugees
  …"; ESCWA poverty and budget forecasting results that had "Women and girls";
  "Private sector", "Youth" or "LDCs …" on results that do not name them). Groups
  that the text names were missing on 5 results: Women and girls on the LAS
  cooperation result of DPPA and the ECLAC gender result, Private sector on the
  ESCWA investment result, Youth on the OSAA youth employment result, and the
  SIDS, LDCs and LLDCs on the UNDRR early warning result.
- The candidates came from a scan of all 838 tagged results for words that
  support each specific group; the 55 results without any such word, all DPO
  results and the cases named in the data review were read in full. Doubtful
  cases keep the raw tag (rule 8 of the place tags), e.g. ECA special economic
  zones (private sector), the UNRoD damage claims and the UNAOC results.
- Place tags (same round): the ODA Asia-Pacific workshop gets the South-East
  Asia and Pacific countries of its list (22, not 89; the Latin American pilot
  was the 2024 workshop); OCHA "Crisis-affected people …" in Section 23 gets
  the 16 SADC States and the 33 Latin American and Caribbean States; the
  genocide prevention result gets Uganda; the ECA Southern Africa results use
  the 11 members of ECA in Southern Africa (A/81/6 (Sect. 18), p. 69), and the
  SADC framework result the 16 SADC States; UNOG "Staff support for career
  transition" has no place (rule 5). Network and Wi-Fi work in named
  buildings or on a named campus (UNOG, UNON, Headquarters) keeps its site
  country under the exception of rule 5.

Each override of the round has `reviewedBy` "Claude Code agent (r13 tag
review)". A quote may join passages of the result text with " … ";
`tests/result-tag-overrides.test.mjs` checks each passage and checks that
beneficiary corrections use only the dashboard groups.
