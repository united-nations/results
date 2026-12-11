import verified from "./reporting-links.json";

/** Where a country team reports its results, outside this site.
 *
 * - UN INFO: `https://uninfo.org/v2/location/{workspace id}`, the country
 *   team's home page on UN INFO (the portal's router sends it to
 *   "unct-overview"; checked in https://uninfo.org/main.js, 11 Dec 2026).
 *   Not the "programming/results" page: for many teams it has no results
 *   (user feedback, 11 Dec 2026). The id is the UN INFO workspace, the same id
 *   as `workspace_id` in our plan data (checked: api.uninfo.org workspace 73
 *   is Sudan, plan 3625 has workspaceId 73; the UNSDG Kenya page links
 *   UN INFO location 135, Kenya's workspace).
 * - UN INFO plan overview:
 *   `https://uninfo.org/v2/location/{workspace id}/programming/overview`.
 *   The same router sends /programming to "overview", which draws the
 *   plan as a tree (checked in https://uninfo.org/main.js, 8 Dec 2026; a
 *   curl check cannot prove it: the portal answers 200 for every path).
 *   UN INFO shows the workspace's current plan there; the URL takes no plan.
 * - UNSDG and the country team website: only URLs that answered when we
 *   checked them (reporting-links.json; see its "method" field).
 */
export type ReportingLinks = {
  uninfo: string;
  uninfoOverview: string;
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
    uninfo: `https://uninfo.org/v2/location/${workspaceId}`,
    uninfoOverview: `https://uninfo.org/v2/location/${workspaceId}/programming/overview`,
    unsdg: links[code]?.unsdg ?? null,
    website: links[code]?.website ?? null,
  };
}
