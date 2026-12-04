import verified from "./reporting-links.json";

/** Where a country team reports its results, outside this site.
 *
 * - UN INFO: `https://uninfo.org/v2/location/{workspace id}/programming/results`.
 *   The route is in the UN INFO portal's router (/v2/location/:id →
 *   programming → results); the id is the UN INFO workspace, the same id
 *   as `workspace_id` in our plan data (checked: api.uninfo.org workspace 73
 *   is Sudan, plan 3625 has workspaceId 73; the UNSDG Kenya page links
 *   UN INFO location 135, Kenya's workspace).
 * - UNSDG and the country team website: only URLs that answered when we
 *   checked them (reporting-links.json; see its "method" field).
 */
export type ReportingLinks = {
  uninfo: string;
  unsdg: string | null;
  website: string | null;
};

const links = verified.countries as Record<
  string,
  { unsdg: string | null; website: string | null }
>;

/* Where one website serves a team that covers several countries: the
 * place in the site's title ("United Nations in …"), read from each page on
 * 4 December 2026. Used to say which team covers a country of a shared
 * (multi-country) plan. */
const multiCountryTeams: Record<string, string> = {
  "easterncaribbean.un.org": "Barbados and the Eastern Caribbean",
  "jamaica.un.org": "Jamaica",
  "malaysia.un.org": "Malaysia, Singapore and Brunei Darussalam",
  "micronesia.un.org": "Micronesia",
  "pacific.un.org": "Fiji, Solomon Islands, Tonga, Tuvalu and Vanuatu",
  "samoa.un.org": "Cook Islands, Niue, Samoa and Tokelau",
  "trinidadandtobago.un.org":
    "Trinidad and Tobago, Aruba, Curaçao and Sint Maarten",
};

/** The place name of the team that covers a country of a shared plan,
 * from its website (null when the country has no verified website). */
export function coveringTeam(code: string): string | null {
  const website = links[code]?.website;
  return website ? (multiCountryTeams[new URL(website).host] ?? null) : null;
}

export function reportingLinks(
  code: string,
  workspaceId: number,
): ReportingLinks {
  return {
    uninfo: `https://uninfo.org/v2/location/${workspaceId}/programming/results`,
    unsdg: links[code]?.unsdg ?? null,
    website: links[code]?.website ?? null,
  };
}
