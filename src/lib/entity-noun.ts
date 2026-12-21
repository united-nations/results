/** What kind of body a budget entity is, as one lower-case noun for the
 * site's sentences ("What else does this department achieve?", "for the
 * mission as a whole"), so the site never calls a department, a mission
 * or a court an "office" (owner, 21 Dec 2026). The head noun of the
 * printed name ("Department of …", "… Assistance Mission in …", "Panel
 * of Experts on …"), except where the name has none (the reviewed
 * exceptions below). tests/entity-noun.test.mjs lists the noun of every
 * entity of the budget, so a new entity is reviewed before it ships. */

/** Entities whose printed name gives no usable head noun. */
const exceptions: Record<string, string> = {
  // "Support to the Security Council Committee established …"
  "poe-dprk": "panel",
  "sc-res1540": "group of experts",
  // "Focal Point for De-listing"
  "focal-point": "office",
  // "Resident coordinator system"
  rcs: "system",
  // Section 23 budget lines, not bodies.
  "regional-and-subregional-advisory-services": "programme",
  "sectoral-advisory-services": "programme",
  // "Personal Envoy …", "Senior Representative …": the envoy's office.
  "pesg-ws": "office",
  "senior-representative-for-the-implementation-of-security-council-resolution-2792-2025":
    "office",
  // "… Sanctions Monitoring Team pursuant to resolutions …"
  "asm-aqmt": "team",
  // "United Nations Support for the Cameroon-Nigeria Mixed Commission"
  cnmc: "mission",
  // "United Nations Entity for Gender Equality …"
  "un-women": "entity",
  // "… Development Group System-wide Evaluation Office": an office.
  sweo: "office",
};

const heads: [RegExp, string][] = [
  [/^Department\b/, "department"],
  [/^(?:United Nations )?(?:\w+ )*Office\b/, "office"],
  [/\bMission\b/, "mission"],
  [/\bCommission\b/, "commission"],
  [/\bCourt\b/, "court"],
  [/^Panel of Experts\b/, "panel"],
  [/^Group of Experts\b/, "group of experts"],
  [/\bMechanism\b/, "mechanism"],
  [/\bInstitution\b/, "institution"],
  [/\bDirectorate\b/, "directorate"],
  [/\bUnit\b/, "unit"],
  [/\bBoard\b/, "board"],
  [/\bCentre\b/, "centre"],
  [/\bProgramme\b/, "programme"],
  [/\bConference\b/, "conference"],
  [/\bAgency\b/, "agency"],
  [/\bAlliance\b/, "alliance"],
  [/\bRegister\b/, "register"],
  [/\bOrganization\b/, "organization"],
  [/\bGroup\b/, "group"],
  // Peacekeeping (extended profile): "United Nations Interim Force in …"
  [/\bForce\b/, "force"],
];

export function entityNoun(entity: { id: string; name: string }) {
  const exception = exceptions[entity.id];
  if (exception) return exception;
  // The head of the name: before "of", "for", "on", … where it starts
  // with its noun ("Office of …"), else the whole name.
  for (const [pattern, noun] of heads)
    if (pattern.test(entity.name)) return noun;
  throw new Error(
    `No noun for entity ${entity.id} ("${entity.name}"): add it to src/lib/entity-noun.ts`,
  );
}
