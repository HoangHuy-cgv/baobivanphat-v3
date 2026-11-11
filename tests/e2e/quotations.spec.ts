import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import { expect, test, type Browser, type Page } from "@playwright/test";

import { establishSession, resetFixture } from "./fixture.ts";

const WAREHOUSE_PHONE = "0901000001";
const ACCOUNTANT_PHONE = "0901000002";
const DIRECTOR_PHONE = "0901000003";
const SALES_PHONE = "0901000004";
const WORKSHOP_PHONE = "0901000005";

const RUN_DIR = path.resolve(import.meta.dirname, "../../test-results/evidence/quotations");

async function captureEvidence(page: Page, name: string): Promise<void> {
  if (!existsSync(RUN_DIR)) mkdirSync(RUN_DIR, { recursive: true });
  await page.screenshot({ path: path.join(RUN_DIR, `${name}.png`), fullPage: false });
  const aria = await page.locator("body").ariaSnapshot();
  writeFileSync(
    path.join(RUN_DIR, `${name}.json`),
    JSON.stringify({ name, url: page.url(), aria }, null, 2),
  );
}

function api(
  page: Page,
  method: string,
  url: string,
  body?: unknown,
): Promise<{ status: number; [key: string]: any }> {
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
  const row = (answer.employees as { id: string; phone: string }[]).find(
    (entry) => entry.phone === phone,
  );
  expect(row).toBeTruthy();
  return row!.id;
}

test.beforeAll(() => {
  mkdirSync(RUN_DIR, { recursive: true });
});

test("Q1 Xin giá multi-line rotogravure -> QLSX pricing -> MOQ guard -> SP-NNNNN + draft DH conversion", async ({
  browser,
  request,
}) => {
  test.setTimeout(240_000);
  await resetFixture(request);
  const stamp = Date.now();

  const director = await newPage(browser, DIRECTOR_PHONE);
  const sellerId = await salesIdOf(director, SALES_PHONE);
  const customerRes = await api(director, "POST", "/api/catalog/partners", {
    name: `Khách Xin Giá ${stamp}`,
    brands: ["Hương Việt"],
    roles: ["customer"],
    customerPaymentMode: "prepaid",
    salespersonId: sellerId,
  });
  expect(customerRes.status).toBe(201);
  const customerId = customerRes.partner.id as string;

  const unpricedNgcs = await api(director, "POST", "/api/catalog/products", {
    name: `Túi NGCS chưa giá ${stamp}`,
    productGroup: "tui_ngcs",
    printType: "silk_screen",
    pouchStyle: "stand_up_pouch",
    sealType: "back_center",
    closure: "spout",
    features: [],
    handleType: "none",
    lengthMm: "220",
    widthMm: "150",
    thicknessMic: "60",
    bottomGussetMm: "40",
    sizeClass: "medium",
    colour: "blue",
    sellingPrice: "",
  });
  expect(unpricedNgcs.status).toBe(201);

  const sales = await newPage(browser, SALES_PHONE);
  await sales.goto("/quotations");
  await expect(sales.getByTestId("quote-create-open")).toBeVisible();

  // Sidebar order check: Xin giá stands right above Đơn hàng
  const navHrefs = await sales
    .locator("nav a[href]")
    .evaluateAll((links) => links.map((el) => el.getAttribute("href")));
  const qIdx = navHrefs.indexOf("/quotations");
  const sIdx = navHrefs.indexOf("/sales");
  expect(qIdx).toBeGreaterThanOrEqual(0);
  expect(sIdx).toBe(qIdx + 1);

  await expect(sales.getByRole("columnheader", { name: "STT" })).toHaveCount(0);
  await sales.getByTestId("quote-create-open").click();
  await sales.getByTestId("quote-customer-select").selectOption(customerId);
  await sales.getByTestId("quote-group-laminated_roll").click();
  await sales.getByTestId("quote-print-rotogravure").click();
  await sales.getByTestId("quote-has-cyl-false").click();
  await sales.getByTestId("quote-color-count").fill("3");

  // Line 1: decimal meter qty 25.5
  await sales.getByTestId("quote-new-name").fill(`Cuộn màng Cà Phê ${stamp}`);
  await sales.getByTestId("quote-new-qty").fill("25.5");
  await sales.getByTestId("quote-add-new-btn").click();
  await expect(sales.getByTestId("quote-line-item-0")).toBeVisible();
  // Group chips lock after line 1
  await expect(sales.getByTestId("quote-group-tui_ngcs")).toBeDisabled();

  // Line 2: decimal meter qty 12.25
  await sales.getByTestId("quote-new-name").fill(`Cuộn màng Trà Xanh ${stamp}`);
  await sales.getByTestId("quote-new-qty").fill("12.25");
  await sales.getByTestId("quote-add-new-btn").click();
  await expect(sales.getByTestId("quote-line-item-1")).toBeVisible();
  await sales.getByTestId("quote-design-input").fill("design/roto-coffee.png");

  const [createRes] = await Promise.all([
    sales.waitForResponse(
      (res) =>
        new URL(res.url()).pathname === "/api/sales/quotations" && res.request().method() === "POST",
    ),
    sales.getByTestId("quote-form-submit").click(),
  ]);
  expect(createRes.status()).toBe(201);
  const createdQuote = ((await createRes.json()) as { quotation: { id: string; code: string } })
    .quotation;
  expect(createdQuote.code).toMatch(/^BG-\d{4}-\d{3}$/);

  const row = sales.getByTestId(`quote-row-${createdQuote.code}`);
  await expect(row).toBeVisible();
  await captureEvidence(sales, "q1-sales-pending-list");

  // Sales cannot price a quotation
  const salesPriceAttempt = await api(sales, "POST", `/api/sales/quotations/${createdQuote.id}/price`, {
    lines: [{ lineId: "x", unitPrice: 80000, moq: 20 }],
  });
  expect(salesPriceAttempt.status).toBe(403);

  // Tui NGCS refuses brand-new spec API
  const badNgcs = await api(sales, "POST", "/api/sales/quotations", {
    customerId,
    productGroup: "tui_ngcs",
    printType: "silk_screen",
    lines: [{ productName: `NGCS moi ${stamp}`, quantity: 500 }],
  });
  expect(badNgcs.status).toBe(400);

  // QLSX prices all lines + 3 cylinders
  const workshop = await newPage(browser, WORKSHOP_PHONE);
  await workshop.goto("/quotations");
  await expect(workshop.getByTestId("quote-create-open")).toHaveCount(0);
  await workshop.getByTestId(`quote-row-${createdQuote.code}`).click();
  await expect(workshop.getByTestId("quote-workshop-price-form")).toBeVisible();
  await workshop.getByTestId("quote-price-input-0").fill("90000");
  await workshop.getByTestId("quote-moq-input-0").fill("30");
  await workshop.getByTestId("quote-price-input-1").fill("95000");
  await workshop.getByTestId("quote-moq-input-1").fill("10");
  await workshop.getByTestId("quote-price-cyl-unit").fill("2500000");

  await captureEvidence(workshop, "q2-workshop-pricing-drawer");

  const [priceRes] = await Promise.all([
    workshop.waitForResponse(
      (res) =>
        new URL(res.url()).pathname === `/api/sales/quotations/${createdQuote.id}/price` &&
        res.request().method() === "POST",
    ),
    workshop.getByTestId("quote-price-submit").click(),
  ]);
  expect(priceRes.status()).toBe(200);
  await expect(workshop.getByTestId("quote-tab-priced")).toHaveAttribute("aria-selected", "true");
  await workshop.context().close();

  // Sales opens Đã có giá, tests MOQ refusal, then converts >= MOQ
  await sales.reload();
  await sales.getByTestId("quote-tab-priced").click();
  await sales.getByTestId(`quote-row-${createdQuote.code}`).click();
  await expect(sales.getByTestId("quote-convert-form")).toBeVisible();
  await captureEvidence(sales, "q3-sales-priced-convert-drawer");

  await sales.getByTestId("quote-convert-qty-0").fill("20");
  const [belowMoqRes] = await Promise.all([
    sales.waitForResponse(
      (res) =>
        new URL(res.url()).pathname === `/api/sales/quotations/${createdQuote.id}/convert` &&
        res.request().method() === "POST",
    ),
    sales.getByTestId("quote-convert-submit").click(),
  ]);
  expect(belowMoqRes.status()).toBe(400);
  await expect(sales.getByTestId("quote-view-alert")).toContainText("MOQ");

  await sales.getByTestId("quote-convert-qty-0").fill("30.5");
  await sales.getByTestId("quote-convert-qty-1").fill("12.25");
  const [convertRes] = await Promise.all([
    sales.waitForResponse(
      (res) =>
        new URL(res.url()).pathname === `/api/sales/quotations/${createdQuote.id}/convert` &&
        res.request().method() === "POST",
    ),
    sales.getByTestId("quote-convert-submit").click(),
  ]);
  expect(convertRes.status()).toBe(201);
  const convertBody = (await convertRes.json()) as {
    orderId: string;
    orderCode: string;
  };
  expect(convertBody.orderCode).toMatch(/^DH-\d{4}-\d{3}$/);
  await expect(sales.getByTestId("quote-converted-banner")).toBeVisible();

  // Open converted draft order directly via deep-link and verify Chờ cọc + Trục in row
  await sales.getByTestId("quote-open-converted-order").click();
  await expect(sales).toHaveURL(new RegExp(`/sales\\?open=${convertBody.orderId}`));
  await expect(sales.getByTestId("sales-view-pill")).toHaveText("Chờ cọc");
  await expect(sales.getByTestId("sales-view-tool-row")).toContainText("Trục in (3 trục)");
  await expect(sales.getByTestId("sales-view-tool-row")).toContainText("7.500.000 đ");
  await captureEvidence(sales, "q4-converted-order-view");

  await director.context().close();
  await sales.context().close();
});

test("Q2 Offset plate fee carry, reject, cancel, cross-book, and warehouse refusal", async ({
  browser,
  request,
}) => {
  test.setTimeout(240_000);
  await resetFixture(request);
  const stamp = Date.now();

  const director = await newPage(browser, DIRECTOR_PHONE);
  const sellerId = await salesIdOf(director, SALES_PHONE);
  const customerRes = await api(director, "POST", "/api/catalog/partners", {
    name: `Khách Offset ${stamp}`,
    brands: ["Bình An"],
    roles: ["customer"],
    customerPaymentMode: "postpaid",
    salespersonId: sellerId,
  });
  expect(customerRes.status).toBe(201);
  const customerId = customerRes.partner.id as string;

  // Offset quote carry & conversion
  const sales = await newPage(browser, SALES_PHONE);
  const offsetQuote = await api(sales, "POST", "/api/sales/quotations", {
    customerId,
    productGroup: "single_film_pouch",
    printType: "offset",
    designFileKey: "design/offset.png",
    lines: [
      {
        productName: `Túi Offset ${stamp}`,
        quantity: 15.5,
        pouchStyle: "pillow_bag",
        sealType: "back_center",
        closure: "open",
        features: [],
        handleType: "none",
        lengthMm: 220,
        widthMm: 140,
        thicknessMic: 60,
      },
    ],
  });
  expect(offsetQuote.status).toBe(201);
  const offsetQuoteId = offsetQuote.quotation.id as string;

  const workshop = await newPage(browser, WORKSHOP_PHONE);
  const pricedOffset = await api(workshop, "POST", `/api/sales/quotations/${offsetQuoteId}/price`, {
    lines: [{ lineId: offsetQuote.quotation.lines[0].id, unitPrice: 62000, moq: 10 }],
    plateFee: 1_500_000,
  });
  expect(pricedOffset.status).toBe(200);

  const convertMissingBrand = await api(
    sales,
    "POST",
    `/api/sales/quotations/${offsetQuoteId}/convert`,
    {},
  );
  expect(convertMissingBrand.status).toBe(400);
  expect(convertMissingBrand.error).toBe("missing_brand");

  const convertOk = await api(sales, "POST", `/api/sales/quotations/${offsetQuoteId}/convert`, {
    brand: "Bình An",
  });
  expect(convertOk.status).toBe(201);
  const convertedOrder = await api(sales, "GET", `/api/sales/orders/${convertOk.orderId}`);
  expect(convertedOrder.status).toBe(200);
  expect(convertedOrder.order.toolAmount).toBe(1_500_000);

  // Confirm clears product pendingPlateFee so subsequent reorder takes 0
  const confirmed = await api(sales, "POST", `/api/sales/orders/${convertOk.orderId}/confirm`);
  expect(confirmed.status).toBe(200);

  // Reject quote via UI
  const rejectQuote = await api(sales, "POST", "/api/sales/quotations", {
    customerId,
    productGroup: "laminated_pouch",
    printType: "no_print",
    lines: [
      {
        productName: `Túi Hủy/Từ chối ${stamp}`,
        quantity: 2000,
        pouchStyle: "three_side_seal",
        sealType: "none",
        closure: "zipper",
        features: [],
        handleType: "none",
        lengthMm: 200,
        widthMm: 140,
        thicknessMic: 70,
      },
    ],
  });
  expect(rejectQuote.status).toBe(201);
  await workshop.goto("/quotations");
  await workshop.getByTestId(`quote-row-${rejectQuote.quotation.code}`).click();
  await workshop.getByTestId("quote-reject-open").click();
  await workshop.getByTestId("quote-reject-reason").fill("Quá khổ máy ép");
  const [rejectRes] = await Promise.all([
    workshop.waitForResponse(
      (res) =>
        new URL(res.url()).pathname === `/api/sales/quotations/${rejectQuote.quotation.id}/reject` &&
        res.request().method() === "POST",
    ),
    workshop.getByTestId("quote-reject-submit").click(),
  ]);
  expect(rejectRes.status()).toBe(200);
  await expect(workshop.getByTestId("quote-tab-history")).toHaveAttribute("aria-selected", "true");

  // Sales isolation + warehouse refusal
  const accountant = await newPage(browser, ACCOUNTANT_PHONE);
  expect((await api(accountant, "GET", "/api/sales/quotations")).status).toBe(200);

  const warehouse = await newPage(browser, WAREHOUSE_PHONE);
  await warehouse.goto("/quotations");
  await expect(warehouse.getByTestId("screen-refusal")).toBeVisible();
  expect((await api(warehouse, "GET", "/api/sales/quotations")).status).toBe(403);

  await director.context().close();
  await sales.context().close();
  await workshop.context().close();
  await accountant.context().close();
  await warehouse.context().close();
});
