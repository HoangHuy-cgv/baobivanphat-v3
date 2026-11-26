import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import {
  establishSession,
  expect,
  resetFixture,
  test,
  type APIRequestContext,
  type Browser,
  type Page,
} from "./fixture.ts";

const ACCOUNTANT_PHONE = "0901000002";
const DIRECTOR_PHONE = "0901000003";
const SALES_PHONE = "0901000004";

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

type Reply = Record<string, unknown> & { status: number; error?: string };

type OrderView = {
  id: string;
  code: string;
  lines: { id: string }[];
};

async function api(
  request: APIRequestContext,
  method: string,
  url: string,
  data?: unknown,
): Promise<Reply> {
  const response = await request.fetch(url, {
    method,
    ...(data === undefined ? {} : { data }),
  });
  const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  return { status: response.status(), ...body };
}

function must<T>(value: T | null | undefined, label = "value"): T {
  if (value === null || value === undefined) throw new Error(`missing ${label}`);
  return value;
}

async function newPage(browser: Browser, phone: string): Promise<Page> {
  const context = await browser.newContext();
  const page = await context.newPage();
  await establishSession(page, phone);
  return page;
}

async function captureEvidence(page: Page, name: string): Promise<void> {
  const dir = test.info().outputDir;
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: path.join(dir, `${name}.png`) });
  const aria = await page.locator("body").ariaSnapshot();
  writeFileSync(path.join(dir, `${name}.json`), JSON.stringify({ name, url: page.url(), aria }, null, 2));
}

test("D1-PX delivery note draft, photo, confirm, and refusal", { tag: ["@D1"] }, async ({
  browser,
  request,
}) => {
  test.setTimeout(240_000);
  await resetFixture(request);
  const stamp = Date.now();

  const director = await newPage(browser, DIRECTOR_PHONE);
  const employees = await api(director.request, "GET", "/api/access/employees");
  const sellerId = must(
    (employees.employees as { id: string; phone: string }[]).find(
      (entry) => entry.phone === SALES_PHONE,
    ),
  ).id;

  const creditCustomer = await api(director.request, "POST", "/api/catalog/partners", {
    name: `Công nợ ${stamp}`,
    brands: [`Công nợ ${stamp}`],
    roles: ["customer"],
    customerPaymentMode: "credit",
    salespersonId: sellerId,
  });
  expect(creditCustomer.status).toBe(201);
  const creditCustomerId = must(
    (creditCustomer.partner as { id: string } | undefined),
    "credit customer",
  ).id;

  const postpaidCustomer = await api(director.request, "POST", "/api/catalog/partners", {
    name: `Trả sau ${stamp}`,
    brands: [`Trả sau ${stamp}`],
    roles: ["customer"],
    customerPaymentMode: "postpaid",
    salespersonId: sellerId,
  });
  expect(postpaidCustomer.status).toBe(201);
  const postpaidCustomerId = must(
    (postpaidCustomer.partner as { id: string } | undefined),
    "postpaid customer",
  ).id;

  const productName = `Túi màng đơn ${stamp}`;
  const product = await api(director.request, "POST", "/api/catalog/products", {
    name: productName,
    productGroup: "single_film_pouch",
    printType: "no_print",
    pouchStyle: "flat_open_bag",
    sealType: "back_center",
    closure: "open",
    features: [],
    handleType: "none",
    lengthMm: "240",
    widthMm: "160",
    thicknessMic: "60",
    sellingPrice: "10000",
  });
  expect(product.status).toBe(201);
  const productId = must((product.product as { id: string } | undefined), "product").id;

  const stock = await api(director.request, "POST", "/api/inventory/adjust", {
    itemId: productId,
    warehouse: "van_phat",
    actualQuantity: 1000,
    note: "Seed for the delivery spec",
  });
  expect(stock.status).toBe(201);

  const creditOrder = await api(director.request, "POST", "/api/sales/orders", {
    customerId: creditCustomerId,
    brand: `Công nợ ${stamp}`,
    lines: [{ productId, quantity: 600, unitPrice: 10000 }],
  });
  expect(creditOrder.status).toBe(201);
  const credit = must((creditOrder.order as OrderView | undefined), "credit order");
  const creditLineId = must(credit.lines[0], "credit line").id;
  expect(
    (await api(director.request, "POST", `/api/sales/orders/${credit.id}/confirm`)).status,
  ).toBe(200);

  const unpaidOrder = await api(director.request, "POST", "/api/sales/orders", {
    customerId: postpaidCustomerId,
    brand: `Trả sau ${stamp}`,
    lines: [{ productId, quantity: 200, unitPrice: 10000 }],
  });
  expect(unpaidOrder.status).toBe(201);
  const unpaid = must((unpaidOrder.order as OrderView | undefined), "unpaid order");
  expect(
    (await api(director.request, "POST", `/api/sales/orders/${unpaid.id}/confirm`)).status,
  ).toBe(200);

  await director.context().close();

  const accountant = await newPage(browser, ACCOUNTANT_PHONE);
  await accountant.goto("/inventory?view=delivery");
  await expect(accountant.getByTestId("inventory-page")).toBeVisible();
  await expect(accountant.getByTestId("inventory-view-delivery")).toHaveAttribute(
    "aria-selected",
    "true",
  );

  const candidate = accountant.getByTestId(`delivery-candidate-${credit.id}`);
  await expect(candidate).toBeVisible();
  await expect(candidate).toContainText(productName);
  await expect(candidate).toContainText("600");
  await expect(candidate).toContainText("Đủ điều kiện giao");
  await candidate.click();

  await expect(accountant.getByTestId("delivery-draft-drawer")).toBeVisible();
  await expect(accountant.getByTestId(`delivery-line-qty-${creditLineId}`)).toHaveValue("600");
  await accountant
    .getByTestId("delivery-photo-input")
    .setInputFiles({ name: "slip.png", mimeType: "image/png", buffer: PNG });

  const [createdResponse] = await Promise.all([
    accountant.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === "/api/inventory/deliveries" &&
        response.request().method() === "POST",
    ),
    accountant.getByTestId("delivery-save").click(),
  ]);
  expect(createdResponse.status()).toBe(201);
  const created = (
    (await createdResponse.json()) as {
      delivery: { id: string; code: string; photoKey: string };
    }
  ).delivery;
  expect(created.code).toMatch(/^PX-\d{4}-\d{3}$/);
  expect(created.photoKey).toMatch(/^delivery-photo-[0-9a-f-]{36}\.png$/);

  const noteRow = accountant.getByTestId(`delivery-note-${created.id}`);
  await expect(noteRow).toBeVisible();
  await expect(noteRow).toContainText(created.code);
  await expect(noteRow).toContainText("Nháp phiếu giao");
  await noteRow.click();

  await expect(accountant.getByTestId("delivery-note-drawer")).toBeVisible();
  const photo = accountant.getByTestId("delivery-photo");
  await expect(photo).toBeVisible();
  const photoSrc = must(await photo.getAttribute("src"), "photo src");
  expect(photoSrc).toBe(`/api/inventory/photos/${encodeURIComponent(created.photoKey)}`);
  const photoResponse = await accountant.request.get(photoSrc);
  expect(photoResponse.status()).toBe(200);
  expect(photoResponse.headers()["content-type"]).toContain("image/png");

  const [confirmResponse] = await Promise.all([
    accountant.waitForResponse((response) =>
      response.url().endsWith(`/api/inventory/deliveries/${created.id}/confirm`),
    ),
    accountant.getByTestId("delivery-confirm").click(),
  ]);
  expect(confirmResponse.status()).toBe(200);
  await expect(accountant.getByTestId("delivery-note-drawer")).toContainText("Đã giao");

  await accountant.reload();
  await expect(accountant.getByTestId("inventory-page")).toBeVisible();
  await accountant.getByTestId("delivery-tab-notes").click();
  const reopened = accountant.getByTestId(`delivery-note-${created.id}`);
  await expect(reopened).toContainText("Đã giao");
  await reopened.click();
  await expect(accountant.getByTestId("delivery-photo")).toBeVisible();
  const reopenedSrc = must(
    await accountant.getByTestId("delivery-photo").getAttribute("src"),
    "reopened photo src",
  );
  const reopenedPhoto = await accountant.request.get(reopenedSrc);
  expect(reopenedPhoto.status()).toBe(200);
  expect(reopenedPhoto.headers()["content-type"]).toContain("image/png");

  await accountant.getByRole("button", { name: "Đóng" }).click();
  await accountant.getByTestId("delivery-tab-candidates").click();
  await expect(accountant.getByTestId(`delivery-candidate-${credit.id}`)).toHaveCount(0);

  const card = await api(
    accountant.request,
    "GET",
    `/api/inventory/stock-card/${productId}?warehouse=van_phat`,
  );
  expect(card.status).toBe(200);
  const rows = card.rows as { move: string; quantity: number; runningBalance: number }[];
  expect(rows[0]).toMatchObject({ move: "delivery", quantity: -600, runningBalance: 400 });

  const unpaidCandidate = accountant.getByTestId(`delivery-candidate-${unpaid.id}`);
  await expect(unpaidCandidate).toBeVisible();
  await expect(unpaidCandidate).toContainText("Phải thu đủ trước khi giao hàng");
  await unpaidCandidate.click();

  await expect(accountant.getByTestId("delivery-draft-drawer")).toBeVisible();
  await accountant
    .getByTestId("delivery-photo-input")
    .setInputFiles({ name: "slip.png", mimeType: "image/png", buffer: PNG });
  const [unpaidResponse] = await Promise.all([
    accountant.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === "/api/inventory/deliveries" &&
        response.request().method() === "POST",
    ),
    accountant.getByTestId("delivery-save").click(),
  ]);
  expect(unpaidResponse.status()).toBe(201);
  const unpaidNote = (
    (await unpaidResponse.json()) as { delivery: { id: string } }
  ).delivery;

  const unpaidRow = accountant.getByTestId(`delivery-note-${unpaidNote.id}`);
  await expect(unpaidRow).toBeVisible();
  await unpaidRow.click();
  const [refusedResponse] = await Promise.all([
    accountant.waitForResponse((response) =>
      response.url().endsWith(`/api/inventory/deliveries/${unpaidNote.id}/confirm`),
    ),
    accountant.getByTestId("delivery-confirm").click(),
  ]);
  expect(refusedResponse.status()).toBe(400);
  const refused = (await refusedResponse.json()) as { error?: string };
  expect(refused.error).toBe("delivery_unpaid");
  await expect(accountant.getByTestId("delivery-error")).toContainText(
    "Phải thu đủ trước khi giao hàng",
  );

  await accountant.getByRole("button", { name: "Đóng" }).click();
  await accountant.getByTestId(`delivery-note-${created.id}`).click();
  await expect(accountant.getByTestId("delivery-photo")).toBeVisible();
  await captureEvidence(accountant, "d1-px-delivery");

  await accountant.context().close();
});
