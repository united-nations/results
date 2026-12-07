# Review of annual-report-links-2025.csv (2026-12-06)

Original kept as `annual-report-links-2025.orig.csv`. Row numbers are data rows (1 = first row after the header).

## Sample check (34 rows)

Sample = every 7th row (7, 14, ..., 175; 25 rows) + all 4 `not_found` (30, 31, 131, 143) + all 6 `landing_2025` (1, 6, 33, 86, 112, 139; row 112 is in both sets).
Method: range request (first 4 KB, browser user agent) for every URL in the file; first 256 KB of sample PDFs for metadata and first-page text; every UN-document URL checked against `documents.un.org/api/symbol/access` for its symbol.

| Result                                                                                         | Rows                                                                                                                         |
| ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| URL resolves, right entity, covers 2025, status right                                          | 7, 14, 21, 28, 35, 42, 49, 56, 63, 70, 77, 91, 105, 112, 119 (no URL, correct), 126, 133, 139, 147, 161, 30, 31, 131, 143, 6 |
| Resolves, correct, but Digital Library URL gives a bot challenge (202); symbol resolves on ODS | 140, 154, 168, 175 (URL changed, see below)                                                                                  |
| Status wrong                                                                                   | 84 IIMP (pdf_2025, notes say not an own report)                                                                              |
| Publisher wrong ("UN ODS" is a host)                                                           | 98, 126, 133                                                                                                                 |
| Questionable period choice                                                                     | 86 IMF (FY2025 = May 2024-Apr 2025; FY2026 covers 8 months of 2025)                                                          |
| Cannot verify automatically (bot block)                                                        | 1 OCHA (202), 86 IMF (403), 33 IMO (landing OK; edition year not confirmed)                                                  |

Not-found rows: web search confirms no UPU, WMO, OHRLLS or Global Compact annual report for 2025.
All 60 direct ODS URLs map to the correct symbol (no mismatches).

## Convention changes

- New column `doc_type` (before `url_kind`). Empty for the 24 rows that name no document at all (no title, no URL): the list of values has no "none" value.
- `url_kind`: pdf = direct PDF not on UN document systems; undocs = documents.un.org; landing = HTML page; empty only when `url` is empty. Values were already consistent with this rule; no change needed.
- `url` is empty only when nothing was verified; in all such rows with a document, the candidate is in `notes` (except UNESCO row 20, where no candidate URL exists).

## Changes

### Status (pdf_2025 -> no_own_report)

| Row | Entity            | Reason                                                                                                                                                                                     |
| --- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 45  | Board of Auditors | pdf_2025 -> no_own_report: notes say no standalone BoA annual report; concise summary is a closest-equivalent SG note; matches the convention of the other agents (e.g. UNDOF, DSS, BINUH) |
| 84  | IIMP              | pdf_2025 -> no_own_report: notes say not an own annual report (SG report to GA); matches the convention of the other agents (e.g. UNDOF, DSS, BINUH)                                       |
| 93  | MINURSO           | pdf_2025 -> no_own_report: notes say no own annual report (budget performance report); matches the convention of the other agents (e.g. UNDOF, DSS, BINUH)                                 |
| 94  | MINUSCA           | pdf_2025 -> no_own_report: notes say no own annual report (budget performance report); matches the convention of the other agents (e.g. UNDOF, DSS, BINUH)                                 |
| 95  | MONUSCO           | pdf_2025 -> no_own_report: notes say no own annual report (budget performance report); matches the convention of the other agents (e.g. UNDOF, DSS, BINUH)                                 |
| 108 | OSC-SEA           | pdf_2025 -> no_own_report: notes say the office has no separate own report (SG report); matches the convention of the other agents (e.g. UNDOF, DSS, BINUH)                                |
| 114 | PBPSO             | pdf_2025 -> no_own_report: notes say no PBPSO own annual report (SG report on PBF); matches the convention of the other agents (e.g. UNDOF, DSS, BINUH)                                    |

### URL (Digital Library -> documents.un.org)

| Row | Entity              | Change                                                                                                             |
| --- | ------------------- | ------------------------------------------------------------------------------------------------------------------ |
| 135 | UNCITRAL            | Digital Library file URL replaced by documents.un.org symbol URL (verified PDF, 2026-12-06); old URL kept in notes |
| 136 | UNDC                | Digital Library file URL replaced by documents.un.org symbol URL (verified PDF, 2026-12-06); old URL kept in notes |
| 137 | UNDOF               | Digital Library file URL replaced by documents.un.org symbol URL (verified PDF, 2026-12-06); old URL kept in notes |
| 138 | UNDP UNFPA UNOPS EB | Digital Library file URL replaced by documents.un.org symbol URL (verified PDF, 2026-12-06); old URL kept in notes |
| 140 | UNEA                | Digital Library file URL replaced by documents.un.org symbol URL (verified PDF, 2026-12-06); old URL kept in notes |
| 141 | UNFF                | Digital Library file URL replaced by documents.un.org symbol URL (verified PDF, 2026-12-06); old URL kept in notes |
| 142 | UNFICYP             | Digital Library file URL replaced by documents.un.org symbol URL (verified PDF, 2026-12-06); old URL kept in notes |
| 144 | UNGEGN              | Digital Library file URL replaced by documents.un.org symbol URL (verified PDF, 2026-12-06); old URL kept in notes |
| 145 | UNICEF EB           | Digital Library file URL replaced by documents.un.org symbol URL (verified PDF, 2026-12-06); old URL kept in notes |
| 148 | UNIFIL              | Digital Library file URL replaced by documents.un.org symbol URL (verified PDF, 2026-12-06); old URL kept in notes |
| 149 | UNISFA              | Digital Library file URL replaced by documents.un.org symbol URL (verified PDF, 2026-12-06); old URL kept in notes |
| 151 | UNJSPB              | Digital Library file URL replaced by documents.un.org symbol URL (verified PDF, 2026-12-06); old URL kept in notes |
| 152 | UNMIK               | Digital Library file URL replaced by documents.un.org symbol URL (verified PDF, 2026-12-06); old URL kept in notes |
| 153 | UNMISS              | Digital Library file URL replaced by documents.un.org symbol URL (verified PDF, 2026-12-06); old URL kept in notes |
| 154 | UNMOGIP             | Digital Library file URL replaced by documents.un.org symbol URL (verified PDF, 2026-12-06); old URL kept in notes |
| 155 | UNOAU               | Digital Library file URL replaced by documents.un.org symbol URL (verified PDF, 2026-12-06); old URL kept in notes |
| 156 | UNOCA               | Digital Library file URL replaced by documents.un.org symbol URL (verified PDF, 2026-12-06); old URL kept in notes |
| 158 | UNOMS               | Digital Library file URL replaced by documents.un.org symbol URL (verified PDF, 2026-12-06); old URL kept in notes |
| 160 | UNOP                | Digital Library file URL replaced by documents.un.org symbol URL (verified PDF, 2026-12-06); old URL kept in notes |
| 163 | UNOWAS              | Digital Library file URL replaced by documents.un.org symbol URL (verified PDF, 2026-12-06); old URL kept in notes |
| 166 | UNSCO               | Digital Library file URL replaced by documents.un.org symbol URL (verified PDF, 2026-12-06); old URL kept in notes |
| 167 | UNSCOL              | Digital Library file URL replaced by documents.un.org symbol URL (verified PDF, 2026-12-06); old URL kept in notes |
| 168 | UNSMIL              | Digital Library file URL replaced by documents.un.org symbol URL (verified PDF, 2026-12-06); old URL kept in notes |
| 171 | UNTC                | Digital Library file URL replaced by documents.un.org symbol URL (verified PDF, 2026-12-06); old URL kept in notes |
| 172 | UNTMIS              | Digital Library file URL replaced by documents.un.org symbol URL (verified PDF, 2026-12-06); old URL kept in notes |
| 173 | UNTSO               | Digital Library file URL replaced by documents.un.org symbol URL (verified PDF, 2026-12-06); old URL kept in notes |
| 174 | UNU Council         | Digital Library file URL replaced by documents.un.org symbol URL (verified PDF, 2026-12-06); old URL kept in notes |
| 175 | UNVMC               | Digital Library file URL replaced by documents.un.org symbol URL (verified PDF, 2026-12-06); old URL kept in notes |
| 176 | WFP EB              | Digital Library file URL replaced by documents.un.org symbol URL (verified PDF, 2026-12-06); old URL kept in notes |

### Publisher

| Row | Entity        | Change                                                                                                 |
| --- | ------------- | ------------------------------------------------------------------------------------------------------ |
| 90  | ISAR          | 'UNCTAD / UN ODS' -> 'UNCTAD' (ODS is the host, not the publisher)                                     |
| 92  | JIU           | 'UN ODS' -> 'Joint Inspection Unit (GAOR Suppl. 34)' (ODS is the host, not the publisher)              |
| 93  | MINURSO       | 'UN ODS' -> 'United Nations Secretariat (Secretary-General)' (ODS is the host, not the publisher)      |
| 94  | MINUSCA       | 'UN ODS' -> 'United Nations Secretariat (Secretary-General)' (ODS is the host, not the publisher)      |
| 95  | MONUSCO       | 'UN ODS' -> 'United Nations Secretariat (Secretary-General)' (ODS is the host, not the publisher)      |
| 97  | NGO Committee | 'UN ODS' -> 'United Nations (ECOSOC)' (ODS is the host, not the publisher)                             |
| 98  | OAJ           | 'UN ODS' -> 'United Nations Secretariat (Secretary-General)' (ODS is the host, not the publisher)      |
| 103 | OIOS          | 'OIOS / UN ODS' -> 'OIOS' (ODS is the host, not the publisher)                                         |
| 107 | OSASG-Cyprus  | 'UN ODS' -> 'United Nations Secretariat (Secretary-General)' (ODS is the host, not the publisher)      |
| 108 | OSC-SEA       | 'UN ODS' -> 'United Nations Secretariat (Secretary-General)' (ODS is the host, not the publisher)      |
| 113 | PBC           | 'UN ODS' -> 'Peacebuilding Commission' (ODS is the host, not the publisher)                            |
| 114 | PBPSO         | 'UN ODS' -> 'United Nations Secretariat (Secretary-General)' (ODS is the host, not the publisher)      |
| 115 | PFII          | 'UN ODS' -> 'United Nations (ECOSOC)' (ODS is the host, not the publisher)                             |
| 116 | SASG-PGRP     | 'UN ODS' -> 'United Nations Secretariat (Secretary-General)' (ODS is the host, not the publisher)      |
| 118 | SESG-GL       | 'UN ODS' -> 'United Nations Secretariat (Secretary-General)' (ODS is the host, not the publisher)      |
| 120 | SRSG-SVC      | 'UN ODS' -> 'United Nations Secretariat (Secretary-General)' (ODS is the host, not the publisher)      |
| 121 | SRSG-VAC      | 'UN ODS' -> 'SRSG on Violence against Children (to HRC)' (ODS is the host, not the publisher)          |
| 122 | StatCom       | 'UN ODS' -> 'United Nations (ECOSOC)' (ODS is the host, not the publisher)                             |
| 124 | TDB           | 'UN ODS' -> 'UNCTAD Trade and Development Board (GAOR Suppl. 15)' (ODS is the host, not the publisher) |
| 126 | UN            | 'UN ODS' -> 'United Nations Secretariat (Secretary-General)' (ODS is the host, not the publisher)      |
| 128 | UN Youth      | 'UN ODS' -> 'United Nations Secretariat (Secretary-General)' (ODS is the host, not the publisher)      |
| 129 | UN-GGIM       | 'UN ODS' -> 'United Nations (ECOSOC)' (ODS is the host, not the publisher)                             |
| 133 | UNAMA         | 'UN ODS' -> 'United Nations Secretariat (Secretary-General)' (ODS is the host, not the publisher)      |

### Notes

| Row | Entity           | Change                                        |
| --- | ---------------- | --------------------------------------------- |
| 6   | OHCHR            | added verified chapter PDF                    |
| 78  | ICAO             | PDF now 403 to bots                           |
| 86  | IMF              | added FY2026 candidate; period choice flagged |
| 177 | WORLD BANK GROUP | PDF now 403 to bots                           |

## Round 3 (2026-12-06): reports of the 2025 results import

PDF downloaded and its sha256 recorded (sources-r3 of the extraction notes).

| Entity  | Change                                                                      |
| ------- | --------------------------------------------------------------------------- |
| WFP     | URL added: docs.wfp.org serves the PDF inline (executive board site is 403) |
| ICAO    | PDF reachable again (same file as the URL in the row)                       |
| OPCW    | 2024 report C-30/4 replaced by the adopted 2025 report C-31/4; pdf_2025     |
| UNITAID | KPI report UNITAID/EB46/2025/5 replaced by UNITAID/EB50/2026/5 (2025 KPIs)  |

## Open decisions (not changed)

- Period rule for non-calendar years. Agents disagree: IMF and WBG use the report that ends in 2025; ICJ, IRMCT, UN Youth, ESCAP use the report that starts in 2025; DESA uses Sep 2024-Aug 2025. Rows: 58, 68, 80, 86, 88, 89, 128, 177.
- Status pdf_2025 although notes say "no standalone/own report": 37 SRSG-CAAC, 41 WIPO, 65 ECE, 69 ESCWA, 98 OAJ, 127 UN Tourism, 134 UNCCD. These are the entity's main reporting documents, so I kept pdf_2025.
- Status pdf_2025 with empty URL (unverified candidate only): 5, 8, 16, 18, 34, 39.
