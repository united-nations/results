import { buildDeliverablesIndex } from "@/lib/search/build-index";

export const dynamic = "force-static";

/** One search record per deliverable text. The search dialog loads it
 * right after the core index. */
export function GET() {
  return Response.json(buildDeliverablesIndex());
}
