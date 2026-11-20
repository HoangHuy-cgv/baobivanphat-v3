import { mkdirSync } from "node:fs";
import path from "node:path";

import { establishSession, expect, resetFixture, test, type Page } from "./fixture.ts";

const DIRECTOR = "0901000003";
const WORKSHOP = "0901000005";

const RUN_DIR = process.env.PRODUCTION_EVIDENCE_DIR
  ? path.resolve(process.env.PRODUCTION_EVIDENCE_DIR)
  : path.resolve(import.meta.dirname, "../../.audit/evidence/production/round-1");

type Reply = Record<string, unknown> & { status: number; error?: string };

async function api(page: Page, method: string, url: string, data?: unknown): Promise<Reply> {
  const response = await page.request.fetch(url, {
    method,
    ...(data === undefined ? {} : { data }),
  });
  const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  return { status: response.status(), ...body };
}

function must<T>(value: T | undefined, label = "value"): T {
  if (value === undefined) throw new Error(`missing ${label}`);
  return value;
}

async function newPage(page: Page, phone: string): Promise<Page> {
  await establishSession(page, phone);
  return page;
}

type StockRow = {
  id: string;
  warehouse: string;
  closingQuantity: number;
};

async function stockRows(page: Page): Promise<StockRow[]> {
  const answer = await api(page, "GET", "/api/inventory/stock-balance?period=all");
  expect(answer.status).toBe(200);
  return (answer.rows ?? []) as StockRow[];
}

function closingOf(rows: StockRow[], itemId: string): number {
  const row = rows.find((entry) => entry.id === itemId && entry.warehouse === "van_phat");
  return row === undefined ? 0 : row.closingQuantity;
}

test.beforeAll(() => {
  mkdirSync(RUN_DIR, { recursive: true });
});

test("production board drives one work order from a confirmed sales line to a closed order", async ({
  page,
  request,
}) => {
  test.setTimeout(240_000);
  await resetFixture(request);
  const stamp = Date.now();

  await newPage(page, DIRECTOR);

  const supplier = await api(page, "POST", "/api/catalog/partners", {
    name: `NCC màng ${stamp}`,
    roles: ["supplier"],
    supplierKind: "material",
    supplierPaymentMode: "credit",
  });
  expect(supplier.status).toBe(201);

  const film = await api(page, "POST", "/api/catalog/materials", {
    name: `Màng PET ${stamp}`,
    group: "film",
    unit: "meter",
  });
  expect(film.status).toBe(201);
  const filmId = (must(film.material as { id: string } | undefined, "film").id);

  const materialList = await api(page, "GET", "/api/catalog/materials");
  expect(materialList.status).toBe(200);
  const knownScrap = (materialList.materials as { id: string; code: string; group: string | null; kind: string | null; unit: string | null }[])
    .filter((entry) => entry.group === "scrap" && entry.kind === "laminated_film" && entry.unit === "kg")
    .sort((left, right) => left.code.localeCompare(right.code))[0];
  let scrapId = knownScrap?.id ?? "";
  if (scrapId === "") {
    const scrap = await api(page, "POST", "/api/catalog/materials", {
      name: `Màng ghép phế ${stamp}`,
      group: "scrap",
      kind: "laminated_film",
      unit: "kg",
    });
    expect(scrap.status).toBe(201);
    scrapId = must(scrap.material as { id: string } | undefined, "scrap").id;
  }

  const customer = await api(page, "POST", "/api/catalog/partners", {
    name: `Khách SX ${stamp}`,
    roles: ["customer"],
    customerPaymentMode: "postpaid",
  });
  expect(customer.status).toBe(201);
  const customerId = must(customer.partner as { id: string } | undefined, "customer").id;

  const product = await api(page, "POST", "/api/catalog/products", {
    name: `Túi SX ${stamp}`,
    productGroup: "laminated_pouch",
    printType: "rotogravure",
    pouchStyle: "stand_up_pouch",
    sealType: "none",
    closure: "open",
    features: [],
    handleType: "none",
    lengthMm: "240",
    widthMm: "160",
    thicknessMic: "80",
    bottomGussetMm: "40",
    cutPitchMm: "100",
    sellingPrice: "5000",
    customerId,
  });
  expect(product.status).toBe(201);
  const productId = must(product.product as { id: string } | undefined, "product").id;

  const bom = await api(page, "POST", `/api/catalog/products/${productId}/bom`, {
    lines: [{ materialId: filmId, quantity: "1.2" }],
  });
  expect(bom.status).toBe(200);

  const order = await api(page, "POST", "/api/sales/orders", {
    customerId,
    orderType: "new_print",
    designFileKey: "design/production-board.png",
    lines: [{ productId, quantity: 1000, unitPrice: 5000 }],
  });
  expect(order.status).toBe(201);
  const salesOrderId = must(order.order as { id: string } | undefined, "order").id;
  const confirmed = await api(page, "POST", `/api/sales/orders/${salesOrderId}/confirm`);
  expect(confirmed.status).toBe(200);
  const routed = await api(page, "POST", `/api/sales/orders/${salesOrderId}/route`, { route: "in_house" });
  expect(routed.status).toBe(200);
  const detail = await api(page, "GET", `/api/sales/orders/${salesOrderId}`);
  expect(detail.status).toBe(200);
  const lineId = must(
    (detail.order as { lines: { id: string }[] }).lines[0]?.id,
    "sales line",
  );

  const purchase = await api(page, "POST", "/api/purchase/orders", {
    origin: "stock",
    supplierId: must(supplier.partner as { id: string } | undefined, "supplier").id,
    lines: [{ kind: "plain_film", materialId: filmId, quantity: 2000, unitPrice: 50_000 }],
  });
  expect(purchase.status).toBe(201);
  const purchaseId = must(purchase.order as { id: string } | undefined, "purchase").id;
  const purchaseDetail = await api(page, "GET", `/api/purchase/orders/${purchaseId}`);
  expect(purchaseDetail.status).toBe(200);
  const purchaseLineId = must(
    (purchaseDetail.order as { lines: { id: string }[] }).lines[0]?.id,
    "purchase line",
  );
  const receipt = await api(page, "POST", `/api/purchase/orders/${purchaseId}/receipts`, {
    lines: [{ lineId: purchaseLineId, quantity: 2000 }],
  });
  expect(receipt.status).toBe(201);

  const before = await stockRows(page);
  expect(closingOf(before, filmId)).toBe(2000);

  await page.goto("/production");
  await expect(page.getByTestId("production-board")).toBeVisible();
  for (const state of ["draft", "ready", "in_progress", "done", "cancel"]) {
    await expect(page.getByTestId(`production-column-${state}`)).toBeVisible();
  }
  await expect(page.getByTestId("production-create-open")).toBeVisible();

  let workOrderId = "";
  let workOrderCode = "";
  let reworkId = "";
  let priorStepId = "";
  await test.step("create the work order from the confirmed sales line", async () => {
    await page.getByTestId("production-create-open").click();
    await expect(page.locator(".drawer-panel")).toBeVisible();
    await page.getByTestId("production-line-select").selectOption(lineId);
    await expect(page.getByTestId("production-quantity")).toHaveValue("1000");
    const [created] = await Promise.all([
      page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname === "/api/production/orders" &&
          response.request().method() === "POST",
      ),
      page.getByTestId("production-create-save").click(),
    ]);
    expect(created.status()).toBe(201);
    const body = (await created.json()) as { order: { id: string; code: string } };
    workOrderId = body.order.id;
    workOrderCode = body.order.code;
    expect(body.order.code).toMatch(/^SX-\d{4}-\d{3}$/);
    await expect(page.getByTestId("production-view-pill")).toHaveText("Nháp lệnh");
  });

  await test.step("edit the BOM issue quantity while the order is a draft", async () => {
    const input = page.getByTestId(`production-material-qty-${filmId}`);
    await input.fill("1200");
    const [saved] = await Promise.all([
      page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname === `/api/production/orders/${workOrderId}` &&
          response.request().method() === "PATCH",
      ),
      page.getByTestId("production-material-save").click(),
    ]);
    expect(saved.status()).toBe(200);
  });

  await test.step("approve, and the material leaves stock at once", async () => {
    const [approved] = await Promise.all([
      page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname === `/api/production/orders/${workOrderId}/approve` &&
          response.request().method() === "POST",
      ),
      page.getByTestId("production-approve").click(),
    ]);
    expect(approved.status()).toBe(200);
    await expect(page.getByTestId("production-view-pill")).toHaveText("Sẵn sàng");
    const afterApprove = await stockRows(page);
    expect(closingOf(afterApprove, filmId)).toBe(800);
  });

  const scrapBefore = closingOf(await stockRows(page), scrapId);

  await test.step("report the cut step with its good output and scrap weigh", async () => {
    const stepId = await stepIdOf(page, workOrderId);
    priorStepId = stepId;
    await page.getByTestId("production-report-machine").fill("Máy cắt 1");
    await page.getByTestId("production-report-good").fill("900");
    await page.getByTestId("production-scrap-laminated_film").fill("1.5");
    const [reported] = await Promise.all([
      page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname ===
            `/api/production/orders/${workOrderId}/steps/${stepId}/report` &&
          response.request().method() === "POST",
      ),
      page.getByTestId("production-report-submit").click(),
    ]);
    expect(reported.status()).toBe(200);
    await expect(page.getByTestId("production-step-cut")).toContainText("Xong");
  });

  await test.step("close the order, returning the unused film and posting finished output", async () => {
    const [closed] = await Promise.all([
      page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname === `/api/production/orders/${workOrderId}/close` &&
          response.request().method() === "POST",
      ),
      page.getByTestId("production-close").click(),
    ]);
    expect(closed.status()).toBe(200);
    await expect(page.getByTestId("production-view-pill")).toHaveText("Xong");
  });

  await test.step("stock reads the issued film, the returned unused film, the scrap, and the finished output", async () => {
    const after = await stockRows(page);
    expect(closingOf(after, filmId)).toBe(920);
    expect(closingOf(after, scrapId)).toBe(scrapBefore + 1.5);
    expect(closingOf(after, productId)).toBe(900);
    await expect(page.getByTestId("production-column-done")).toContainText("SX-");
  });

  await test.step("open the done order and start a rework on the same sales line", async () => {
    await expect(page.getByTestId("production-rework")).toBeVisible();
    await page.getByTestId("production-rework").click();
    await expect(page.getByTestId("production-prior")).toHaveText(workOrderCode);
    await expect(page.getByTestId("production-create-save")).toBeDisabled();
    await page.getByTestId("production-quantity").fill("100");
    await page.getByTestId("production-note").fill("Hàng lỗi màng, chạy bù");
    await expect(page.getByTestId("production-create-save")).toBeEnabled();
    const [created] = await Promise.all([
      page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname === "/api/production/orders" &&
          response.request().method() === "POST",
      ),
      page.getByTestId("production-create-save").click(),
    ]);
    expect(created.status()).toBe(201);
    const body = (await created.json()) as {
      order: { id: string; code: string; salesOrderLineId: string; reworkOfCode: string };
    };
    reworkId = body.order.id;
    expect(body.order.code).toMatch(/^SX-\d{4}-\d{3}$/);
    expect(body.order.salesOrderLineId).toBe(lineId);
    expect(body.order.reworkOfCode).toBe(workOrderCode);
    await expect(page.getByTestId("production-view-pill")).toHaveText("Nháp lệnh");
  });

  await test.step("correct the prior cut step down by the defective quantity", async () => {
    await page.locator(".drawer-header__close").click();
    await page.getByTestId(`production-card-${workOrderId}`).click();
    await expect(page.getByTestId("production-view-produced")).toHaveText("900 cái");
    await page.getByTestId("production-correct-good").fill("800");
    const [corrected] = await Promise.all([
      page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname.endsWith(`/orders/${workOrderId}/steps/${priorStepId}/correct`) &&
          response.request().method() === "POST",
      ),
      page.getByTestId("production-correct-submit").click(),
    ]);
    expect(corrected.status()).toBe(200);
    await expect(page.getByTestId("production-view-produced")).toHaveText("800 cái");
  });

  await test.step("run the rework: approve, report the defective quantity, close", async () => {
    await page.locator(".drawer-header__close").click();
    await page.getByTestId(`production-card-${reworkId}`).click();
    const [approved] = await Promise.all([
      page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname === `/api/production/orders/${reworkId}/approve` &&
          response.request().method() === "POST",
      ),
      page.getByTestId("production-approve").click(),
    ]);
    expect(approved.status()).toBe(200);
    const reworkStepId = await stepIdOf(page, reworkId);
    await page.getByTestId("production-report-machine").fill("Máy cắt 1");
    await page.getByTestId("production-report-good").fill("100");
    const [reported] = await Promise.all([
      page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname ===
            `/api/production/orders/${reworkId}/steps/${reworkStepId}/report` &&
          response.request().method() === "POST",
      ),
      page.getByTestId("production-report-submit").click(),
    ]);
    expect(reported.status()).toBe(200);
    const [closed] = await Promise.all([
      page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname === `/api/production/orders/${reworkId}/close` &&
          response.request().method() === "POST",
      ),
      page.getByTestId("production-close").click(),
    ]);
    expect(closed.status()).toBe(200);
    await expect(page.getByTestId("production-view-pill")).toHaveText("Xong");
  });

  await test.step("summed produced output and finished stock equal the original good output", async () => {
    const prior = await api(page, "GET", `/api/production/orders/${workOrderId}`);
    const rework = await api(page, "GET", `/api/production/orders/${reworkId}`);
    expect(prior.status).toBe(200);
    expect(rework.status).toBe(200);
    const priorView = prior.order as { producedQuantity: number };
    const reworkView = rework.order as { producedQuantity: number; salesOrderLineId: string };
    expect(priorView.producedQuantity).toBe(800);
    expect(reworkView.producedQuantity).toBe(100);
    expect(priorView.producedQuantity + reworkView.producedQuantity).toBe(900);
    expect(reworkView.salesOrderLineId).toBe(lineId);
    const after = await stockRows(page);
    expect(closingOf(after, productId)).toBe(900);
    expect(closingOf(after, filmId)).toBe(800);
    expect(closingOf(after, scrapId)).toBe(scrapBefore + 1.5);
  });

  await test.step("capture the done rework with the warning column and the rework action", async () => {
    await expect(page.getByTestId("production-step-warning")).toContainText("Hao hụt");
    await expect(page.getByTestId("production-rework")).toBeVisible();
    await expect(page.locator(".drawer-panel")).toBeVisible();
    await page.screenshot({ path: path.join(RUN_DIR, "production-board.png"), fullPage: false });
  });

  await page.context().close();
});

async function stepIdOf(page: Page, workOrderId: string): Promise<string> {
  const answer = await api(page, "GET", `/api/production/orders/${workOrderId}`);
  expect(answer.status).toBe(200);
  const order = answer.order as { steps: { id: string; step: string }[] };
  return must(order.steps.find((step) => step.step === "cut")?.id, "cut step");
}

test("workshop manager opens the board and warehouse is refused", async ({ browser, request }) => {
  await resetFixture(request);
  const workshop = await browser.newContext();
  const workshopPage = await workshop.newPage();
  await establishSession(workshopPage, WORKSHOP);
  await workshopPage.goto("/production");
  await expect(workshopPage.getByTestId("production-board")).toBeVisible();
  await expect(workshopPage.getByTestId("production-create-open")).toBeVisible();
  await workshop.close();

  const warehouse = await browser.newContext();
  const warehousePage = await warehouse.newPage();
  await establishSession(warehousePage, "0901000001");
  await warehousePage.goto("/production");
  await expect(warehousePage.getByTestId("screen-refusal")).toBeVisible();
  await warehouse.close();
});
