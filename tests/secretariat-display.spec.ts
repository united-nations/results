import { test, expect, type Page, type Locator } from "./static-preview";

const development =
  "Promotion of sustained economic growth and sustainable development";
const functioning = "Effective functioning of the organization";

async function openArea(page: Page, title: string) {
  const toggle = page.getByRole("button", {
    name: `Expand ${title}`,
    exact: true,
  });
  const area = page.locator("section[data-expanded]").filter({
    has: page.locator("h2").filter({ hasText: title }),
  });
  await toggle.click();
  await expect(area).toHaveAttribute("data-expanded", "true");
  return area;
}

async function headerOffset(page: Page) {
  return page.evaluate(() =>
    Number.parseFloat(
      getComputedStyle(document.documentElement).getPropertyValue(
        "--site-header-height",
      ),
    ),
  );
}

async function expectAligned(heading: Locator, offset: number) {
  await expect
    .poll(async () => Math.abs((await heading.boundingBox())!.y - offset))
    .toBeLessThan(3);
}

async function deliverables(page: Page) {
  await page.goto("/");
  await page
    .getByRole("radio", { name: "Deliverables", exact: true })
    .locator("..")
    .click();
  const region = page.getByRole("region", {
    name: "Secretariat deliverables",
    exact: true,
  });
  await expect(region.getByRole("searchbox")).toBeVisible();
  return region;
}

test.use({ viewport: { width: 1440, height: 1000 } });

test("priority areas start closed in report order; cards have four columns and static, unindented leaf headings", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator('section[data-expanded="true"]')).toHaveCount(0);
  await expect(page.locator("section[data-expanded] > h2").first()).toHaveText(
    development,
  );
  const area = await openArea(page, development);
  const leaf = area.locator('section[data-leaf="true"]').first();
  const grid = leaf.locator("ul[data-secretariat-cards]");
  await expect(grid.locator(":scope > li")).toHaveCount(4);
  const layout = await leaf.evaluate((section) => {
    const heading = section.querySelector<HTMLElement>(":scope > h4")!;
    const cards = [...section.querySelectorAll("ul > li")];
    return {
      sticky: getComputedStyle(heading).position,
      headingLeft: heading.getBoundingClientRect().left,
      firstLeft: cards[0].getBoundingClientRect().left,
      rows: new Set(
        cards.map((card) => Math.round(card.getBoundingClientRect().top)),
      ).size,
      columns: getComputedStyle(
        section.querySelector("ul")!,
      ).gridTemplateColumns.split(" ").length,
    };
  });
  expect(layout.sticky).toBe("static");
  expect(Math.abs(layout.headingLeft - layout.firstLeft)).toBeLessThan(2);
  expect(layout.rows).toBe(1);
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

test("switching from a long area anchors the selected header and closing keeps it visible", async ({
  page,
}) => {
  await page.goto("/");
  const first = await openArea(page, development);
  expect((await first.boundingBox())!.height).toBeGreaterThan(2000);
  const next = await openArea(page, functioning);
  await expect(first).toHaveAttribute("data-expanded", "false");
  await expect(page.locator('section[data-expanded="true"]')).toHaveCount(1);
  const heading = next.locator(":scope > h2");
  await expectAligned(heading, await headerOffset(page));
  await next
    .getByRole("button", { name: `Collapse ${functioning}`, exact: true })
    .click();
  await expect(heading).toBeInViewport();
  await expect(next).toHaveAttribute("data-expanded", "false");
});

test("beneficiary filtering keeps the source component heading", async ({
  page,
}) => {
  await page.goto("/");
  const component = "Subregional activities in North Africa";
  const search = page.getByRole("combobox", { name: "Search all results" });
  await search.fill(component);
  await search.press("Escape");
  await page
    .getByRole("radio", { name: "By beneficiary", exact: true })
    .locator("..")
    .click();
  await page
    .getByRole("button", { name: /^Expand / })
    .first()
    .click();
  await expect(
    page.getByRole("heading", { name: component, exact: true }),
  ).toBeVisible();
});

test("deliverables share pagination anchoring and clear stale expansion after filtering", async ({
  page,
}) => {
  const region = await deliverables(page);
  const area = await openArea(page, development);
  const leaf = area
    .locator('section[data-leaf="true"]')
    .filter({
      has: page.getByRole("button", { name: /^Show \d+ more$/ }),
    })
    .first();
  const grid = leaf.locator("ul[data-secretariat-cards]");
  const more = leaf.getByRole("button", { name: /^Show \d+ more$/ });
  await expect(grid.locator(":scope > li")).toHaveCount(6);
  const title = await leaf.locator("article h4").first().innerText();
  await more.scrollIntoViewIfNeeded();
  const increment = Number((await more.innerText()).match(/\d+/)![0]);
  const top = (await grid.locator(":scope > li").first().boundingBox())!.y;
  await more.click();
  await expect(grid.locator(":scope > li")).toHaveCount(6 + increment);
  await expect
    .poll(async () =>
      Math.abs(
        (await grid.locator(":scope > li").first().boundingBox())!.y - top,
      ),
    )
    .toBeLessThan(3);
  await leaf.getByRole("button", { name: "Show fewer", exact: true }).click();
  await expect(grid.locator(":scope > li")).toHaveCount(6);
  const heading = leaf.locator(":scope > :is(h4,h5,h6)");
  await expect(heading).toBeFocused();
  const offset = await leaf.evaluate((section) =>
    Number.parseFloat(getComputedStyle(section).scrollMarginTop),
  );
  await expectAligned(heading, offset);
  await more.click();
  await region.getByRole("searchbox").fill(title);
  await expect(region.locator('section[data-expanded="true"]')).toHaveCount(0);
  await region
    .getByRole("button", { name: /^Expand / })
    .first()
    .click();
  await expect(
    region.getByRole("button", { name: "Show fewer", exact: true }),
  ).toHaveCount(0);
});

test("historical deliverables keep mandate fallback but omit unavailable subprogramme details", async ({
  page,
}) => {
  const region = await deliverables(page);
  const title =
    "Reduced spatial inequality and poverty in communities across the urban-rural continuum";
  await region.getByRole("searchbox").fill(title);
  await region
    .getByRole("button", { name: /^Expand / })
    .first()
    .click();
  const heading = region
    .locator('[data-kind="subprogramme"] > :is(h4,h5)')
    .filter({ hasText: title });
  await expect(heading).toBeVisible();
  await expect(heading.getByRole("button", { name: /^Details:/ })).toHaveCount(
    0,
  );
  await expect(
    heading.getByRole("link", { name: /^Mandates/ }),
  ).toHaveAttribute("href", /section=15/);
});

test("long headings leave reading room on small screens and regain stickiness when space returns", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/");
  const area = await openArea(
    page,
    "Drug control, crime prevention and combating terrorism",
  );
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
