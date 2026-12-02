import { readFileSync } from "node:fs";
import { test, expect, type Page } from "./static-preview";

const snapshot = JSON.parse(readFileSync("data/ppb-2027.json", "utf8"));
const sourceContents = snapshot.entities.flatMap(
  (entity: {
    overview: { section: string; performance: unknown[]; planned: unknown[] }[];
    subprogrammes: {
      sections: {
        section: string;
        performance: unknown[];
        planned: unknown[];
      }[];
    }[];
  }) => [
    ...entity.overview,
    ...entity.subprogrammes.flatMap((programme) => programme.sections),
  ],
);
const expectedSections = new Set(
  sourceContents
    .filter(
      (content: { performance: unknown[]; planned: unknown[] }) =>
        content.performance.length + content.planned.length,
    )
    .map((content: { section: string }) => content.section),
).size;
const expectedResults = sourceContents.reduce(
  (total: number, content: { performance: unknown[]; planned: unknown[] }) =>
    total + content.performance.length + content.planned.length,
  0,
);

async function headerOffset(page: Page) {
  return page.evaluate(() =>
    Number.parseFloat(
      getComputedStyle(document.documentElement).getPropertyValue(
        "--site-header-height",
      ),
    ),
  );
}

test.use({ viewport: { width: 1440, height: 1000 } });

test("all budget sections appear once upfront and every source result remains available once", async ({
  page,
}) => {
  await page.goto("/secretariat/results/?view=current");
  const hierarchy = page.locator("[data-results-sections]");
  await expect(
    page.getByRole("group", { name: "Group results by" }),
  ).toHaveCount(0);
  await expect(hierarchy.locator("section[data-expanded]")).toHaveCount(0);
  await expect(hierarchy.locator('section[data-kind="section"]')).toHaveCount(
    expectedSections,
  );
  await expect(
    hierarchy.locator('section[data-kind="section"] > h3').first(),
  ).toHaveText(/^Overall policymaking, direction and coordination/);
  await expect(
    hierarchy.getByRole("heading", {
      level: 3,
      name: /^Administration, Vienna/,
    }),
  ).toBeVisible();
  await expect(
    hierarchy.getByRole("heading", {
      name: "Special Representatives",
      exact: true,
    }),
  ).toBeVisible();
  while (
    await hierarchy.getByRole("button", { name: /^Show \d+ more$/ }).count()
  ) {
    await hierarchy
      .getByRole("button", { name: /^Show \d+ more$/ })
      .first()
      .click();
  }
  await expect(hierarchy.locator("li[data-readable]")).toHaveCount(
    expectedResults,
  );
});

test("cards retain four columns and static, unindented leaf headings", async ({
  page,
}) => {
  await page.goto("/secretariat/results/?view=current");
  const leaf = page
    .locator('section[data-kind="subprogramme"][data-leaf="true"]')
    .first();
  const grid = leaf.locator("ul[data-secretariat-cards]");
  await expect(grid.locator(":scope > li")).toHaveCount(4);
  const layout = await leaf.evaluate((section) => {
    const heading = section.querySelector<HTMLElement>(":scope > h4")!;
    const cards = [...section.querySelectorAll("ul > li")];
    return {
      sticky: getComputedStyle(heading).position,
      headingLeft: heading.getBoundingClientRect().left,
      firstLeft: cards[0].getBoundingClientRect().left,
      columns: getComputedStyle(
        section.querySelector("ul")!,
      ).gridTemplateColumns.split(" ").length,
    };
  });
  expect(layout.sticky).toBe("static");
  expect(Math.abs(layout.headingLeft - layout.firstLeft)).toBeLessThan(2);
  expect(layout.columns).toBe(4);
  await page.setViewportSize({ width: 390, height: 900 });
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
});

test("budget section headers stick directly beneath the site header without a priority heading gap", async ({
  page,
}) => {
  await page.goto("/secretariat/results/?view=current");
  const heading = page.getByRole("heading", {
    level: 3,
    name: /^Political affairs/,
  });
  await expect(heading).toHaveAttribute("data-sticky", "true");
  await heading.evaluate((node) =>
    window.scrollTo({
      top: window.scrollY + node.getBoundingClientRect().top + 200,
      behavior: "instant",
    }),
  );
  await expect
    .poll(async () =>
      Math.abs((await heading.boundingBox())!.y - (await headerOffset(page))),
    )
    .toBeLessThan(2);
});

test("filtering keeps the source component heading and original budget scope", async ({
  page,
}) => {
  await page.goto("/secretariat/results/?view=current");
  const component = "Subregional activities in North Africa";
  const search = page.getByRole("combobox", { name: "Search all results" });
  await search.fill(component);
  await search.press("Escape");
  await expect(
    page.getByRole("heading", { name: component, exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", {
      level: 3,
      name: /^Economic and social development in Africa/,
    }),
  ).toBeVisible();
});

test("long headings leave reading room on small screens and regain stickiness when space returns", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/secretariat/results/?view=current");
  const area = page.locator("[data-results-sections]");
  const heading = area.getByRole("heading", {
    name: /^Provision of secretariat services and substantive support to the United Nations intergovernmental bodies/,
  });
  await expect(heading).toHaveAttribute("data-sticky", "false");
  await heading.scrollIntoViewIfNeeded();
  const stickyBottom = await area
    .locator('[data-sticky="true"]')
    .evaluateAll((nodes) =>
      Math.max(
        0,
        ...nodes.map((node) => {
          const bounds = node.getBoundingClientRect();
          return bounds.top <= Number.parseFloat(getComputedStyle(node).top) + 1
            ? bounds.bottom
            : 0;
        }),
      ),
    );
  expect(stickyBottom).toBeLessThanOrEqual(568 - 160);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await expect(heading).toHaveAttribute("data-sticky", "true");
});
