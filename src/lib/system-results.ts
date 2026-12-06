/* UN System results: types, join and labels. Pure (no data imports), so
 * that node --test can check it; src/lib/system-results-data.ts feeds it
 * the committed data files. */

/** One sentence of data/un-impacts-2024.json (scripts/prepare-un-impacts.mjs). */
export type Highlight = {
  id: number;
  /** Name as in the source (e.g. "OCHA", "UN Women"). */
  entity: string;
  /** Organization card of this site; null: no card ("Other UN bodies"). */
  code: string | null;
  /** Secretariat department or office (under "UN Secretariat" or
   * "Peacekeeping Operations"). */
  department?: string;
  /** Acronym of the annual-report row that belongs to the sentence. */
  report: string;
  /** Start of the sentence that names the organization. */
  highlight: string;
  text: string;
  searchText: string;
};

export type UnImpacts = {
  site: string;
  compiledBy: string;
  attribution: string;
  method: string;
  licence: string;
  reportYear: number;
  source: {
    repository: string;
    file: string;
    revision: string;
    url: string;
    sha256: string;
  };
  /** Ids of the highlights strip, in order (hand-picked). */
  strip: number[];
  /** Id of the sentence each card (or body) shows; never in the strip. */
  leads: number[];
  records: Highlight[];
};

export type ReportStatus =
  "pdf_2025" | "landing_2025" | "not_yet_2025" | "no_own_report" | "not_found";
export type UrlKind = "pdf" | "undocs" | "landing";
export type DocType =
  | "annual_report"
  | "executive_board_report"
  | "biennial_report"
  | "sg_report"
  | "session_report"
  | "budget_performance_report"
  | "programme_budget_section"
  | "other";

/** One row of data/annual-reports-2025.json (scripts/prepare-annual-reports.mjs). */
export type AnnualReport = {
  acronym: string;
  /** Organization card of this site, or null. */
  code: string | null;
  name: string;
  status: ReportStatus;
  title: string | null;
  /** Short period label (scripts/lib/annual-report-map.mjs). */
  period: string | null;
  /** True when the document covers calendar 2025 (or a fiscal year that
   * ends in December 2025). */
  covers2025: boolean;
  /** Why the row's URL is not shown, when the review doubts it. */
  withheld?: string;
  /** Only verified URLs; null when none was verified. */
  url: string | null;
  urlKind: UrlKind | null;
  docType: DocType | null;
  publisher: string | null;
  checkedOn: string;
};

export type AnnualReports = {
  reportYear: number;
  method: string;
  source: { file: string; review: string; sha256: string };
  reports: AnnualReport[];
};

/** Slot for the later extraction of results from each 2025 annual report
 * (data/system-results-2025.json): each result with the page and the quote
 * it comes from. The page shows them in the profile once there are any. */
export type ExtractedResult = {
  id: string;
  /** Organization card of this site. */
  code: string;
  reportUrl: string;
  page: number;
  quote: string;
  text: string;
  value?: number;
  unit?: string;
  period: string;
  level: "output" | "outcome";
  goals?: number[];
  reviewed: boolean;
};

export type ExtractedResults = { results: ExtractedResult[] };

/** Everything the results page shows for one organization card. */
export type EntityResults = {
  code: string;
  report: AnnualReport;
  highlights2024: Highlight[];
  /** The sentence the card shows (never one of the strip); null when all
   * its sentences are in the strip. */
  lead: Highlight | null;
  /** Own reports of the departments that have highlights (UN Secretariat,
   * Peacekeeping Operations), in highlight order. */
  departmentReports: AnnualReport[];
  /** Only reviewed results. */
  results2025: ExtractedResult[];
};

/** A body without an organization card ("Other UN bodies"). */
export type OtherBody = {
  report: AnnualReport;
  highlights2024: Highlight[];
  /** Card that shows this body's highlights (Secretariat departments). */
  shownUnder: string | null;
};

export type SystemResults = {
  /** The highlights strip, in order. */
  strip: Highlight[];
  entities: EntityResults[];
  otherBodies: OtherBody[];
};

/** Joins the data files by card code. Throws when a card has no report row
 * or a highlight or result points to an unknown card or row. */
export function joinSystemResults({
  cards,
  impacts,
  reports,
  extracted,
}: {
  cards: readonly string[];
  impacts: Pick<UnImpacts, "records" | "strip" | "leads">;
  reports: Pick<AnnualReports, "reports">;
  extracted: ExtractedResults;
}): SystemResults {
  const known = new Set(cards);
  const byAcronym = new Map(reports.reports.map((row) => [row.acronym, row]));
  for (const record of impacts.records) {
    if (record.code !== null && !known.has(record.code))
      throw new Error(`Highlight ${record.id}: unknown card ${record.code}`);
    if (!byAcronym.has(record.report))
      throw new Error(`Highlight ${record.id}: no report row ${record.report}`);
  }
  const byId = new Map(impacts.records.map((record) => [record.id, record]));
  const strip = impacts.strip.map((id) => {
    const record = byId.get(id);
    if (!record) throw new Error(`Strip id ${id} is not a highlight`);
    return record;
  });
  const leads = new Set(impacts.leads);
  for (const id of leads) {
    if (!byId.has(id)) throw new Error(`Lead id ${id} is not a highlight`);
    if (impacts.strip.includes(id))
      throw new Error(`Lead id ${id} is also in the strip`);
  }
  for (const result of extracted.results)
    if (!known.has(result.code))
      throw new Error(`Result ${result.id}: unknown card ${result.code}`);

  const entities = cards.map((code) => {
    const report = reports.reports.find((row) => row.code === code);
    if (!report) throw new Error(`No annual-report row for ${code}`);
    const highlights2024 = impacts.records.filter(
      (record) => record.code === code,
    );
    const departments = [
      ...new Set(
        highlights2024
          .filter((record) => record.department)
          .map((record) => record.report),
      ),
    ];
    return {
      code,
      report,
      highlights2024,
      lead: highlights2024.find((record) => leads.has(record.id)) ?? null,
      departmentReports: departments
        .filter((acronym) => acronym !== report.acronym)
        .map((acronym) => byAcronym.get(acronym) as AnnualReport),
      results2025: extracted.results.filter(
        (result) => result.code === code && result.reviewed,
      ),
    };
  });

  const shownUnder = new Map(
    impacts.records
      .filter((record) => record.department && record.code)
      .map((record) => [record.report, record.code as string]),
  );
  const otherBodies = reports.reports
    .filter((row) => row.code === null)
    .map((report) => ({
      report,
      highlights2024: impacts.records.filter(
        (record) => record.code === null && record.report === report.acronym,
      ),
      shownUnder: shownUnder.get(report.acronym) ?? null,
    }));
  return { strip, entities, otherBodies };
}

/* Labels ------------------------------------------------------------ */

/** Label of every 2024 highlight. Never say 2025 here. */
export const highlightsLabel = "From 2024 annual reports, compiled by hand";
/** Label of one 2024 sentence on a card. */
export const highlightLabel = "2024 highlight";
export const highlightsNote =
  "From the 2024 annual reports. No page reference per sentence.";

export const docTypeLabels: Record<DocType, string> = {
  annual_report: "Annual report",
  executive_board_report: "Report to the governing board",
  biennial_report: "Two-year report",
  sg_report: "Report of the Secretary-General",
  session_report: "Session report",
  budget_performance_report: "Budget performance report",
  programme_budget_section: "Programme budget section",
  other: "Report",
};

export const urlKindLabels: Record<UrlKind, string> = {
  pdf: "PDF",
  undocs: "UN document (PDF)",
  landing: "Web page",
};

/** True when the row links a verified own report that covers 2025. */
export const hasReport2025 = (report: AnnualReport) =>
  (report.status === "pdf_2025" || report.status === "landing_2025") &&
  report.covers2025 &&
  report.url !== null;

/** True when the row names a document (linked or not). */
export const namesDocument = (report: AnnualReport) =>
  Boolean(report.title || report.url);

/** "2026-12-06" → "6 Dec 2026". */
export function checkedDate(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

/** What the page says about a report row: a heading, the document (linked
 * only when its URL was verified) with its period and kind, and a plain
 * note. "Report for 2025" only when the period is calendar 2025. */
export function describeReport(report: AnnualReport) {
  const checked = `checked ${checkedDate(report.checkedOn)}`;
  const document = namesDocument(report)
    ? {
        title: report.title ?? "Web page",
        url: report.url,
        details: [
          report.period,
          report.docType ? docTypeLabels[report.docType] : null,
          report.urlKind ? urlKindLabels[report.urlKind] : null,
        ].filter((item): item is string => Boolean(item)),
      }
    : null;
  switch (report.status) {
    case "pdf_2025":
    case "landing_2025":
      return {
        heading: report.covers2025 ? "Report for 2025" : "Latest report",
        document,
        note: report.url ? null : `Link not yet verified (${checked}).`,
      };
    case "not_yet_2025":
      return {
        heading: "Latest report",
        document,
        note: `No report for 2025 yet (${checked}).`,
      };
    case "no_own_report":
      return {
        heading: document ? "Closest document" : "No verified report",
        document,
        note: document
          ? "No own annual report."
          : `No own annual report and no verified report (${checked}).`,
      };
    case "not_found":
      return {
        heading: "No verified report",
        document: null,
        note: `No annual report found (${checked}).`,
      };
  }
}
