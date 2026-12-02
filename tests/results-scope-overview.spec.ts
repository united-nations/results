import { test, expect } from "@playwright/test";

for (const width of [1440, 390]) {
  test(`compact lists and modal map filter results at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("/secretariat/results/?view=current");
    const what = page.getByRole("region", { name: "What we do", exact: true });
    const who = page.getByRole("region", {
      name: "Who we do it for",
      exact: true,
    });
    const where = page.getByRole("region", {
      name: "Where we do it",
      exact: true,
    });
    await expect(where.getByTestId("results-location-map")).toBeVisible();
    await expect(who).not.toContainText("Counts overlap");
    await expect(
      what.getByRole("button", { name: "Other", exact: true }),
    ).toHaveCount(0);
    await expect(
      who.getByRole("button", { name: "Unclassified", exact: true }),
    ).toHaveCount(0);
    await expect(page.getByText(/The boundaries and names shown/)).toHaveCount(
      0,
    );
    await expect(
      page.getByRole("button", {
        name: /Filter results by country|Global coverage/,
      }),
    ).toHaveCount(0);
    const priority = "Maintenance of international peace and security";
    await what.getByRole("button", { name: priority, exact: true }).click();
    await expect(
      page.getByRole("button", {
        name: `Remove priority area filter: ${priority}`,
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      who.getByRole("button", { name: "Member States in Africa", exact: true }),
    ).toBeHidden();
    await who.locator("summary").click();
    await who
      .getByRole("button", { name: "Member States in Africa", exact: true })
      .click();
    await expect(
      page.getByRole("button", {
        name: "Remove beneficiary filter: Member States in Africa",
        exact: true,
      }),
    ).toBeVisible();
    if (width === 1440) {
      const boxes = await Promise.all(
        [what, who, where].map((section) => section.boundingBox()),
      );
      expect(Math.abs(boxes[0]!.y - boxes[1]!.y)).toBeLessThan(2);
      expect(Math.abs(boxes[0]!.y - boxes[2]!.y)).toBeLessThan(2);
      expect(
        await what
          .getByRole("button")
          .evaluateAll((buttons) =>
            Math.max(
              ...buttons.map((button) => button.getBoundingClientRect().height),
            ),
          ),
      ).toBeLessThanOrEqual(34);
      expect(Math.abs(boxes[0]!.width - boxes[2]!.width)).toBeLessThan(2);
    }
    const expand = page.getByRole("button", { name: "Expand results map" });
    await expand.focus();
    await page.keyboard.press("Enter");
    const modal = page.getByRole("dialog", {
      name: "Where we do it",
      exact: true,
    });
    await expect(modal).toBeVisible();
    await expect(
      modal.getByText(/The boundaries and names shown/),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(modal).toHaveCount(0);
    await expect(expand).toBeFocused();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    await page.screenshot({
      path: `/tmp/results-overview-${width}.png`,
      fullPage: true,
    });
  });
}

test("expanded map selects a country and returns to achievements", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/secretariat/results/?view=current");
  await page.getByRole("button", { name: "Expand results map" }).click();
  const modal = page.getByRole("dialog", {
    name: "Where we do it",
    exact: true,
  });
  const countries = modal.locator("svg path:not([style*='--color-muted'])");
  await expect(countries.first()).toBeVisible();
  const point = await countries.evaluateAll((paths) => {
    for (const path of paths) {
      if (!(path instanceof SVGPathElement)) continue;
      const box = path.getBBox(),
        matrix = path.getScreenCTM();
      if (!matrix || box.width < 8 || box.height < 8) continue;
      const p = new DOMPoint(
        box.x + box.width / 2,
        box.y + box.height / 2,
      ).matrixTransform(matrix);
      if (document.elementFromPoint(p.x, p.y) === path)
        return { x: p.x, y: p.y };
    }
  });
  expect(point).toBeDefined();
  await page.mouse.click(point!.x, point!.y);
  await modal
    .getByRole("button", { name: "Show results", exact: true })
    .click();
  await expect(modal).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: /^Remove location filter:/ }),
  ).toBeVisible();
});

for (const width of [1024, 1280, 1440, 1920, 390]) {
  test(`stacked bars share filters with lists and align with the map at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("/secretariat/results/?view=current");
    const what = page.getByRole("region", { name: "What we do", exact: true });
    const who = page.getByRole("region", {
      name: "Who we do it for",
      exact: true,
    });
    const where = page.getByRole("region", {
      name: "Where we do it",
      exact: true,
    });
    const priority = "Maintenance of international peace and security";
    await what.getByRole("button", { name: priority, exact: true }).click();
    await page
      .getByRole("radio", { name: "Stacked bars", exact: true })
      .locator("..")
      .click();
    await expect(
      what.getByRole("button", { name: priority, exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(what.getByRole("group")).toBeVisible();
    if (width >= 1024) {
      const a = (await what.boundingBox())!,
        b = (await who.boundingBox())!,
        c = (await where.boundingBox())!;
      expect(Math.abs(a.x - b.x)).toBeLessThan(2);
      expect(b.y).toBeGreaterThan(a.y + a.height);
      expect(c.x).toBeGreaterThan(a.x + a.width);
      expect(Math.abs(c.y - a.y)).toBeLessThan(2);
      expect(a.width / c.width).toBeGreaterThan(2);
      const upperBar = (await what.getByRole("group").boundingBox())!;
      const lowerBar = (await who.getByRole("group").boundingBox())!;
      expect(upperBar.x + upperBar.width).toBeLessThanOrEqual(c.x - 1);
      expect(lowerBar.x + lowerBar.width).toBeLessThanOrEqual(c.x - 1);
      const map = (await where
        .getByTestId("results-location-map")
        .boundingBox())!;
      expect(Math.abs(upperBar.y - map.y)).toBeLessThan(2);
      expect(
        Math.abs(lowerBar.y + lowerBar.height - map.y - map.height),
      ).toBeLessThan(2);
    }
    await page.screenshot({
      path: `/tmp/results-stacked-overview-${width}.png`,
      fullPage: true,
    });
    await who
      .getByRole("button", { name: "Expand Member State groups", exact: true })
      .click();
    await who
      .getByRole("button", { name: "Member States in Africa", exact: true })
      .click();
    await expect(
      page.getByRole("button", {
        name: "Remove beneficiary filter: Member States in Africa",
        exact: true,
      }),
    ).toBeVisible();
    await who
      .getByRole("button", { name: "Back to beneficiary groups", exact: true })
      .click();
    await page
      .getByRole("radio", { name: "Lists", exact: true })
      .locator("..")
      .click();
    await expect(
      who.getByRole("button", { name: "Member States in Africa", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  });
}
