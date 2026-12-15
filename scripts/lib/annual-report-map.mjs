// Used by scripts/prepare-annual-reports.mjs and its tests.

/** Allowed values of the reviewed CSV (data/sources/annual-report-links-2025.csv). */
export const statuses = [
  "pdf_2025",
  "landing_2025",
  "not_yet_2025",
  "no_own_report",
  "not_found",
];
/** "" = the row names no document. */
export const docTypes = [
  "annual_report",
  "executive_board_report",
  "biennial_report",
  "sg_report",
  "session_report",
  "budget_performance_report",
  "programme_budget_section",
  "other",
  "",
];
/** pdf: direct PDF; undocs: documents.un.org; landing: web page. */
export const urlKinds = ["pdf", "undocs", "landing", ""];

/** CSV acronym (UN System Chart) → organization card code of this site,
 * where the two differ. Every other acronym that equals a card code maps
 * to that card; the rest have no card ("Other UN bodies"). */
export const cardCodes = {
  UN: "UN Secretariat",
  DPO: "Peacekeeping Operations",
  "UN-Women": "UN Women",
  "WORLD BANK GROUP": "World Bank",
};

/** Number of rows in the reviewed CSV: 169 UN System Chart entities and
 * 9 more (Results entities not in the chart, and Spotlight Initiative). */
export const expectedRows = 178;

/** Rows whose URL the page must not link, with the reason. The row then
 * shows "no verified report". */
export const withheld = {
  DPO: "The PDF is on the UNSCO site and is only believed to be the UNMAS Annual Report 2025.",
};

/* Every period text of the reviewed CSV → [label for the page, whether
 * the document covers calendar 2025 (or a fiscal year that ends in
 * December 2025)]. Only then does the page say "Report for 2025"; else
 * "Latest report" and the label. An unmapped period throws. */
const y = (label) => [label, true];
const n = (label) => [label, false];
export const periods = {
  2025: y("2025"),
  "Calendar 2025": y("2025"),
  "calendar 2025": y("2025"),
  "Jan-Dec 2025": y("2025"),
  "financial year 2025": y("2025"),
  "Calendar 2025 (19th session)": y("2025"),
  "Calendar 2025 (issued 16 Feb 2026)": y("2025"),
  "Calendar 2025 (work in 2025, programme 2026)": y("2025"),
  "calendar 2025 (77th-78th sessions)": y("2025"),
  "calendar 2025 incidents": y("2025"),
  "Activities in calendar 2025 (plus 2026-27 programme)": y("2025"),
  "2025 (issued 2026)": y("2025"),
  "2025 (plus cumulative 2022-2025)": y("2025"),
  "2025 (with 2024-2025 biennium data)": y("2025"),
  "programme performance 2025": y("2025"),
  "Includes programme performance in 2025": y("2025"),
  // The review did not read the period from these PDFs.
  "Calendar 2025 (annual series; period not read from PDF)": n(
    "Annual series, issued 2026",
  ),
  "2025 (annual series; issued 23 Jul 2026; period not read from PDF)": n(
    "Annual series, issued Jul 2026",
  ),
  "2025 (issued 24 Dec 2025)": n("2025, issued Dec 2025"),
  "2025 and early 2026": n("2025 and early 2026"),
  2024: n("2024"),
  "Calendar 2024": n("2024"),
  "2024-2025": n("2024–25"),
  "2024-2025 biennium": n("2024–25 biennium"),
  "2024-25 biennium": n("2024–25 biennium"),
  "biennium 2024-2025": n("2024–25 biennium"),
  "Biennium 2024-2025, to ~Oct 2025 (dated 7 Oct 2025)": n(
    "2024–25 biennium, to Oct 2025",
  ),
  "biennium 2023-2024": n("2023–24 biennium"),
  "2025-2026": n("2025–26"),
  "2025-2026 biennium (note dated 10 Aug 2026)": n("2025–26 biennium"),
  "2025-26 reporting year (report to GA 81st session)": n(
    "2025–26 reporting year",
  ),
  "four-year cycle to 2024": n("Four years to 2024"),
  "Oct 2022 - Dec 2025 (some language versions say to Mar 2026)": n(
    "Oct 2022 – Dec 2025",
  ),
  "Results to end-2024 (presented June 2025)": n("Results to end of 2024"),
  "FY 1 Jul 2024 - 30 Jun 2025": n("Jul 2024 – Jun 2025"),
  "FY 1 Jul 2024-30 Jun 2025": n("Jul 2024 – Jun 2025"),
  "FY2025: 1 Jul 2024 - 30 Jun 2025": n("Jul 2024 – Jun 2025"),
  "FY2025 (1 May 2024-30 Apr 2025)": n("May 2024 – Apr 2025"),
  "Sep 2024-Aug 2025 (GA 79th session)": n("Sep 2024 – Aug 2025"),
  "Mar 2025-Feb 2026": n("Mar 2025 – Feb 2026"),
  "1 Feb 2025-31 Jan 2026": n("Feb 2025 – Jan 2026"),
  "1 Apr 2025-31 Mar 2026": n("Apr 2025 – Mar 2026"),
  "26 Apr 2025-24 Apr 2026": n("Apr 2025 – Apr 2026"),
  "1 Jun 2025-31 May 2026": n("Jun 2025 – May 2026"),
  "1 Jul 2025-30 Jun 2026": n("Jul 2025 – Jun 2026"),
  "1 Jul 2025-30 Jun 2026 (standard IRMCT cycle; not checked in text)": n(
    "Jul 2025 – Jun 2026",
  ),
  "1 Jul 2025-31 Jan 2026": n("Jul 2025 – Jan 2026"),
  "1 Aug 2025-31 Jul 2026": n("Aug 2025 – Jul 2026"),
  "12 Jun-15 Dec 2025": n("Jun – Dec 2025"),
  "Feb-Jun 2025 (83rd and 84th sessions)": n("Feb – Jun 2025"),
  "21 Feb - 20 Jun 2026": n("Feb – Jun 2026"),
  "Apr-Jul 2026 (quarterly series)": n("Apr – Jul 2026"),
  "Since S/2025/615 (~Sep 2025) to ~Mar 2026": n("Sep 2025 – Mar 2026"),
  "since previous report A/80/359 (Sep 2025) to mid-2026": n(
    "Sep 2025 – mid-2026",
  ),
  "2025 (24th session)": n("2025 session"),
  "2025 (27th session)": n("2025 session"),
  "2025 (28th session)": n("2025 session"),
  "2025 (34th session)": n("2025 session"),
  "2025 (58th session)": n("2025 session"),
  "2025 (63rd session)": n("2025 session"),
  "2025 (65th session)": n("2025 session"),
  "2025 (68th session)": n("2025 session"),
  "2025 (69th session)": n("2025 session"),
  "2025 (76th session)": n("2025 session"),
  "2025 (58th-60th sessions)": n("2025 sessions"),
  "2025 sessions": n("2025 sessions"),
  "2025 sessions (first regular, annual, second regular)": n("2025 sessions"),
  "2025 session (April 2025)": n("Session, Apr 2025"),
  "2025 session (Jul 2025)": n("Session, Jul 2025"),
  "Regular session Jan-Feb 2025": n("Session, Jan – Feb 2025"),
  "Session 4-7 Mar 2025": n("Session, Mar 2025"),
  "Session 21 Apr-2 May 2025": n("Session, Apr – May 2025"),
  "Session 28 Apr - 2 May 2025 (intersessional May 2023 - Apr 2025)": n(
    "Session, Apr – May 2025",
  ),
  "UNFF20, 10 May 2024 and 5-9 May 2025": n("Session, May 2025"),
  "58th session, 7-23 July 2025": n("Session, Jul 2025"),
  "81st session, July 2025": n("Session, Jul 2025"),
  "Session 6-8 Aug 2025": n("Session, Aug 2025"),
  "31st session, Oct 2025": n("Session, Oct 2025"),
  "Session 12-14 Nov 2025": n("Session, Nov 2025"),
  "Session 24-28 Nov 2025": n("Session, Nov 2025"),
  "UNEA-7, 8-12 December 2025": n("Session, Dec 2025"),
  "Issued 24 Mar 2025 (biennial; covers prior period, not 2025)":
    n("Issued Mar 2025"),
  "Periodic SG report, issued 30 Sep 2025": n("Issued Sep 2025"),
  "Semiannual SG report, issued 28 Nov 2025": n("Issued Nov 2025"),
  "Quarterly SG report, issued 11 Dec 2025": n("Issued Dec 2025"),
  "Issued 27 Feb 2026 (quarterly)": n("Issued Feb 2026"),
  "Issued 23 Apr 2026": n("Issued Apr 2026"),
  "Semiannual SG report, issued 30 Jun 2026": n("Issued Jun 2026"),
  "Periodic SG report, issued 10 Aug 2026": n("Issued Aug 2026"),
  "Annual SG report, issued Aug 2026 (approx. mid-2025 to mid-2026)":
    n("Issued Aug 2026"),
  "Quarterly SG report, issued 25 Sep 2026": n("Issued Sep 2026"),
};

/** Review notes in titles, removed by the script. */
export const titleNotes = [
  / \(latest found\)$/,
  / \(no DPO departmental annual report found\)$/,
];

/** No review note may reach the output (titles and period labels). */
export const reviewNote =
  /\((latest found|[^)]*not checked[^)]*|[^)]*not read[^)]*|[^)]*believed[^)]*|[^)]*unverified[^)]*|[^)]*approx[^)]*|[^)]*~[^)]*|no [^)]*found)\)|UNVERIFIED|~/i;
