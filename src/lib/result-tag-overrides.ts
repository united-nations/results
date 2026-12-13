// Reviewed corrections to the result tags ("For whom" and "Where").
// The raw tags in data/oict-result-tags-2027.json stay as imported; the
// corrections live in data/result-tag-overrides.json and apply here, at load
// time. Each override names its result by a key that survives a re-import
// (the result ids are hashes and change). An override with `raw: null` adds a
// tag to a result that has no tag row. Every check fails loudly.

export type TagKey = {
  symbol: string;
  section: string;
  /** Subprogramme number; null for the overview of the section. */
  subprogramme: number | null;
  partKind: "performance" | "planned";
  title: string;
};

export type TagValues = {
  beneficiaries: string[];
  locations: string[] | "global";
};

export type TagOverride = {
  key: TagKey;
  field: keyof TagValues;
  /** The raw value the reviewer saw; null when the result has no tag row. */
  raw: unknown;
  /** The corrected value; null removes the tag. */
  corrected: string[] | "global" | null;
  reason: string;
  quote: string;
  reviewedBy: string;
  date: string;
};

export function tagKeyText(key: TagKey) {
  return JSON.stringify([
    key.symbol,
    key.section,
    key.subprogramme,
    key.partKind,
    key.title,
  ]);
}

function sameValue(a: unknown, b: unknown) {
  return JSON.stringify(a) === JSON.stringify(b);
}

function checkCorrected(override: TagOverride, label: string) {
  const { field, corrected } = override;
  if (corrected === null) return;
  if (corrected === "global") {
    if (field !== "locations")
      throw new Error(`${label}: only locations can be "global".`);
    return;
  }
  if (!Array.isArray(corrected) || corrected.length === 0)
    throw new Error(`${label}: the corrected value must be a list, or null.`);
  if (new Set(corrected).size !== corrected.length)
    throw new Error(`${label}: the corrected value has duplicates.`);
  if (
    field === "locations" &&
    corrected.some((code) => !/^[A-Z]{2}$/.test(code))
  )
    throw new Error(`${label}: locations must be two-letter codes.`);
}

/** Apply the overrides to the tag rows. Each override must match exactly one
 * row, and the row must still hold the raw value that the reviewer saw. A row
 * with `tag: null` is a result without a tag row: only an override with
 * `raw: null` matches it, and it gets a tag (with no beneficiaries unless an
 * override adds them). Rows without a tag that no override adds stay null. */
export function applyTagOverrides<T extends TagValues>(
  rows: readonly { key: TagKey; tag: T | null }[],
  overrides: readonly TagOverride[],
): (T | TagValues | null)[] {
  const byKey = Map.groupBy(rows, ({ key }) => tagKeyText(key));
  const result: (T | TagValues | null)[] = rows.map(({ tag }) =>
    tag ? { ...tag } : null,
  );
  const index = new Map(rows.map((row, i) => [row, i]));
  const seen = new Set<string>();
  for (const override of overrides) {
    const keyText = tagKeyText(override.key);
    const label = `Tag override ${keyText} (${override.field})`;
    if (override.field !== "locations" && override.field !== "beneficiaries")
      throw new Error(`${label}: unknown field.`);
    if (seen.has(`${keyText}|${override.field}`))
      throw new Error(`${label}: more than one override for this field.`);
    seen.add(`${keyText}|${override.field}`);
    const matches = byKey.get(keyText) ?? [];
    if (matches.length !== 1)
      throw new Error(
        `${label} matches ${matches.length} results; it must match exactly one.`,
      );
    const row = matches[0];
    const rawValue = row.tag ? row.tag[override.field] : null;
    if (!sameValue(rawValue, override.raw))
      throw new Error(
        row.tag
          ? `${label}: the raw tag changed since the review. Review the override again.`
          : `${label}: the result has no tag row, so the raw value must be null.`,
      );
    checkCorrected(override, label);
    if (sameValue(override.corrected, override.raw))
      throw new Error(`${label}: the corrected value equals the raw value.`);
    if (override.raw === null && override.corrected === null)
      throw new Error(`${label}: an added tag needs a value.`);
    const i = index.get(row)!;
    const target = (result[i] ??= { beneficiaries: [], locations: [] });
    if (override.field === "locations")
      target.locations = override.corrected ?? [];
    else if (override.corrected === "global")
      throw new Error(`${label}: beneficiaries cannot be "global".`);
    else target.beneficiaries = override.corrected ?? [];
  }
  return result;
}
