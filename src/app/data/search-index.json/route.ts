import { buildSearchIndex } from "@/lib/search/build-index";

export const dynamic = "force-static";

/** The core of the site search (results, budget structure,
 * organizations, country teams, priority areas, pages). The search dialog
 * loads it on its first open. */
export function GET() {
  return Response.json(buildSearchIndex());
}
