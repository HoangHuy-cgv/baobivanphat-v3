import { expect, test } from "./fixture.ts";

test(
  "M1 mobile: sign-in fits a 390px viewport without horizontal overflow",
  { tag: ["@M1"] },
  async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/sign-in");
    await expect(
      page.getByRole("heading", { name: "Đăng nhập" }),
    ).toBeVisible();
    await expect(page.locator("#phoneNumber")).toBeVisible();
    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
    await page.screenshot({
      path: test.info().outputDir + "/mobile-sign-in.png",
    });
  },
);
