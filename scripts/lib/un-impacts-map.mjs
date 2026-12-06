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

/** The highlights strip of the page, in this order: the clearest, most
 * concrete sentence of the largest organizations, chosen by hand (source
 * id → expected card, checked by the script). The cards then show another
 * sentence (leadRule), so no sentence shows twice. */
export const featured = [
  [85, "UNICEF"], // 1.5 billion polio vaccine doses
  [116, "WFP"], // 160 million people with food assistance
  [66, "UNDP"], // 51 million people with renewable energy
  [80, "UNHCR"], // 37 million displaced people
  [121, "WHO"], // mental health services for 70 million people
  [43, "UN Secretariat"], // OHCHR: release of 3,000 detained people
  [2, "Peacekeeping Operations"], // DPO: 61,000 peacekeepers
  [77, "UNFPA"], // services to 54 million women and young people
];

/** A count of people, doses, tonnes or money: "51 million people",
 * "$116 million", "4.8 million metric tonnes", "158,000 households". */
const concrete =
  /(\$\s?\d[\d.,]*\s?(M|K|million|billion)?\b)|(\d[\d.,]*\+?\s?(K|million|billion)?\s+(\S+\s+){0,3}?(people|persons|individuals|children|women|girls|refugees|households|families|patients|survivors|victims|voters|beneficiaries|doses|tonnes|tons|farmers|students|peacekeepers|staff|workers)\b)/i;
const vague = /millions of|several/i;

/** The sentence a card shows: the lowest id with a concrete count and
 * without vague words; else the lowest id without vague words; else the
 * lowest id. `records` must be sorted by id. */
export function leadRule(records) {
  return (
    records.find(
      (record) => concrete.test(record.text) && !vague.test(record.text),
    ) ??
    records.find((record) => !vague.test(record.text)) ??
    records[0] ??
    null
  );
}
