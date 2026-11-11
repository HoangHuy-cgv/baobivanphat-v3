import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";

import {
  expect,
  test,
  type Browser,
  type Page,
} from "@playwright/test";

import { establishSession, resetFixture } from "./fixture.ts";

const DIRECTOR_PHONE = "0901000003";
const ACCOUNTANT_PHONE = "0901000002";
const SALES_PHONE = "0901000004";
const WAREHOUSE_PHONE = "0901000001";
const RUN_DIR = path.resolve(import.meta.dirname, "../../test-results/evidence/sales");
if (!existsSync(RUN_DIR)) {
  mkdirSync(RUN_DIR, { recursive: true });
}

async function shot(page: Page, name: string): Promise<void> {
  await page.screenshot({ path: path.join(RUN_DIR, `${name}.png`) });
}

function api(page: Page, method: string, url: string, body?: unknown): Promise<{ status: number; [key: string]: any }> {
  return page.evaluate(
    async ({ method: requestMethod, url: requestUrl, body: requestBody }) => {
      const response = await fetch(requestUrl, {
        method: requestMethod,
        headers: { "content-type": "application/json" },
        body: requestBody === undefined ? undefined : JSON.stringify(requestBody),
      });
      const answer = (await response.json().catch(() => ({}))) as Record<string, unknown>;
      return { status: response.status, ...answer };
    },
    { method, url, body },
  );
}

async function newPage(browser: Browser, phone: string): Promise<Page> {
  const context = await browser.newContext();
  const page = await context.newPage();
  await establishSession(page, phone);
  return page;
}

async function salesIdOf(page: Page, phone: string): Promise<string> {
  const answer = await api(page, "GET", "/api/access/employees");
  expect(answer.status).toBe(200);
  const row = (answer.employees as { id: string; phone: string }[]).find((entry) => entry.phone === phone);
  expect(row).toBeTruthy();
  return row?.id as string;
}

async function seedCatalog(page: Page, stamp: number, colour: string, name: string): Promise<{ productId: string }> {
  const material = await api(page, "POST", "/api/catalog/materials", { name: `Mang test ${stamp} ${colour}` });
  expect(material.status).toBe(201);
  const product = await api(page, "POST", "/api/catalog/products", {
    name: `${name} ${stamp}`,
    productGroup: "tui_ngcs",
    printType: "silk_screen",
    pouchStyle: "stand_up_pouch",
    sealType: "back_center",
    closure: "spout",
    features: [],
    handleType: "none",
    cutPitchMm: "200",
    webWidthMm: "700",
    finishedWidthMm: "350",
    lengthMm: "240",
    widthMm: "160",
    thicknessMic: "60",
    bottomGussetMm: "40",
    sideGussetMm: "",
    sizeClass: "large",
    colour,
    sellingPrice: "",
  });
  expect(product.status).toBe(201);
  const productId = product.product.id as string;
  const bom = await api(page, "POST", `/api/catalog/products/${productId}/bom`, {
    lines: [{ materialId: material.material.id, quantity: "1" }],
  });
  expect(bom.status).toBe(200);
  expect(bom.changed).toBe(1);
  return { productId };
}

async function seedCustomer(page: Page, stamp: number, salespersonId: string): Promise<string> {
  const partner = await api(page, "POST", "/api/catalog/partners", {
    name: `An Nhien ${stamp}`,
    roles: ["customer"],
    customerPaymentMode: "prepaid",
    salespersonId,
  });
  expect(partner.status).toBe(201);
  return partner.partner.id as string;
}

function firstLineId(order: { lines?: { id: string }[] }): string {
  const lineId = order.lines?.[0]?.id;
  if (!lineId) throw new Error("the order carries no line");
  return lineId;
}

async function createDraft(
  page: Page,
  customerId: string,
  productId: string,
  label: string,
): Promise<{ code: string; id: string; lineId: string }> {
  await page.goto("/sales");
  await page.getByTestId("sales-tab-open").click();
  await page.getByTestId("open-create-order").click();
  await expect(page.getByTestId("create-order")).toBeVisible();
  await page.getByTestId("create-order-customer").selectOption(customerId);
  await page.getByTestId("create-order-brand").fill("An Nhien");
  await page.getByTestId("create-line-product").selectOption(productId);
  await page.getByTestId("create-line-add").click();
  await page.getByTestId("create-order-line").getByTestId("create-line-quantity").fill("1000");
  const [response] = await Promise.all([
    page.waitForResponse(
      (candidate) =>
        new URL(candidate.url()).pathname === "/api/sales/orders" &&
        candidate.request().method() === "POST",
    ),
    page.getByTestId("create-order-submit").click(),
  ]);
  expect(response.status()).toBe(201);
  const posted = response.request().postDataJSON() as {
    customerId?: string;
    brand?: string;
    orderType?: string;
    lines?: { productId: string; quantity: string; unitPrice: string }[];
    note?: string;
  };
  expect(posted).toEqual({
    customerId,
    brand: "An Nhien",
    orderType: "",
    lines: [{ productId, quantity: "1000", unitPrice: "" }],
  });
  expect(posted.note).toBeUndefined();
  const body = (await response.json()) as { order: { code: string; id: string; lines: { id: string }[] } };
  expect(body.order.code).toMatch(/^DH-\d{4}-\d{3}$/);
  console.log(`${label}: draft ${response.status()} ${body.order.code}`);
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("create-order")).toBeHidden();
  return { code: body.order.code, id: body.order.id, lineId: firstLineId(body.order) };
}

test.beforeAll(() => {
  mkdirSync(RUN_DIR, { recursive: true });
});

test("S1-S2-S8-S9 draft to sale, white ledger, quantity lock", async ({ browser, request }) => {
  test.setTimeout(240_000);
  await resetFixture(request);
  const stamp = Date.now();

  const director = await newPage(browser, DIRECTOR_PHONE);
  const sellerId = await salesIdOf(director, SALES_PHONE);
  const catalog = await seedCatalog(director, stamp, "red", "Tui NGCS do lon");
  const customerId = await seedCustomer(director, stamp, sellerId);
  await director.context().close();

  const sales = await newPage(browser, SALES_PHONE);
  const draft = await createDraft(sales, customerId, catalog.productId, "S1 draft");
  await sales.getByTestId("sales-search").fill("An Nhien");
  const row = sales.locator(`[data-testid="sales-row"][data-order-code="${draft.code}"]`);
  await expect(row).toBeVisible();
  await expect(row.getByTestId("sales-row-state")).toContainText("Báo giá nháp");
  await expect(sales.getByTestId("sales-tab-open")).toHaveText("Đang xử lý");
  await expect(sales.getByTestId("sales-tab-done")).toHaveText("Hoàn thành");
  await expect(sales.getByTestId("sales-tab-cancel")).toHaveText("Đã hủy");
  await expect(sales.getByTestId("sales-search")).toHaveAttribute("placeholder", "Tìm khách hàng, nhãn, mã");
  await expect(sales.getByRole("columnheader", { name: "STT" })).toHaveCount(0);
  await expect(row.getByTestId("sales-row-name")).toContainText(`Tui NGCS do lon ${stamp}`);
  await expect(row.getByTestId("sales-row-qty")).toContainText("1.000 túi");
  await sales.getByTestId("sales-search").fill(draft.code);
  await expect(row).toBeVisible();
  await shot(sales, "s1-list");

  await row.click();
  await expect(sales.getByTestId("sales-drawer")).toBeVisible();
  await expect(sales.getByTestId("sales-drawer")).toHaveAttribute("data-order-code", draft.code);
  const ledgerRow = sales.getByTestId("sales-ledger-row").first();
  await expect(ledgerRow.getByTestId("ledger-ordered")).toContainText("1.000");
  await expect(ledgerRow.getByText("Nhận")).toHaveCount(0);
  await expect(sales.locator(".order-progress")).toHaveCount(0);
  await sales.getByTestId("sales-detail-design").click();
  await expect(sales.getByTestId("sales-design-zoom")).toBeVisible();
  await sales.keyboard.press("Escape");
  await expect(sales.getByTestId("sales-design-zoom")).toHaveCount(0);
  await expect(sales.getByTestId("sales-drawer")).toBeVisible();
  await expect(sales.getByTestId("sales-edit")).toBeVisible();
  await expect(sales.getByRole("button", { name: "In" })).toBeVisible();
  await sales.getByTestId("sales-edit").click();
  await expect(sales.getByTestId("sales-edit-form")).toBeVisible();
  await sales.getByTestId("sales-edit-cancel").click();
  await expect(sales.getByTestId("sales-drawer")).toBeVisible();
  await shot(sales, "s8-white-ledger");

  const director2 = await newPage(browser, DIRECTOR_PHONE);
  const priced = await api(director2, "POST", `/api/sales/orders/${draft.id}/price`, {
    lineId: draft.lineId,
    unitPrice: 9400,
  });
  expect(priced.status).toBe(200);
  const setPrice = await api(director2, "PATCH", `/api/catalog/products/${catalog.productId}`, {
    sellingPrice: "9400",
  });
  expect(setPrice.status).toBe(200);
  const filed = await api(director2, "POST", `/api/sales/orders/${draft.id}/design-file`, {
    key: "design/tui-ngcs.png",
  });
  expect(filed.status).toBe(200);
  await director2.context().close();

  await sales.reload();
  await sales.getByTestId("sales-search").fill("An Nhien");
  await sales.locator(`[data-testid="sales-row"][data-order-code="${draft.code}"]`).click();
  await expect(sales.getByTestId("sales-drawer")).toBeVisible();
  const [confirmResponse] = await Promise.all([
    sales.waitForResponse(
      (candidate) =>
        new URL(candidate.url()).pathname === `/api/sales/orders/${draft.id}/confirm` &&
        candidate.request().method() === "POST",
    ),
    sales.getByTestId("sales-confirm").click(),
  ]);
  expect(confirmResponse.status()).toBe(200);
  const confirmed = (await confirmResponse.json()) as {
    order: { state: string; orderTotal: number; orderReceivable: number };
  };
  expect(confirmed.order.state).toBe("sale");
  expect(confirmed.order.orderTotal).toBe(10_152_000);
  expect(confirmed.order.orderReceivable).toBe(10_152_000);
  console.log(`S2 confirm: 200 sale, receivable ${confirmed.order.orderReceivable}`);
  await expect(sales.getByTestId("sales-detail-state")).toContainText("Đã chốt");
  await expect(sales.getByTestId("sales-edit")).toHaveCount(0);
  await sales.keyboard.press("Escape");
  await expect(sales.getByTestId("sales-drawer")).toBeHidden();
  await sales.getByTestId("sales-tab-done").click();
  await expect(sales.locator(`[data-testid="sales-row"][data-order-code="${draft.code}"]`)).toHaveCount(0);
  await sales.getByTestId("sales-tab-open").click();
  await expect(sales.locator(`[data-testid="sales-row"][data-order-code="${draft.code}"]`)).toBeVisible();
  await shot(sales, "s2-after-confirm");

  await sales.context().close();
});

test("sales refusals: gates, tiers, cancel rights, screen rights", async ({ browser, request }) => {
  test.setTimeout(240_000);
  await resetFixture(request);
  const stamp = Date.now();

  const director = await newPage(browser, DIRECTOR_PHONE);
  const sellerId = await salesIdOf(director, SALES_PHONE);
  const main = await seedCatalog(director, stamp, "red", "Tui NGCS do lon");
  const mixedSeed = await seedCatalog(director, stamp, "black", "Tui NGCS den lon");
  const reprintSeed = await seedCatalog(director, stamp, "yellow", "Tui NGCS vang lon");
  const customerId = await seedCustomer(director, stamp, sellerId);

  const sales = await newPage(browser, SALES_PHONE);
  const draft = await createDraft(sales, customerId, main.productId, "refusal draft");

  async function confirmAs(role: Page, id: string): Promise<{ status: number; error?: string }> {
    return api(role, "POST", `/api/sales/orders/${id}/confirm`);
  }

  const missingPrice = await confirmAs(sales, draft.id);
  expect(missingPrice.status).toBe(400);
  expect(missingPrice.error).toBe("line_missing_price");
  console.log(`refusal: confirm unpriced 400 ${missingPrice.error}`);

  const salesPrice = await api(sales, "POST", `/api/sales/orders/${draft.id}/price`, {
    lineId: draft.lineId,
    unitPrice: 9400,
  });
  expect(salesPrice.status).toBe(403);
  console.log(`refusal: sales enters price 403`);

  const priced = await api(director, "POST", `/api/sales/orders/${draft.id}/price`, {
    lineId: draft.lineId,
    unitPrice: 9400,
  });
  expect(priced.status).toBe(200);
  await api(director, "PATCH", `/api/catalog/products/${main.productId}`, { sellingPrice: "9400" });

  const noFile = await confirmAs(sales, draft.id);
  expect(noFile.status).toBe(400);
  expect(noFile.error).toBe("missing_design_file");
  console.log(`refusal: confirm without design file 400 ${noFile.error}`);

  const noBrandDraft = await api(sales, "POST", "/api/sales/orders", {
    customerId,
    lines: [{ productId: main.productId, quantity: 10 }],
    designFileKey: "design/x.png",
  });
  expect(noBrandDraft.status).toBe(400);
  expect(noBrandDraft.error).toBe("missing_brand");
  console.log(`refusal: confirm without brand 400 ${noBrandDraft.error}`);

  const pouch = await api(director, "POST", "/api/catalog/products", {
    name: `Tui ghep ${stamp}`,
    productGroup: "laminated_pouch",
    printType: "rotogravure",
    pouchStyle: "three_side_seal",
    sealType: "none",
    closure: "open",
    features: [],
    handleType: "none",
    cutPitchMm: "200",
    webWidthMm: "700",
    finishedWidthMm: "350",
    lengthMm: "300",
    widthMm: "200",
    thicknessMic: "50",
    bottomGussetMm: "",
    sideGussetMm: "",
    sizeClass: "",
    colour: "",
    sellingPrice: "5000",
  });
  expect(pouch.status).toBe(201);
  const pouchId = pouch.product.id as string;
  const material = await api(director, "POST", "/api/catalog/materials", { name: `Mang ghep ${stamp}` });
  const bom = await api(director, "POST", `/api/catalog/products/${pouchId}/bom`, {
    lines: [{ materialId: (material.material as { id: string }).id, quantity: "1" }],
  });
  expect(bom.status).toBe(200);
  expect(bom.changed).toBe(1);

  const mixedBase = await api(sales, "POST", "/api/sales/orders", {
    customerId,
    brand: "An Nhien",
    designFileKey: "design/x.png",
    lines: [{ productId: mixedSeed.productId, quantity: 10 }],
  });
  expect(mixedBase.status).toBe(201);
  const mixedId = (mixedBase.order as { id: string }).id;
  const mixedLine = firstLineId(mixedBase.order as { lines: { id: string }[] });
  const mixedPriced = await api(director, "POST", `/api/sales/orders/${mixedId}/price`, {
    lineId: mixedLine,
    unitPrice: 9400,
  });
  expect(mixedPriced.status).toBe(200);
  await api(director, "PATCH", `/api/catalog/products/${mixedSeed.productId}`, { sellingPrice: "9400" });
  const patched = await api(sales, "PATCH", `/api/sales/orders/${mixedId}`, {
    lines: [
      { id: mixedLine, productId: mixedSeed.productId, quantity: 10, unitPrice: 9400 },
      { productId: pouchId, quantity: 10, unitPrice: 5000, route: "in_house" },
    ],
  });
  expect(patched.status).toBe(200);
  const mixed = await confirmAs(sales, mixedId);
  expect(mixed.status).toBe(400);
  expect(mixed.error).toBe("mixed_route");
  console.log(`refusal: confirm mixed routes 400 ${mixed.error}`);

  const reprint = await api(sales, "POST", "/api/sales/orders", {
    customerId,
    brand: "An Nhien",
    orderType: "reprint",
    designFileKey: "design/x.png",
    lines: [{ productId: reprintSeed.productId, quantity: 10 }],
  });
  expect(reprint.status).toBe(201);
  const reprintId = (reprint.order as { id: string }).id;
  const reprintLine = firstLineId(reprint.order as { lines: { id: string }[] });
  const reprintPriced = await api(director, "POST", `/api/sales/orders/${reprintId}/price`, {
    lineId: reprintLine,
    unitPrice: 9400,
  });
  expect(reprintPriced.status).toBe(200);
  await api(director, "PATCH", `/api/catalog/products/${reprintSeed.productId}`, { sellingPrice: "9400" });
  const reprintAnswer = await confirmAs(sales, reprintId);
  expect(reprintAnswer.status).toBe(409);
  expect(reprintAnswer.error).toBe("reprint_lock_unresolved");
  console.log(`refusal: reprint without completed order 409 ${reprintAnswer.error}`);

  await api(director, "POST", `/api/sales/orders/${draft.id}/design-file`, { key: "design/x.png" });
  const confirmed = await confirmAs(director, draft.id);
  expect(confirmed.status).toBe(200);

  const accountant = await newPage(browser, ACCOUNTANT_PHONE);
  const noted = await api(accountant, "POST", `/api/sales/orders/${draft.id}/note-purchase`);
  expect(noted.status).toBe(200);

  const salesTier1 = await api(sales, "PATCH", `/api/sales/orders/${draft.id}`, {
    reason: "sua",
    lines: [{ id: draft.lineId, productId: main.productId, quantity: 900 }],
  });
  expect(salesTier1.status).toBe(403);
  const accountantTier1 = await api(accountant, "PATCH", `/api/sales/orders/${draft.id}`, {
    reason: "sua",
    lines: [{ id: draft.lineId, productId: main.productId, quantity: 900 }],
  });
  expect(accountantTier1.status).toBe(400);
  expect(accountantTier1.error).toBe("line_locked_by_child");
  console.log("refusal: sales confirmed edit 403; accountant after purchase note 400 line_locked_by_child");

  const salesCancel = await api(sales, "POST", `/api/sales/orders/${draft.id}/cancel`);
  expect(salesCancel.status).toBe(403);
  console.log(`refusal: cancel confirmed by sales 403`);

  const blockedCancel = await api(director, "POST", `/api/sales/orders/${draft.id}/cancel`);
  expect(blockedCancel.status).toBe(409);
  expect(blockedCancel.error).toBe("live_children");
  const live = (blockedCancel.children as { kind: string }[])[0]?.kind;
  expect(live).toBe("purchase_order");
  console.log(`refusal: cancel with live child 409 live_children`);

  await director.goto("/sales");
  await director.getByTestId("sales-tab-open").click();
  const saleRow = director.locator(`[data-testid="sales-row"][data-order-id="${draft.id}"]`);
  await saleRow.click();
  await expect(director.getByTestId("sales-drawer")).toBeVisible();
  const [uiCancel] = await Promise.all([
    director.waitForResponse(
      (candidate) =>
        new URL(candidate.url()).pathname === `/api/sales/orders/${draft.id}/cancel` &&
        candidate.request().method() === "POST",
    ),
    director.getByTestId("sales-cancel").click(),
  ]);
  expect(uiCancel.status()).toBe(409);
  await expect(director.getByTestId("action-strip")).toContainText("live_children");
  await expect(director.getByTestId("action-children")).toContainText("Đơn mua hàng");
  console.log(`refusal: drawer lists the open purchase child`);

  const hired = await api(director, "POST", "/api/access/employees", {
    name: `Kinh doanh hai ${stamp}`,
    phone: `0902${String(stamp).slice(-6)}`,
    role: "sales",
  });
  expect(hired.status).toBe(201);
  const crossRead = await api(sales, "GET", `/api/sales/orders/${draft.id}`);
  expect(crossRead.status).toBe(200);
  const otherPhone = `0902${String(stamp).slice(-6)}`;
  const other = await browser.newContext();
  const otherPage = await other.newPage();
  await establishSession(otherPage, otherPhone);
  const otherList = await api(otherPage, "GET", "/api/sales/orders");
  expect(otherList.status).toBe(200);
  expect(otherList.orders).toEqual([]);
  const otherRead = await api(otherPage, "GET", `/api/sales/orders/${draft.id}`);
  expect(otherRead.status).toBe(403);
  console.log(`refusal: cross-book read 403, list hides other book`);
  await other.close();

  const warehouse = await newPage(browser, WAREHOUSE_PHONE);
  await warehouse.goto("/sales");
  await expect(warehouse.getByTestId("screen-refusal")).toBeVisible();
  await expect(warehouse.getByTestId("screen-refusal-back")).toBeVisible();
  const warehouseApi = await api(warehouse, "GET", "/api/sales/orders");
  expect(warehouseApi.status).toBe(403);
  console.log(`refusal: warehouse opens sales, page refuses and API 403`);
  await shot(warehouse, "refusal-screen");

  await director.context().close();
  await sales.context().close();
  await accountant.context().close();
  await warehouse.context().close();
});

test("confirmed edit history writes one row per field", async ({ browser, request }) => {
  test.setTimeout(240_000);
  await resetFixture(request);
  const stamp = Date.now();

  const director = await newPage(browser, DIRECTOR_PHONE);
  const sellerId = await salesIdOf(director, SALES_PHONE);
  const catalog = await seedCatalog(director, stamp, "red", "Tui NGCS do lon");
  const customerId = await seedCustomer(director, stamp, sellerId);

  const sales = await newPage(browser, SALES_PHONE);
  const draft = await createDraft(sales, customerId, catalog.productId, "history draft");

  await api(director, "POST", `/api/sales/orders/${draft.id}/price`, {
    lineId: draft.lineId,
    unitPrice: 9400,
  });
  await api(director, "PATCH", `/api/catalog/products/${catalog.productId}`, { sellingPrice: "9400" });
  await api(director, "POST", `/api/sales/orders/${draft.id}/design-file`, { key: "design/x.png" });
  const confirmed = await api(director, "POST", `/api/sales/orders/${draft.id}/confirm`);
  expect(confirmed.status).toBe(200);

  const edit = await api(director, "PATCH", `/api/sales/orders/${draft.id}`, {
    reason: "khach doi",
    lines: [{ id: draft.lineId, productId: catalog.productId, quantity: 1200, unitPrice: 9500 }],
  });
  expect(edit.status).toBe(200);
  expect(edit.changed).toBe(2);
  const history = await api(director, "GET", `/api/sales/orders/${draft.id}/history`);
  expect(history.status).toBe(200);
  const lineHistories = (history.lines as { history: { field: string; before: string | null; after: string | null }[] }[]).flatMap(
    (entry) => entry.history,
  );
  const editRows = lineHistories.filter(
    (row) =>
      (row.field === "quantity" && row.before === "1000" && row.after === "1200") ||
      (row.field === "unit_price" && row.before === "9400" && row.after === "9500"),
  );
  expect(editRows.length).toBe(2);
  console.log(`confirmed edit: one two-field edit, two change rows`);

  await director.context().close();
  await sales.context().close();
});
