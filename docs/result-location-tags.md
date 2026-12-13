# Where a result applies: tag rules and the corrected tag layer

Status (11 Dec 2026): rules written for the second tag review (round r12).

## Why a corrected layer

The country tags of the Secretariat results come from the external tag dashboard
(`data/oict-result-tags-2027.json`, 838 rows for 951 results). People made these
tags by hand. They are a good start, but they have errors and many omissions:

- 113 results have no tag row. 79 of them name countries in their text. Most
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
