// These extra map shapes are documented in the CountryNames export of the
// tag dashboard.
const mapOnlyCodes = new Set(["AP", "EI", "II", "KU", "KX", "PI", "QG", "QQ"]);

export function displayLocationCodes(codes: string[]) {
  return codes.filter((code) => !mapOnlyCodes.has(code));
}
