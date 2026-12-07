import { evaluations } from "@/lib/evaluations";

export const dynamic = "force-static";

/** The "Evaluation activities" of the budget per office and per section
 * (src/lib/evaluations.ts). The panels load it on demand. */
export function GET() {
  return Response.json(evaluations);
}
