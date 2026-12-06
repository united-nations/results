import type { Highlight } from "@/lib/system-results";

/** The sentence with its opening name (e.g. "UNICEF") set bold. */
export function HighlightText({ record }: { record: Highlight }) {
  const rest = record.text.slice(record.highlight.length);
  return (
    <>
      <strong>{record.highlight}</strong>
      {rest}
    </>
  );
}
