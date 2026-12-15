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
  /** Secretariat department or office (under "UN Secretariat"; the data
   * file may still name "Peacekeeping Operations", which is part of the
   * UN Secretariat card: see cardOf). */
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
  /** Id of the sentence each card (or body) shows first. */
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

export type Attribution = "direct" | "supported" | "joint" | "collective";
export type ResultLevel = "activity" | "output" | "outcome" | "impact";

/** One result from an organization's 2025 annual report
 * (data/system-results-2025.json, scripts/prepare-system-results-2025.mjs):
 * a plain statement with the verbatim quote and where it comes from: a PDF
 * page, or (web reports, no PDF) a web page and a text fragment. */
export type ExtractedResult = {
  id: string;
  /** Organization card of this site. */
  code: string;
  /** 1 = the organization's most important result (editorial). */
  rank: number;
  /** The report: the PDF (#page= works on it unless pageLink is false),
   * or the start page of a web report. */
  reportUrl: string;
  /** PDF results: 1-based PDF page index. */
  page?: number;
  /** false: the report URL does not open at #page=N (IMO's Adobe online
   * edition, UNEP's download-only server), so the page shows the number
   * without a link. */
  pageLink?: false;
  /** Web results: the web page of the quote. */
  sourceUrl?: string;
  /** Web results: percent-encoded text fragment ("start" or "start,end")
   * that finds the quote on sourceUrl (#:~:text=). */
  textFragment?: string;
  /** Web results: short title of sourceUrl, shown in place of "p. N". */
  sourceTitle?: string;
  quote: string;
  statement: string;
  /** The statement with words removed (the organization as subject, the
   * plain "in 2025"); proven by scripts/lib/headlines.mjs (Tier 1). Absent
   * when no word can go: the page then shows the statement. */
  headline?: string;
  level: ResultLevel;
  attribution: Attribution;
  partners?: string[];
  /** Period of the figure when it is not 2025 ("2024–25"); else null. */
  periodLabel: string | null;
  flags: string[];
  metrics: unknown[];
  confidence: "high" | "medium" | "low";
  sdgs: number[];
  reviewed: boolean;
  /** PDF results: sha256 of the PDF at `reportUrl`
   * (sources[].report.pdfSha256), added by withPdfSha256 for the Sources
   * overlay. */
  pdfSha256?: string;
};

export type ExtractedResults = { results: ExtractedResult[] };

/** The sources block of data/system-results-2025.json (one per report). */
export type ExtractedSource = {
  code: string;
  file: string;
  sha256: string;
  /** PDF reports: pdfSha256; web reports: webPages (no PDF). */
  report: {
    url: string;
    /** The report's own title (Organizations panel). */
    title?: string;
    pdfSha256?: string;
    webPages?: { page: number; url: string; sha256: string }[];
    symbol?: string | null;
  };
};

/** Where a result comes from: a PDF page or a web text fragment. */
export type ResultCitation =
  | {
      kind: "pdf";
      /** The PDF at the page, or null when the URL cannot open at a page. */
      href: string | null;
      /** "p. 12" */
      label: string;
      /** Sources overlay: PDF URL, page and the PDF's sha256. */
      from: string;
    }
  | {
      kind: "web";
      /** The web page, scrolled to the quote (#:~:text=). */
      href: string;
      /** The web page's short title. */
      label: string;
      /** Sources overlay: web page URL and text fragment. */
      from: string;
    };

const isWeb = (result: ExtractedResult) =>
  result.sourceUrl !== undefined || result.textFragment !== undefined;

/** Each PDF result with the sha256 of its PDF, by report URL; web results
 * as they are. Throws when a PDF result's PDF has no sha256, or a web
 * result lacks sourceUrl or textFragment. */
export function withPdfSha256(
  results: readonly ExtractedResult[],
  sources: readonly ExtractedSource[],
): ExtractedResult[] {
  const digests = new Map(
    sources.map((source) => [source.report.url, source.report.pdfSha256]),
  );
  return results.map((result) => {
    if (isWeb(result)) {
      if (!result.sourceUrl || !result.textFragment || !result.sourceTitle)
        throw new Error(
          `system-results-2025: web result ${result.id} needs sourceUrl, textFragment and sourceTitle`,
        );
      return result;
    }
    const pdfSha256 = digests.get(result.reportUrl);
    if (!pdfSha256)
      throw new Error(
        `system-results-2025: no sources[].report.pdfSha256 for ${result.id} (${result.reportUrl})`,
      );
    return { ...result, pdfSha256 };
  });
}

/** Link, label and Sources overlay citation of a result. PDF results need
 * a page and pdfSha256 (see withPdfSha256); web results need sourceUrl,
 * textFragment and sourceTitle. Anything else throws. */
export function resultCitation(result: ExtractedResult): ResultCitation {
  if (isWeb(result)) {
    const { sourceUrl, textFragment, sourceTitle } = result;
    if (!sourceUrl || !textFragment || !sourceTitle)
      throw new Error(
        `${result.id}: web result needs sourceUrl, textFragment and sourceTitle`,
      );
    return {
      kind: "web",
      href: `${sourceUrl}#:~:text=${textFragment}`,
      label: sourceTitle,
      from: `${sourceUrl} · web page “${sourceTitle}” · text fragment ${textFragment}`,
    };
  }
  const { page } = result;
  if (!Number.isInteger(page) || page === undefined || page < 1)
    throw new Error(`${result.id}: no PDF page and no web source`);
  if (!result.pdfSha256)
    throw new Error(`${result.id}: no pdfSha256 (see withPdfSha256)`);
  return {
    kind: "pdf",
    href: result.pageLink === false ? null : `${result.reportUrl}#page=${page}`,
    label: `p. ${page}`,
    from: `${result.reportUrl} · PDF p. ${page} · sha256 ${result.pdfSha256}`,
  };
}

/** Citation of a result for the Sources overlay: PDF page and sha256, or
 * web page and text fragment. */
export function resultPageFrom(result: ExtractedResult) {
  return resultCitation(result).from;
}

/** What the Organizations page shows of an organization's results. */
export type OrgResults = {
  code: string;
  highlights2024: Highlight[];
  /** The sentence the card shows (hand-picked or by rule); null when the
   * organization has no highlights. */
  lead: Highlight | null;
  /** Verified report links of the Secretariat departments that have
   * highlights (UN Secretariat), with the report's own title and its row
   * in annual-reports-2025.json. (The "Annual report" button is on the
   * organization: data/system-entities.json → entities[].annualReport.) */
  departmentReports: {
    department: string;
    url: string;
    title: string;
    acronym: string;
  }[];
  /** Only reviewed results. */
  results2025: ExtractedResult[];
};

/** The organization without its 2025 results and 2024 highlights: only
 * the report links stay (the "No results" version of the Organizations
 * page, and the only data the public profile sends to the browser). */
export function withoutResults(org: OrgResults): OrgResults {
  return { ...org, highlights2024: [], lead: null, results2025: [] };
}

/** The scope of the Organizations page (data/system-entities.json):
 * the card codes, the CEB rows that are part of a card (UNODC and
 * Peacekeeping Operations: UN Secretariat) and the organizations that
 * left the page (not on the Mandates list). */
export type CardScope = {
  cards: readonly string[];
  mergedInto: Readonly<Record<string, string>>;
  removed: readonly { code: string }[];
};

/** The card of an organization code of the data files: the card itself,
 * the card it is part of, or null for an organization that left the
 * page (its results are not shown). Throws on any other code. */
export function cardOf(
  scope: CardScope,
  code: string,
  where: string,
): string | null {
  if (scope.cards.includes(code)) return code;
  const target = scope.mergedInto[code];
  if (target) {
    if (!scope.cards.includes(target))
      throw new Error(`${where}: ${code} is part of unknown card ${target}`);
    return target;
  }
  if (scope.removed.some((row) => row.code === code)) return null;
  throw new Error(`${where}: unknown card ${code}`);
}

/** Joins the data files by card code. Highlights and results of an
 * organization that is part of a card move to that card; those of an
 * organization that left the page are left out. Throws when a highlight
 * or result points to an unknown card or report row. */
export function joinSystemResults({
  scope,
  impacts,
  reports,
  extracted,
}: {
  scope: CardScope;
  impacts: Pick<UnImpacts, "records" | "leads">;
  reports: Pick<AnnualReports, "reports">;
  extracted: ExtractedResults;
}): OrgResults[] {
  const byAcronym = new Map(reports.reports.map((row) => [row.acronym, row]));
  const ids = new Set(impacts.records.map((record) => record.id));
  const records: Highlight[] = [];
  for (const record of impacts.records) {
    if (!byAcronym.has(record.report))
      throw new Error(`Highlight ${record.id}: no report row ${record.report}`);
    if (record.code === null) continue;
    const card = cardOf(scope, record.code, `Highlight ${record.id}`);
    if (card) records.push({ ...record, code: card });
  }
  for (const id of impacts.leads)
    if (!ids.has(id)) throw new Error(`Lead id ${id} is not a highlight`);
  const leads = new Set(impacts.leads);
  const results: ExtractedResult[] = [];
  for (const result of extracted.results) {
    const card = cardOf(scope, result.code, `Result ${result.id}`);
    if (card !== null && card !== result.code)
      throw new Error(
        `Result ${result.id}: ${result.code} is part of ${card}; give the result that code`,
      );
    if (card) results.push(result);
  }

  return scope.cards.map((code) => {
    // The card's own report: its department reports are listed apart.
    const ownReport =
      reports.reports.find((row) => row.code === code)?.acronym ?? code;
    const highlights2024 = records.filter((record) => record.code === code);
    const departmentReports = new Map<
      string,
      { url: string; title: string; acronym: string }
    >();
    for (const record of highlights2024) {
      if (!record.department || record.report === ownReport) continue;
      const row = byAcronym.get(record.report);
      if (!row?.url) continue;
      if (!row.title)
        throw new Error(`Report row ${row.acronym} has a URL but no title`);
      departmentReports.set(record.department, {
        url: row.url,
        title: row.title,
        acronym: row.acronym,
      });
    }
    return {
      code,
      highlights2024,
      lead: highlights2024.find((record) => leads.has(record.id)) ?? null,
      departmentReports: [...departmentReports].map(([department, row]) => ({
        department,
        ...row,
      })),
      results2025: results
        .filter((result) => result.code === code && result.reviewed)
        .sort((a, b) => a.rank - b.rank),
    };
  });
}

/** Small label of a result that the organization did not achieve alone;
 * none for direct results. */
export const attributionLabels: Record<Attribution, string | null> = {
  direct: null,
  supported: "With partners",
  joint: "With partners",
  collective: "Collective",
};

/** Results for a card, best first: direct before others, outcome and
 * impact before output and activity, 2025-only before other periods, then
 * the organization's own rank. */
export function cardResults(results: readonly ExtractedResult[], count = 2) {
  const score = (result: ExtractedResult) =>
    (result.attribution === "direct" ? 0 : 4) +
    (result.level === "outcome" || result.level === "impact" ? 0 : 2) +
    (result.periodLabel ? 1 : 0);
  return [...results]
    .sort((a, b) => score(a) - score(b) || a.rank - b.rank)
    .slice(0, count);
}

/** Label of one 2024 sentence. Never say 2025 here. */
export const highlightLabel = "2024 highlight";

/** Credit of the 2024 highlights (data/un-impacts-2024.json). */
export type HighlightsSource = {
  attribution: string;
  site: string;
  /** The source file at its revision. */
  url: string;
};
