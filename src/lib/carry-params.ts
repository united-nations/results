/** The query parameters of `search` (e.g. `location.search`) that a link
 * carries to another page or view: only `keys`, repeated values kept, in
 * the order of `search`. Returns "" or "?…".
 *
 *   carryParams("?about=peace&result=x&view=n5-finder", ["about"])
 *   // "?about=peace"
 */
export function carryParams(search: string, keys: readonly string[]) {
  const from = new URLSearchParams(search);
  const params = new URLSearchParams();
  for (const [key, value] of from)
    if (keys.includes(key)) params.append(key, value);
  const text = params.toString();
  return text ? `?${text}` : "";
}

/** `href` with the carried parameters of `search` added. `href` has no
 * query string of its own; a hash stays at the end. */
export function withCarried(
  href: string,
  search: string,
  keys: readonly string[],
) {
  if (/\?/.test(href)) throw new Error(`withCarried: ${href} has a query`);
  const hash = href.indexOf("#");
  const path = hash < 0 ? href : href.slice(0, hash);
  const tail = hash < 0 ? "" : href.slice(hash);
  return `${path}${carryParams(search, keys)}${tail}`;
}
