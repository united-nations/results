import { homePreviews } from "@/components/home/home-data";

export const dynamic = "force-static";

/** The texts of the home graphic's marks (headline and fact of each
 * Secretariat result, by area). The graphic loads them when the browser
 * is idle, so the home page HTML carries only the counts. */
export function GET() {
  return Response.json(homePreviews());
}
