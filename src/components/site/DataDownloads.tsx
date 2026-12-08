import {
  PanelDisclosure,
  PanelItem,
  PanelLink,
  PanelLinks,
  PanelList,
  PanelMeta,
  PanelSection,
  PanelSections,
  PanelText,
} from "@/components/look/PanelKit";
import { DownloadsButton } from "@/components/site/DownloadsButton";
import {
  downloadFileName,
  downloadSets,
  type DownloadFormat,
  type DownloadSetId,
} from "@/lib/downloads/catalogue";
import manifest from "@/lib/downloads/manifest.json";
import { withBasePath } from "@/lib/paths";

/* Sizes, row counts, tables, source, licence and notes come from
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
    `All ${n(rows.results)} results of the proposed programme budget for 2027, with their performance measures, the data of their figures, and the offices and subprogrammes with their 2025 expenditure.`,
  "secretariat-deliverables": (rows) =>
    `All ${n(rows.deliverables)} deliverables of the proposed programme budget for 2027 (planned and actual 2025, planned 2026 and 2027), with the offices and subprogrammes and their 2025 expenditure.`,
  "system-organizations": (rows) =>
    `${n(rows.organizations)} organizations with their 2025 expenditure (CEB) and annual reports, and ${n(rows.results)} results from their 2025 annual reports, with the figures of each result.`,
  "country-teams": (rows) =>
    `${n(rows.countryTeams)} countries with their current framework, the 2025 expenditure of the whole framework, the UN INFO and UNSDG links, and ${n(rows.evaluations)} framework evaluations.`,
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
 * the site's side panel with the files, their sizes and contents, the
 * source, the licence and the notes. Without script the pill does
 * nothing, so a <noscript> line gives the three plain file links. */
export function DataDownloads({ set }: { set: DownloadSetId }) {
  const entry = setEntry(set);
  const { title } = downloadSets[set];
  return (
    <div
      id="download"
      className="mt-12 flex flex-wrap items-center gap-x-4 gap-y-2"
    >
      <DownloadsButton
        eyebrow={title}
        title="Download the data"
        meta={<>Data version: {entry.dataVersion}</>}
      >
        <DownloadsPanelBody set={set} />
      </DownloadsButton>
      <p className="text-sm text-muted-foreground">Excel, CSV or JSON</p>
      <noscript>
        <p className="w-full text-sm text-foreground/80">
          Files:{" "}
          {formats.map(({ format, label }, index) => {
            const { file, href, bytes } = fileOf(set, format);
            return (
              <span key={format}>
                {index > 0 && " · "}
                <a
                  href={href}
                  download={file}
                  className="font-medium text-un-blue-text underline underline-offset-4"
                >
                  {label}
                </a>{" "}
                ({formatFileSize(bytes)})
              </span>
            );
          })}
        </p>
      </noscript>
    </div>
  );
}

/** The body of the download panel (PanelKit parts only). */
export function DownloadsPanelBody({ set }: { set: DownloadSetId }) {
  const entry = setEntry(set);
  const { title } = downloadSets[set];
  const main = entry.tables.find(({ key }) => key === entry.main);
  if (!main) throw new Error(`Downloads "${set}": no main table ${entry.main}`);
  return (
    <PanelSections>
      <PanelSection question="What do the files hold?">
        <PanelText lead>{contents[set](entry.rows)}</PanelText>
        <PanelMeta>Filters on this page do not change the files.</PanelMeta>
      </PanelSection>
      <PanelSection question="Which file do you need?">
        <PanelLinks label={`Files: ${title}`}>
          {formats.map(({ format, label, use, what }) => {
            const { file, href, bytes } = fileOf(set, format);
            return (
              <PanelLink
                key={format}
                href={href}
                download={file}
                description={
                  <>
                    {what(set)}
                    <span aria-hidden> · </span>
                    <span className="sr-only">, </span>
                    {formatFileSize(bytes)}
                    <span aria-hidden> · </span>
                    <span className="sr-only">, </span>
                    {use}
                  </>
                }
              >
                {label}
              </PanelLink>
            );
          })}
        </PanelLinks>
      </PanelSection>
      <PanelSection
        question="What is in each table?"
        hint={`${entry.tables.length} tables`}
      >
        <PanelList>
          {entry.tables.map(({ key, sheet, description, jsonOnly }) => (
            <PanelItem
              key={key}
              meta={
                <>
                  {n(entry.rows[key])} rows
                  {jsonOnly && " · in the JSON file only"}
                  {key === entry.main && " · the CSV file holds this table"}
                </>
              }
            >
              <strong>{sheet}</strong>: {description}
            </PanelItem>
          ))}
        </PanelList>
        <PanelMeta>
          The Excel file also has an “About” sheet and a “Columns” sheet that
          explains each column. The JSON file has the same in “about”. The CSV
          file has the main table only ({main.sheet}).
        </PanelMeta>
      </PanelSection>
      <PanelSection question="Where does the data come from?">
        <PanelText>
          <p>{entry.source}</p>
          <p className="mt-3">{entry.licence}</p>
        </PanelText>
      </PanelSection>
      <PanelDisclosure
        question="What must you know before you use the data?"
        hint={`${entry.notes.length} notes`}
      >
        <PanelList>
          {entry.notes.map((note) => (
            <PanelItem key={note}>{note}</PanelItem>
          ))}
        </PanelList>
      </PanelDisclosure>
    </PanelSections>
  );
}
