/** Names compared without "United Nations"/"UN", "the", "and", case and
 * punctuation: "Joint UN Programme on HIV/AIDS" says the same as "Joint
 * United Nations Programme on HIV and AIDS". */
export const nameKey = (name: string) =>
  name
    .toLowerCase()
    .replace(/\bunited nations\b|\bun\b|\bthe\b|\band\b/g, " ")
    .replace(/[^\p{L}\p{N}]+/gu, "");

/** The official name, when it says more than the plain and the short
 * name (review N1); else undefined. */
export function officialNameIfDifferent(
  official: string,
  plain: string,
  short: string,
) {
  const key = nameKey(official);
  return key !== nameKey(plain) && key !== nameKey(short)
    ? official
    : undefined;
}
