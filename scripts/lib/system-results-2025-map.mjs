// Used by scripts/prepare-system-results-2025.mjs and its tests.

/** Extraction file entity code (UN System Chart acronym) → organization
 * card code of this site, where the two differ. Every other code must be
 * a card code; anything else throws. */
export const cardCodes = {
  UN: "UN Secretariat",
  "UN-Women": "UN Women",
};

/* The period a result's figure covers, when it is not the 2025 reporting
 * year (flags period_differs_from_2025 or cumulative_multi_year): the
 * first metric period that is not "2025", else the report's own period
 * ("report:" keys). Value: a short label for the page, or null for a
 * period the report does not state (the page then says "Several years"
 * for cumulative figures, else "Not only 2025"). An unmapped period
 * throws, so new files get a reviewed label. */
export const periodLabels = {
  "1 Apr 2025-31 Mar 2026": "Apr 2025 – Mar 2026",
  "1 Aug 2025-31 Jul 2026": "Aug 2025 – Jul 2026",
  "1 Jul 2025-30 Jun 2026": "Jul 2025 – Jun 2026",
  "fiscal year 2025 (to June 2025)": "Jul 2024 – Jun 2025",
  "Oct 2024-Sep 2025": "Oct 2024 – Sep 2025",
  "Nov 2024-May 2026": "Nov 2024 – May 2026",
  "Mar 2022-Dec 2025": "2022–25",
  "2016-2025": "2016–25",
  "2020-2025": "2020–25",
  "2022-2025": "2022–25",
  "2022-2025 (para. 3 says 2025)": "2022–25",
  "2025 (Table 4 labels it 2022-2025)": "2022–25",
  "GPW 13 (2019-2025)": "2019–25",
  "projects closed 2022-2024 (results published 2025)": "2022–24",
  "2024-2025": "2024–25",
  "2024-2025 (to Oct 2025)": "2024–25",
  "2025-2026": "2025–26",
  2024: "2024",
  "2024 (biennial data, State of School Feeding Worldwide 2024)": "2024",
  "2024 (COP29)": "2024",
  2026: "2026",
  "Mar 2026": "Mar 2026",
  "since 2008": "Since 2008",
  "March 2025 to report cut-off date": "Since Mar 2025",
  "the last year (to mid-2026)": "Year to mid-2026",
  "since 2019": "Since 2019",
  "since 2021": "Since 2021",
  "since 2022": "Since 2022",
  "not stated (Climate Promise since 2019)": "Since 2019",
  "as at Dec 2024": "To Dec 2024",
  "as at 2025": "To 2025",
  "as at report date (2025)": "To 2025",
  "cumulative to 2025": "To 2025",
  "as at 31 Dec 2025": "To Dec 2025",
  "as at end 2025": "To end of 2025",
  "by end of 2025": "To end of 2025",
  "end of 2025": "To end of 2025",
  "not stated (as at Oct 2025)": "To Oct 2025",
  "by early 2026": "To early 2026",
  "as at March 2026": "To Mar 2026",
  "as of Mar 2026": "To Mar 2026",
  "as at 31 Mar 2026": "To Mar 2026",
  "as at 31 May 2026": "To May 2026",
  "as at 30 Jun 2026": "To Jun 2026",
  "as at 31 July 2026": "To Jul 2026",
  "as at 2026": "To 2026",
  "as at end of 2024-2025 biennium (date not stated)": "To end of 2025",
  "current (2026)": "To 2026",
  "not stated": null,
  "to date": null,
  "cumulative to date": null,
  "since start": null,
  "programme period": null,
  "programme to date": null,
  "project period": null,
  "project lifetime (not stated)": null,
  "latest year per scale-up dashboard (report dated June 2026)": null,
  "the last year (report dated June 2026)": null,
  "latest KPI year (report dated June 2026; not calendar 2025)": null,
  "report:1 April 2025 to 31 March 2026": "Apr 2025 – Mar 2026",
  "report:2024-2025 biennium": "2024–25",
  "report:2024-2025 biennium (document dated 7 October 2025)": "2024–25",
  "report:2024–2025": "2024–25",
  "report:2025–2026 biennium (status as at end of May 2026, some later)":
    "2025–26",
};

/** Organizations whose report URL does not open at a page with #page=N,
 * so the site shows the page number without a link. Value: why. */
export const noPageLinks = {
  IMO: "The report is the PDF of an Adobe InDesign online edition (indd.adobe.com), which does not open at #page=N.",
  UNEP: "wedocs.unep.org serves the PDF with Content-Disposition: attachment (checked 2026-12-06), so the browser downloads it and #page=N is lost.",
};

/** Short titles of the web pages of web reports (no PDF), by URL: the
 * locator a web result shows in place of "p. N" (the page's <title>
 * without the report name). A web result whose page is not here throws. */
export const webPageTitles = {
  "https://www.paho.org/pub/en/annual-report-2025/": "PAHO Annual Report 2025",
  "https://www.paho.org/pub/en/annual-report-2025/directors-message.html":
    "Director’s message",
  "https://www.paho.org/pub/en/annual-report-2025/paho-in-action.html":
    "PAHO in action",
  "https://www.paho.org/pub/en/annual-report-2025/health-security.html":
    "Health security",
  "https://www.paho.org/pub/en/annual-report-2025/flagship-initiatives.html":
    "Flagship initiatives",
  "https://www.paho.org/pub/en/annual-report-2025/achievements.html":
    "Achievements",
  "https://www.paho.org/pub/en/annual-report-2025/paho-forward.html":
    "PAHO Forward",
  "https://www.paho.org/pub/en/annual-report-2025/elimination-timeline.html":
    "Disease elimination timeline",
};

export const attributions = ["direct", "supported", "joint", "collective"];
export const levels = ["activity", "output", "outcome", "impact"];
