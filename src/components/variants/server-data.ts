// Server side only: each view may compute extra data at build time.
import { loadData as v1 } from "./v1-directory/data";
import { loadData as v2 } from "./v2-tabs/data";
import { loadData as v3 } from "./v3-zoom/data";
import { loadData as v4 } from "./v4-accordion/data";
import { loadData as n1 } from "./n1-programmes/data";
import { loadData as n2 } from "./n2-explorer/data";
import { loadData as n3 } from "./n3-chapters/data";
import { loadData as n4 } from "./n4-index/data";

export function loadVariantData(): Record<string, unknown> {
  const loaders: Record<string, () => unknown> = {
    "v1-directory": v1,
    "v2-tabs": v2,
    "v3-zoom": v3,
    "v4-accordion": v4,
    "n1-programmes": n1,
    "n2-explorer": n2,
    "n3-chapters": n3,
    "n4-index": n4,
  };
  return Object.fromEntries(
    Object.entries(loaders).flatMap(([id, load]) => {
      const data = load();
      return data === null || data === undefined ? [] : [[id, data]];
    }),
  );
}
