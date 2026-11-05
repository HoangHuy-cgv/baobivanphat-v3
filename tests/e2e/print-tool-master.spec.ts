import { expect, test, type Page } from "@playwright/test";

import { PRINT_TOOL_LOCATIONS } from "../../src/modules/catalog/model/print-tool.ts";
import { TERM } from "../../src/modules/catalog/views/labels.ts";
import { resetFixture } from "./fixture.ts";

const DIRECTOR_PHONE = "0901000003";
const SALES_PHONE = "0901000004";
const TEMP_PASSWORD = "VanPhat!2026";
const NEW_PASSWORD = "VanPhat!2026-doi";

async function signInAndChangePassword(page: Page, phone: string): Promise<void> {
  await page.goto("/sign-in");
  await page.locator("#phoneNumber").fill(phone);
  await page.locator("#password").fill(TEMP_PASSWORD);
  await page.locator('button[type="submit"]').click();
  await expect(page).toHaveURL(/\/change-password$/);
  await page.locator("#currentPassword").fill(TEMP_PASSWORD);
  await page.locator("#newPassword").fill(NEW_PASSWORD);
  await page.locator("#confirmPassword").fill(NEW_PASSWORD);
  await page.locator('button[type="submit"]').click();
  await expect(page).toHaveURL("/");
}

test("print tool: a move rewrites the last place and a stock document is refused", async ({
  browser,
  request,
}) => {
  test.setTimeout(90_000);
  await resetFixture(request);

  const director = await browser.newContext();
  const page = await director.newPage();
  await signInAndChangePassword(page, DIRECTOR_PHONE);
  await page.goto("/catalog");
  await page.getByTestId("catalog-tab-print-tool").click();
  await page.getByTestId("open-create-print-tool").click();
  await expect(page.getByTestId("create-print-tool")).toBeVisible();

  const locationValues = await page
    .getByTestId("create-print-tool-location")
    .locator("option")
    .evaluateAll((options) =>
      options.map((option) => (option as HTMLOptionElement).value).filter((value) => value !== ""),
    );
  expect(locationValues).toEqual([...PRINT_TOOL_LOCATIONS]);
  await expect(page.locator('[data-testid="print-tool-section"] [name="plate"]')).toHaveCount(0);
  await expect(page.locator('[data-testid="print-tool-section"] [name="kind"]')).toHaveCount(0);
  await expect(page.locator('[data-testid="print-tool-section"] [name="paid"]')).toHaveCount(0);
  await expect(page.locator('[data-testid="print-tool-section"] [name="code"]')).toHaveCount(0);

  const customerName = `Khách trục C7 ${Date.now()}`;
  await page.getByTestId("catalog-tab-partner").click();
  await page.getByTestId("open-create-partner").click();
  await page.locator("#create-partner-name").fill(customerName);
  await page.getByTestId("create-partner-btn-customer").click();
  await page.getByTestId("create-partner-submit").click();
  await expect(page.getByTestId("action-strip")).toContainText(/DT-\d{5}/);

  await page.getByTestId("catalog-tab-print-tool").click();
  await page.getByTestId("open-create-print-tool").click();
  const customer = page
    .getByTestId("create-print-tool-customer")
    .locator("option", { hasText: customerName });
  await expect(customer).toHaveCount(1);
  const partnerId = await customer.getAttribute("value");
  await page.getByTestId("create-print-tool-customer").selectOption(partnerId);
  await page.getByTestId("create-print-tool-quantity").fill("4");
  await page.getByTestId("create-print-tool-unit-price").fill("2500000");
  await page.getByTestId("create-print-tool-location").selectOption("vanphat");
  await page.getByTestId("create-print-tool-submit").click();
  await expect(page.getByTestId("action-strip")).toContainText(/CTI-\d{5}/);

  const code = (await page.getByTestId("action-strip").innerText()).match(/CTI-\d{5}/)?.[0] ?? "";
  expect(code).toMatch(/^CTI-\d{5}$/);
  const row = page.locator(`[data-testid="print-tool-row"][data-print-tool-code="${code}"]`);
  await expect(row).toBeVisible();
  await expect(row).toHaveAttribute("data-location", "vanphat");
  await expect(row).toHaveAttribute("data-paid", "false");
  await expect(row.getByTestId("print-tool-paid")).toHaveText(TERM.print_tool_unpaid);

  await row.click();
  await page.getByTestId("edit-print-tool").click();
  await page.getByTestId("edit-print-tool-location").selectOption("at_customer");
  await page.getByTestId("save-print-tool").click();
  await expect(page.getByTestId("change-log-row").first()).toContainText("location");
  await expect(page.getByTestId("change-log-row").first()).toContainText("vanphat");
  await expect(page.getByTestId("change-log-row").first()).toContainText("at_customer");
  const moved = page.locator(`[data-testid="print-tool-row"][data-print-tool-code="${code}"]`);
  await expect(moved).toHaveAttribute("data-location", "at_customer");
  await expect(moved).toHaveAttribute("data-paid", "false");

  const toolId = await moved.getAttribute("data-print-tool-id");
  const stock = await page.evaluate(async (id) => {
    const response = await fetch("/api/catalog/print-tools/stock", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ document: "receipt", printToolId: id, location: "kien_tam" }),
    });
    return { status: response.status, body: (await response.json()) as { error?: string } };
  }, toolId);
  expect(stock.status).toBe(400);
  expect(stock.body.error).toBe("print_tool_not_stock");
  await page.reload();
  await page.getByTestId("catalog-tab-print-tool").click();
  await expect(
    page.locator(`[data-testid="print-tool-row"][data-print-tool-code="${code}"]`),
  ).toHaveAttribute("data-location", "at_customer");
  await page
    .locator(`[data-testid="print-tool-row"][data-print-tool-code="${code}"]`)
    .screenshot({ path: "test-results/c7-print-tool.png" });

  const sales = await browser.newContext();
  const salesPage = await sales.newPage();
  await signInAndChangePassword(salesPage, SALES_PHONE);
  const refused = await salesPage.evaluate(async () => {
    const response = await fetch("/api/catalog/print-tools", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        partnerId: "missing",
        quantity: 1,
        unitPrice: 1,
        location: "vanphat",
      }),
    });
    return { status: response.status, body: (await response.json()) as { error?: string } };
  });
  expect(refused.status).toBe(403);
  expect(refused.body.error).toBe("no_permission");

  console.log(
    `print tool ${code}: location vanphat -> at_customer, paid uncovered, stock ${stock.status} ${stock.body.error}, sales ${refused.status} ${refused.body.error}`,
  );

  await sales.close();
  await director.close();
});
