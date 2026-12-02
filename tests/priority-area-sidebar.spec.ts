import { openOictResult } from "./open-result";
import { readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";

const report = JSON.parse(
  readFileSync(
    new URL("../data/priority-area-introductions-2025.json", import.meta.url),
    "utf8",
  ),
) as {
  inspectedCopy: string;
  areas: {
    priority: string;
    pdfPage: number;
    sections: { heading: string; paragraphs: string[] }[];
  }[];
};

test("all nine priority sidebars retain official text, edition, sources and nested focus return", async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 1440, height: 1100 });
  for (const area of report.areas) {
    await page.goto("/secretariat/results/?view=current");
    const filter = page
      .getByRole("region", { name: "What we do", exact: true })
      .getByRole("button", { name: area.priority, exact: true });
    await filter.click();
    const group = page.getByRole("region", {
      name: "What we achieve",
      exact: true,
    });
    const resultTrigger = group
      .locator("ul[data-secretariat-cards] > li")
      .first()
      .getByRole("button");
    await resultTrigger.click();
    const result = page.getByRole("dialog");
    const context = result.getByRole("navigation", { name: "Result context" });
    const learnMore = context.getByRole("button", {
      name: `Priority area: ${area.priority}`,
      exact: true,
    });
    await learnMore.click();
    const sidebar = page.getByRole("dialog", {
      name: area.priority,
      exact: true,
    });
    await expect(
      sidebar.getByText("Priority area · Annual report 2025", { exact: true }),
    ).toBeVisible();
    for (const section of area.sections) {
      await expect(
        sidebar.getByRole("heading", { name: section.heading, exact: true }),
      ).toBeVisible();
      await expect(
        sidebar.getByText(section.paragraphs[0], { exact: true }),
      ).toBeVisible();
    }
    await expect(
      sidebar.getByRole("link", { name: /^View annual report 2025/ }),
    ).toHaveAttribute("href", `${report.inspectedCopy}#page=${area.pdfPage}`);
    await sidebar
      .getByRole("button", { name: "Close priority area", exact: true })
      .click();
    await expect(learnMore).toBeFocused();
    await expect(page.getByRole("dialog")).toHaveCount(1);
    await result
      .getByRole("button", { name: "Close result", exact: true })
      .click();
    await expect(resultTrigger).toBeFocused();
    await expect(filter).toHaveAttribute("aria-pressed", "true");
    await expect(resultTrigger).toBeVisible();
  }
});

test("priority context box opens from a result sidebar", async ({ page }) => {
  await openOictResult(page);
  const result = page.getByRole("dialog");
  const box = result.getByRole("button", { name: /^Priority area:/ });
  await expect(box).toHaveClass(/rounded-md/);
  await expect(box).toHaveClass(/border/);
  await box.click();
  const priority = page.getByRole("dialog", {
    name: "Effective functioning of the organization",
    exact: true,
  });
  await expect(
    priority.getByRole("heading", {
      name: "Our work and our people",
      exact: true,
    }),
  ).toBeVisible();
  await priority
    .getByRole("button", { name: "Close priority area", exact: true })
    .click();
  await expect(box).toBeFocused();
});
