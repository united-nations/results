import { buildDownload } from "@/lib/downloads/build";
import {
  contentTypes,
  downloadFiles,
  parseDownloadFile,
} from "@/lib/downloads/catalogue";

/* The data downloads (Excel, CSV, JSON of each set), written to
 * out/downloads/ by the static export. */
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return downloadFiles.map(({ file }) => ({ file }));
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ file: string }> },
) {
  const { id, format } = parseDownloadFile((await params).file);
  const body = await buildDownload(id, format);
  return new Response(body as Uint8Array<ArrayBuffer>, {
    // Only the type: a static host drops route headers; the links'
    // `download` attribute names the file.
    headers: { "Content-Type": contentTypes[format] },
  });
}
