import { DownloadsButton } from "@/components/site/DownloadsButton";
import {
  downloadFileName,
  downloadSets,
  type DownloadFormat,
  type DownloadSetId,
} from "@/lib/downloads/catalogue";
import manifest from "@/lib/downloads/manifest.json";
import { withBasePath } from "@/lib/paths";
import { SHOW_PREVIEW } from "@/lib/site-variant";

/* Sizes, row counts and the data version come from
 * src/lib/downloads/manifest.json (scripts/write-downloads-manifest.mjs;
 * tests/downloads.test.mjs checks it against the files). The page never
 * builds a file. */
type SetManifest = {
  main: string;
  dataVersion: string;
  rows: Record<string, number>;
  tables: {
    key: string;
    sheet: string;
    description: string;
    jsonOnly?: true;
  }[];
  source: string;
  licence: string;
  notes: string[];
};
const sets = manifest.sets as Record<DownloadSetId, SetManifest>;
const sizes = manifest.files as Record<string, number>;

const n = (value: number) => value.toLocaleString("en-US");

/** What the files hold, in one sentence per set. */
const contents: Record<
  DownloadSetId,
  (rows: Record<string, number>) => string
> = {
  "secretariat-results": (rows) =>
    `All ${n(rows.results)} results of the proposed programme budget for 2027, with their performance measures, the data of their figures, and the entities and subprogrammes.`,
  "secretariat-deliverables": (rows) =>
    `All ${n(rows.deliverables)} deliverables of the proposed programme budget for 2027 (planned and actual 2025, planned 2026 and 2027), with the entities and subprogrammes.`,
  "system-organizations": (rows) =>
    `${n(rows.organizations)} organizations with their annual reports, strategic plans and results frameworks.`,
  "system-organization-results": (rows) =>
    `${n(rows.organizations)} organizations with their annual reports, and ${n(rows.results)} results from their 2025 annual reports, with the figures of each result.`,
  peacekeeping: (rows) =>
    `${n(rows.indicators)} indicators of ${n(rows.missions)} peacekeeping missions and support offices, with ${n(rows.values)} figures for 2022/23 to 2026/27, each with its page in the budget report.`,
  "country-teams": (rows) =>
    // Evaluations: extended only (SHOW_PREVIEW), as on the page. The one
    // manifest is written in the extended profile.
    `${n(rows.countryTeams)} countries with their current framework${SHOW_PREVIEW ? `, the UN INFO and UNSDG links, and ${n(rows.evaluations)} framework evaluations` : " and the UN INFO and UNSDG links"}.`,
};

const formats: {
  format: DownloadFormat;
  label: string;
  use: string;
  what: (set: DownloadSetId) => string;
}[] = [
  {
    format: "xlsx",
    label: "Excel",
    use: "For reading and filtering",
    what: () => "XLSX, all sheets",
  },
  {
    format: "csv",
    label: "CSV",
    use: "For any tool",
    what: (set) => `${downloadSets[set].rows}, one table`,
  },
  {
    format: "json",
    label: "JSON",
    use: "For developers",
    what: () => "All tables",
  },
];

export function formatFileSize(bytes: number) {
  if (!Number.isFinite(bytes) || bytes <= 0)
    throw new Error(`Download size ${bytes}`);
  return bytes < 1_000_000
    ? `${Math.max(1, Math.round(bytes / 1000))} KB`
    : `${(bytes / 1_000_000).toFixed(1)} MB`;
}

function setEntry(set: DownloadSetId) {
  const entry = sets[set];
  if (!entry) throw new Error(`No manifest entry for downloads "${set}"`);
  return entry;
}

function fileOf(set: DownloadSetId, format: DownloadFormat) {
  const file = downloadFileName(set, format);
  const bytes = sizes[file];
  if (bytes === undefined)
    throw new Error(`No size for ${file} in the downloads manifest`);
  return { file, href: withBasePath(`/downloads/${file}`), bytes };
}

/** "Download data": one pill at the bottom of a page (above "Further
 * resources"), the same ActionPill as "Browse by budget section". It opens
 * a small menu with the three files and their sizes. Without script the
 * pill does nothing, so a <noscript> line gives the three plain file
 * links. */
export function DataDownloads({ set }: { set: DownloadSetId }) {
  const entry = setEntry(set);
  const { title } = downloadSets[set];
  const options = formats.map(({ format, label, use, what }) => {
    const { file, href, bytes } = fileOf(set, format);
    return {
      label,
      file,
      href,
      detail: `${what(set)} · ${formatFileSize(bytes)} · ${use}`,
    };
  });
  return (
    <div
      id="download"
      className="mt-12 flex flex-wrap items-center gap-x-4 gap-y-2"
    >
      <DownloadsButton
        label={`Files: ${title}`}
        options={options}
        note={
          <>
            {contents[set](entry.rows)} Filters on this page do not change the
            files. Data version: {entry.dataVersion}.
          </>
        }
      />
      <noscript>
        <p className="w-full text-sm text-foreground/80">
          Files:{" "}
          {options.map(({ label, file, href, detail }, index) => (
            <span key={file}>
              {index > 0 && " · "}
              <a
                href={href}
                download={file}
                className="font-medium text-un-blue-text underline underline-offset-4"
              >
                {label}
              </a>{" "}
              ({detail})
            </span>
          ))}
        </p>
      </noscript>
    </div>
  );
}
