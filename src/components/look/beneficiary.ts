import {
  Backpack,
  Cog,
  Flag,
  HandHeart,
  Handshake,
  Landmark,
  Leaf,
  Sprout,
  Store,
  Users,
  Venus,
  type LucideIcon,
} from "lucide-react";

type Beneficiary = { icon: LucideIcon; short: string; tiny: string };

/** The 13 beneficiary groups of the result tags (results[].beneficiaries). */
const groups: Record<string, Beneficiary> = {
  "Refugees, minorities and other groups in vulnerable situations": {
    icon: HandHeart,
    short: "Refugees and vulnerable groups",
    tiny: "Refugees",
  },
  "Women and girls": {
    icon: Venus,
    short: "Women and girls",
    tiny: "Women and girls",
  },
  Youth: { icon: Backpack, short: "Youth", tiny: "Youth" },
  "Public administration": {
    icon: Landmark,
    short: "Public administration",
    tiny: "Public administration",
  },
  "Climate and environment": {
    icon: Leaf,
    short: "Climate and environment",
    tiny: "Climate",
  },
  Enabling: {
    icon: Cog,
    short: "Enabling functions",
    tiny: "Enabling functions",
  },
  "Private sector, including micro, small and medium-sized enterprises": {
    icon: Store,
    short: "Private sector",
    tiny: "Private sector",
  },
  "International community": {
    icon: Handshake,
    short: "International community",
    tiny: "International community",
  },
  "Member States in Africa": {
    icon: Flag,
    short: "Member States in Africa",
    tiny: "States in Africa",
  },
  "Member States in Asia and the Pacific": {
    icon: Flag,
    short: "Member States in Asia-Pacific",
    tiny: "States in Asia-Pacific",
  },
  "Member States in Europe, Central Asia and Western Asia": {
    icon: Flag,
    short: "Member States in Europe and Asia",
    tiny: "States in Europe and Asia",
  },
  "Member States in Latin America and the Caribbean": {
    icon: Flag,
    short: "Member States in Latin America",
    tiny: "States in Latin America",
  },
  "LDCs, LLDCs, SIDS and other developing countries": {
    icon: Sprout,
    short: "Developing countries",
    tiny: "Developing countries",
  },
};

export const beneficiaryGroups = Object.keys(groups);

/** Lucide icon of a beneficiary group; a generic people icon otherwise. */
export function beneficiaryIcon(group: string): LucideIcon {
  return groups[group]?.icon ?? Users;
}

/** Short plain label of a beneficiary group, e.g. "Private sector". */
export function beneficiaryLabel(group: string) {
  return groups[group]?.short ?? group;
}

/** Shortest label of a beneficiary group, for chips and card tags:
 * "Refugees", "Climate", "States in Africa". */
export function beneficiaryShortLabel(group: string) {
  return groups[group]?.tiny ?? group;
}
