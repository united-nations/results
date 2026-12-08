/** Hosts of the sister sites, in one place. Open UN content moves to
 * https://open.un.org (owner, 8 Dec 2026). The Mandate Registry links use
 * only what production supports today. */
export const SISTER_SITES = {
  mandates: "https://mandates.un.org",
  open: "https://open.un.org",
  systemChart: "https://systemchart.un.org",
} as const;

/** Open UN, its Organizations page with one organization open (`#entity=`
 * takes the CEB name, which this site's organization codes come from). */
export function openOrganizationUrl(code: string, year: number) {
  return `${SISTER_SITES.open}/system/organizations/?year=${year}#entity=${encodeURIComponent(code)}`;
}

/** Open UN, its Goals page (UN system expenditure by Goal), with one Goal
 * open when `goal` is given (`#sdg=N`, Open UN's deep link). */
export function openGoalsUrl(year: number, goal?: number) {
  if (
    goal !== undefined &&
    !(Number.isInteger(goal) && goal >= 1 && goal <= 17)
  )
    throw new Error(`Open UN Goals page: no Goal ${goal}`);
  return `${SISTER_SITES.open}/system/goals/?year=${year}${goal === undefined ? "" : `#sdg=${goal}`}`;
}

/** UN System Chart. Its `?entity=<slug>` deep link is not confirmed on
 * production yet, so every organization links to the home page (no
 * partial behaviour; review R1 #27). */
export const systemChartUrl = `${SISTER_SITES.systemChart}/`;

/** Mandate Registry, its UN System directory. Production has no link to one
 * organization yet, so every organization links to the directory. */
export const mandatesSystemDirectoryUrl = `${SISTER_SITES.mandates}/system/contacts`;
