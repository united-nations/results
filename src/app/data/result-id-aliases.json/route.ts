import aliases from "../../../../data/result-id-aliases-2027.json";

export const dynamic = "force-static";

/** Result ids of earlier imports → current ids (F7;
 * scripts/result-id-aliases.mjs). The results page loads it only for a
 * `?result=` id it does not know. */
export function GET() {
  return Response.json(aliases);
}
