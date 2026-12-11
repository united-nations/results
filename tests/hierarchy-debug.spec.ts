import { test, expect } from "./static-preview";

const debug = process.env.NEXT_PUBLIC_DEBUG_HIERARCHY === "true";

// Since 10 Dec 2026 only the older result cards (src/components/ResultCard.tsx)
// carry a debug label; the hierarchy view with section, entity and
// deliverable labels was removed (docs/secretariat-hierarchy.md).
test("hierarchy diagnostics are off by default", async ({ page }) => {
  test.skip(debug, "checks the default build only");
  for (const path of ["/secretariat/results/", "/secretariat/deliverables/"]) {
    await page.goto(path);
    await expect(page.locator("[data-hierarchy-category]")).toHaveCount(0);
  }
});
