// Server side only: each view may compute extra data at build time.
import { loadData as v1 } from "./v1-directory/data";
import { loadData as v2 } from "./v2-tabs/data";
import { loadData as v3 } from "./v3-zoom/data";
import { loadData as n6 } from "./n6-stories/data";

export function loadVariantData(): Record<string, unknown> {
  const loaders: Record<string, () => unknown> = {
    "v1-directory": v1,
    "v2-tabs": v2,
    "v3-zoom": v3,
    "n6-stories": n6,
  };
  return Object.fromEntries(
    Object.entries(loaders).flatMap(([id, load]) => {
      const data = load();
      return data === null || data === undefined ? [] : [[id, data]];
    }),
  );
}
