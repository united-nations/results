import { buildTextIndex } from "@/lib/search/build-index";

export const dynamic = "force-static";

/** The programme texts of the budget for the site search (objectives,
 * strategies, mandates and background). The search dialog loads it on
 * the first query with three characters. */
export function GET() {
  return Response.json(buildTextIndex());
}
