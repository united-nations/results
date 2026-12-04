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

/** `href` with the carried parameters of `search` added. `page` gives
 * values the page holds outside its URL (e.g. the chapter in view on the
 * Stories view); for the `keys` it names, they replace those of `search`.
 * `href` has no query string of its own; a hash stays at the end. */
export function withCarried(
  href: string,
  search: string,
  keys: readonly string[],
  page: Readonly<Record<string, string>> = {},
) {
  if (/\?/.test(href)) throw new Error(`withCarried: ${href} has a query`);
  const params = new URLSearchParams(carryParams(search, keys));
  for (const [key, value] of Object.entries(page))
    if (keys.includes(key)) params.set(key, value);
  const query = params.toString();
  const hash = href.indexOf("#");
  const path = hash < 0 ? href : href.slice(0, hash);
  const tail = hash < 0 ? "" : href.slice(hash);
  return `${path}${query ? `?${query}` : ""}${tail}`;
}
