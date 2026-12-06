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
};

/** Number of rows in the reviewed CSV: 169 UN System Chart entities and
 * 9 more (Results entities not in the chart, and Spotlight Initiative). */
export const expectedRows = 178;
