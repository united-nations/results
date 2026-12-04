/** Hosts of the sister sites, in one place. Open UN stays on its draft host
 * until it launches at https://open.un.org; change it here at launch. The
 * Mandate Registry links use only what production supports today. */
export const SISTER_SITES = {
  mandates: "https://mandates.un.org",
  open: "https://open.un-two-zero.org",
} as const;

/** Open UN, its Organizations page with one organization open (`#entity=`
 * takes the CEB name, which this site's organization codes come from). */
export function openOrganizationUrl(code: string, year: number) {
  return `${SISTER_SITES.open}/system/organizations/?year=${year}#entity=${encodeURIComponent(code)}`;
}

/** Mandate Registry, its UN System directory. Production has no link to one
 * organization yet, so every organization links to the directory. */
export const mandatesSystemDirectoryUrl = `${SISTER_SITES.mandates}/system/contacts`;
