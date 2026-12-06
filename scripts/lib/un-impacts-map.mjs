// Used by scripts/prepare-un-impacts.mjs and its tests.
/* Source name → where the sentence shows on this site.
 * code: the organization card (Results code); null when the body has no
 *   card (it shows under "Other UN bodies").
 * department: the Secretariat department or office the sentence is about,
 *   for sentences shown under "UN Secretariat" or "Peacekeeping".
 * report: acronym of the row in data/annual-reports-2025.json whose report
 *   belongs to the sentence (the department's own report, if any). */
const secretariat = (department) => ({
  code: "UN Secretariat",
  department,
  report: department,
});
const same = (code) => ({ code, report: code });
export const nameMap = {
  FAO: same("FAO"),
  IAEA: same("IAEA"),
  IFAD: same("IFAD"),
  ILO: same("ILO"),
  IMO: same("IMO"),
  IOM: same("IOM"),
  ITU: same("ITU"),
  OPCW: same("OPCW"),
  "UN-Habitat": same("UN-Habitat"),
  "UN Women": { code: "UN Women", report: "UN-Women" },
  UNAIDS: same("UNAIDS"),
  UNCDF: same("UNCDF"),
  UNDP: same("UNDP"),
  UNEP: same("UNEP"),
  UNESCO: same("UNESCO"),
  UNFCCC: same("UNFCCC"),
  UNFPA: same("UNFPA"),
  UNHCR: same("UNHCR"),
  UNICEF: same("UNICEF"),
  UNIDO: same("UNIDO"),
  UNITAR: same("UNITAR"),
  UNOPS: same("UNOPS"),
  UNRWA: same("UNRWA"),
  UNU: same("UNU"),
  UNV: same("UNV"),
  UPU: same("UPU"),
  WFP: same("WFP"),
  WHO: same("WHO"),
  WIPO: same("WIPO"),
  WMO: same("WMO"),
  // Peace operations: the CEB card "Peacekeeping Operations".
  DPO: { code: "Peacekeeping Operations", department: "DPO", report: "DPO" },
  // UNMAS is part of DPO (OROLSI); the DPO row holds the UNMAS report.
  UNMAS: {
    code: "Peacekeeping Operations",
    department: "UNMAS",
    report: "DPO",
  },
  // Departments and offices of the UN Secretariat (UNODC included: this
  // site merges it into the "UN Secretariat" card).
  DCO: secretariat("DCO"),
  DPPA: secretariat("DPPA"),
  OCHA: secretariat("OCHA"),
  ODA: secretariat("ODA"),
  OHCHR: secretariat("OHCHR"),
  "SRSG-CAAC": secretariat("SRSG-CAAC"),
  UNCTAD: secretariat("UNCTAD"),
  UNODC: secretariat("UNODC"),
  // No card on this site.
  ITC: { code: null, report: "ITC" },
  "Spotlight Initiative": { code: null, report: "Spotlight Initiative" },
};
