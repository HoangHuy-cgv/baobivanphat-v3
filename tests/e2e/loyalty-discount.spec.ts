import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import { establishSession, expect, resetFixture, test, type Page } from "./fixture.ts";

const DIRECTOR_PHONE = "0901000003";
const SALES_PHONE = "0901000004";
const RUN_DIR = "/home/ubuntu/workspace/repos/work/evidence/sales-discount-v3";

type ApiReply = { status: number; [key: string]: unknown };

function api(page: Page, method: string, url: string, body?: unknown): Promise<ApiReply> {
  return page.evaluate(
    async ({ method, url, body }) => {
      const response = await fetch(url, {
        method,
        headers: { "content-type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const answer = (await response.json().catch(() => ({}))) as Record<string, unknown>;
      return { status: response.status, ...answer };
    },
    { method, url, body },
  );
}

test("L1 loyalty discount drawer: Silver stays 0%, Gold shows 3% on goods with the 50% deposit on the discounted base", async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  await resetFixture(request);
  await establishSession(page, DIRECTOR_PHONE);
  const stamp = Date.now();

  const employees = await api(page, "GET", "/api/access/employees");
  const seller = (employees.employees as { id: string; phone: string }[]).find(
    (entry) => entry.phone === SALES_PHONE,
  );
  if (!seller) throw new Error("seed has no salesperson");

  const material = await api(page, "POST", "/api/catalog/materials", {
    name: `Màng gốc ${stamp} đỏ`,
  });
  expect(material.status).toBe(201);
  const product = await api(page, "POST", "/api/catalog/products", {
    name: `Túi ngcs ưu đãi ${stamp}`,
    productGroup: "tui_ngcs",
    printType: "silk_screen",
    pouchStyle: "stand_up_pouch",
    sealType: "back_center",
    closure: "spout",
    features: [],
    handleType: "none",
    lengthMm: "240",
    widthMm: "160",
    thicknessMic: "60",
    bottomGussetMm: "40",
    sizeClass: "large",
    colour: "red",
    sellingPrice: "1000",
  });
  expect(product.status).toBe(201);
  const productId = (product.product as { id: string }).id;
  const bom = await api(page, "POST", `/api/catalog/products/${productId}/bom`, {
    lines: [{ materialId: (material.material as { id: string }).id, quantity: "1" }],
  });
  expect(bom.status).toBe(200);

  const customer = await api(page, "POST", "/api/catalog/partners", {
    name: `Khách quen ${stamp}`,
    brands: [`Quen ${stamp}`],
    roles: ["customer"],
    customerPaymentMode: "prepaid",
    salespersonId: seller.id,
  });
  expect(customer.status).toBe(201);
  const customerId = (customer.partner as { id: string }).id;

  const makeOrder = async (quantity: number): Promise<{ id: string; code: string }> => {
    const created = await api(page, "POST", "/api/sales/orders", {
      customerId,
      brand: `Quen ${stamp}`,
      orderType: "new_print",
      designFileKey: "design/loyalty.png",
      lines: [{ productId, quantity, unitPrice: 1000 }],
    });
    expect(created.status).toBe(201);
    return created.order as { id: string; code: string };
  };

  const silver = await makeOrder(100_000);
  const gold = await makeOrder(10_000);

  await page.goto(`/sales?open=${silver.id}`);
  await expect(page.getByTestId("sales-view-lines")).toBeVisible();
  await expect(page.getByTestId("sales-money-total")).toContainText("108.000.000 đ");
  await expect(page.getByTestId("sales-money-discount")).toHaveCount(0);

  await page.goto(`/sales?open=${gold.id}`);
  await expect(page.getByTestId("sales-view-lines")).toBeVisible();
  await expect(page.getByText("Chiết khấu khách quen 3%", { exact: true })).toBeVisible();
  await expect(page.getByTestId("sales-money-discount")).toHaveText("-300.000 đ");
  await expect(page.getByTestId("sales-money-total")).toContainText("10.476.000 đ");
  await expect(page.getByText("776.000 đ", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Cọc 50%" }).click();
  await expect(page.getByTestId("sales-pt-amount")).toHaveValue("5.238.000");

  mkdirSync(RUN_DIR, { recursive: true });
  await page.screenshot({ path: path.join(RUN_DIR, "drawer-gold.png"), fullPage: false });
  const aria = await page.locator("body").ariaSnapshot();
  writeFileSync(
    path.join(RUN_DIR, "drawer-gold.aria.json"),
    JSON.stringify({ url: page.url(), order: gold.code, aria }, null, 2),
  );
});
