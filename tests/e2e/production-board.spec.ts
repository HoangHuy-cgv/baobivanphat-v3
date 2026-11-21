import { mkdirSync } from "node:fs";
import path from "node:path";

import { establishSession, expect, resetFixture, test, type Page } from "./fixture.ts";

const DIRECTOR = "0901000003";
const WORKSHOP = "0901000005";

const RUN_DIR = process.env.PRODUCTION_EVIDENCE_DIR
  ? path.resolve(process.env.PRODUCTION_EVIDENCE_DIR)
  : path.resolve(import.meta.dirname, "../../.audit/evidence/production/round-3");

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

  const scrapId = await ensureScrapMaterial(page, stamp);

  const customer = await api(page, "POST", "/api/catalog/partners", {
    name: `Khách SX ${stamp}`,
    roles: ["customer"],
    customerPaymentMode: "postpaid",
  });
  expect(customer.status).toBe(201);
  const customerId = must(customer.partner as { id: string } | undefined, "customer").id;

  const productName = `Túi SX ${stamp}`;
  const product = await api(page, "POST", "/api/catalog/products", {
    name: productName,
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

  await test.step("post a supplementary issue and refuse one beyond stock", async () => {
    const issuesBefore = await page.getByTestId("production-issues").locator("tbody tr").count();
    await page.getByTestId("production-issue-material").selectOption(filmId);
    await page.getByTestId("production-issue-qty").fill("100");
    const [issued] = await Promise.all([
      page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname === `/api/production/orders/${workOrderId}/issues` &&
          response.request().method() === "POST",
      ),
      page.getByTestId("production-issue-submit").click(),
    ]);
    expect(issued.status()).toBe(201);
    expect(closingOf(await stockRows(page), filmId)).toBe(700);
    const issueRows = page.getByTestId("production-issues").locator("tbody tr");
    await expect(issueRows).toHaveCount(issuesBefore + 1);
    await expect(issueRows.filter({ hasText: "100 m" })).toHaveCount(1);

    await page.getByTestId("production-issue-qty").fill("5000");
    const [refused] = await Promise.all([
      page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname === `/api/production/orders/${workOrderId}/issues` &&
          response.request().method() === "POST",
      ),
      page.getByTestId("production-issue-submit").click(),
    ]);
    expect(refused.status()).toBe(400);
    expect(((await refused.json()) as { error?: string }).error).toBe("negative_stock");
    expect(closingOf(await stockRows(page), filmId)).toBe(700);
  });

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
    await expect(page.getByTestId("production-column-done")).toContainText(productName);
  });

  await test.step("open the done order and start a rework on the same sales line", async () => {
    await expect(page.getByTestId("production-rework")).toBeVisible();
    await page.getByTestId("production-rework").click();
    await expect(page.getByTestId("production-prior")).toHaveText(/^\d{2}\/\d{2} · 1\.000 cái$/);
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

async function stepIdOf(page: Page, workOrderId: string, step = "cut"): Promise<string> {
  const answer = await api(page, "GET", `/api/production/orders/${workOrderId}`);
  expect(answer.status).toBe(200);
  const order = answer.order as { steps: { id: string; step: string }[] };
  return must(order.steps.find((entry) => entry.step === step)?.id, `${step} step`);
}

async function ensureScrapMaterial(page: Page, stamp: number): Promise<string> {
  const materialList = await api(page, "GET", "/api/catalog/materials");
  expect(materialList.status).toBe(200);
  const known = (materialList.materials as { id: string; code: string; group: string | null; kind: string | null; unit: string | null }[])
    .filter((entry) => entry.group === "scrap" && entry.kind === "laminated_film" && entry.unit === "kg")
    .sort((left, right) => left.code.localeCompare(right.code))[0];
  if (known !== undefined) return known.id;
  const scrap = await api(page, "POST", "/api/catalog/materials", {
    name: `Màng ghép phế ${stamp}`,
    group: "scrap",
    kind: "laminated_film",
    unit: "kg",
  });
  expect(scrap.status).toBe(201);
  return must(scrap.material as { id: string } | undefined, "scrap").id;
}

test("stock work order runs a stocked Túi NGCS product into stock with no sales order", async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  await resetFixture(request);
  const stamp = Date.now();

  await newPage(page, DIRECTOR);

  const supplier = await api(page, "POST", "/api/catalog/partners", {
    name: `NCC kho ${stamp}`,
    roles: ["supplier"],
    supplierKind: "material",
    supplierPaymentMode: "credit",
  });
  expect(supplier.status).toBe(201);

  const film = await api(page, "POST", "/api/catalog/materials", {
    name: `Màng kho ${stamp}`,
    group: "film",
    unit: "meter",
  });
  expect(film.status).toBe(201);
  const filmId = must(film.material as { id: string } | undefined, "film").id;
  const scrapId = await ensureScrapMaterial(page, stamp);

  const productName = `Túi NGCS kho ${stamp}`;
  const product = await api(page, "POST", "/api/catalog/products", {
    name: productName,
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
    cutPitchMm: "100",
    sellingPrice: "9400",
  });
  expect(product.status).toBe(201);
  const productId = must(product.product as { id: string } | undefined, "product").id;

  const bom = await api(page, "POST", `/api/catalog/products/${productId}/bom`, {
    lines: [{ materialId: filmId, quantity: "1.2" }],
  });
  expect(bom.status).toBe(200);

  const purchase = await api(page, "POST", "/api/purchase/orders", {
    origin: "stock",
    supplierId: must(supplier.partner as { id: string } | undefined, "supplier").id,
    lines: [{ kind: "plain_film", materialId: filmId, quantity: 1000, unitPrice: 50_000 }],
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
    lines: [{ lineId: purchaseLineId, quantity: 1000 }],
  });
  expect(receipt.status).toBe(201);

  await page.goto("/production");
  await expect(page.getByTestId("production-board")).toBeVisible();
  await page.getByTestId("production-create-open").click();
  await page.getByTestId("production-create-origin-stock").click();
  await page.getByTestId("production-product-select").selectOption(productId);
  await page.getByTestId("production-quantity").fill("100");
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
    order: { id: string; code: string; salesOrderCode: string | null; salesOrderLineId: string | null };
  };
  const stockOrderId = body.order.id;
  expect(body.order.code).toMatch(/^SX-\d{4}-\d{3}$/);
  expect(body.order.salesOrderCode).toBeNull();
  expect(body.order.salesOrderLineId).toBeNull();
  await expect(page.getByTestId("production-view-pill")).toHaveText("Nháp lệnh");
  await expect(page.locator(".drawer-panel")).toContainText("Lệnh bổ sung tồn");

  const [approved] = await Promise.all([
    page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === `/api/production/orders/${stockOrderId}/approve` &&
        response.request().method() === "POST",
    ),
    page.getByTestId("production-approve").click(),
  ]);
  expect(approved.status()).toBe(200);
  expect(closingOf(await stockRows(page), filmId)).toBe(880);

  const scrapBeforeStock = closingOf(await stockRows(page), scrapId);

  await test.step("report the cut card and then the spout card", async () => {
    const cutStepId = await stepIdOf(page, stockOrderId, "cut");
    await page.getByTestId("production-report-step").selectOption(cutStepId);
    await page.getByTestId("production-report-machine").fill("Máy cắt 2");
    await page.getByTestId("production-report-good").fill("100");
    await page.getByTestId("production-scrap-laminated_film").fill("0.5");
    const [cutReported] = await Promise.all([
      page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname ===
            `/api/production/orders/${stockOrderId}/steps/${cutStepId}/report` &&
          response.request().method() === "POST",
      ),
      page.getByTestId("production-report-submit").click(),
    ]);
    expect(cutReported.status()).toBe(200);

    const spoutStepId = await stepIdOf(page, stockOrderId, "fit_spout");
    await page.getByTestId("production-report-step").selectOption(spoutStepId);
    await page.getByTestId("production-report-machine").fill("Máy dập vòi");
    await page.getByTestId("production-report-good").fill("100");
    await page.getByTestId("production-scrap-laminated_film").fill("0");
    await page.getByTestId("production-scrap-mono_film").fill("0");
    await page.getByTestId("production-scrap-blown_plastic").fill("0");
    const [spoutReported] = await Promise.all([
      page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname ===
            `/api/production/orders/${stockOrderId}/steps/${spoutStepId}/report` &&
          response.request().method() === "POST",
      ),
      page.getByTestId("production-report-submit").click(),
    ]);
    expect(spoutReported.status()).toBe(200);
  });

  const [closed] = await Promise.all([
    page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === `/api/production/orders/${stockOrderId}/close` &&
        response.request().method() === "POST",
    ),
    page.getByTestId("production-close").click(),
  ]);
  expect(closed.status()).toBe(200);
  await expect(page.getByTestId("production-view-pill")).toHaveText("Xong");

  const view = await api(page, "GET", `/api/production/orders/${stockOrderId}`);
  expect(view.status).toBe(200);
  const order = view.order as {
    producedQuantity: number;
    salesOrderCode: string | null;
    salesOrderLineId: string | null;
  };
  expect(order.producedQuantity).toBe(100);
  expect(order.salesOrderCode).toBeNull();
  expect(order.salesOrderLineId).toBeNull();

  const after = await stockRows(page);
  expect(closingOf(after, productId)).toBe(100);
  expect(closingOf(after, filmId)).toBe(880);
  expect(closingOf(after, scrapId)).toBe(scrapBeforeStock + 0.5);
  await expect(page.getByTestId("production-column-done")).toContainText(productName);

  await page.context().close();
});

test("gate 2 follows the delivered quantity and the bill settles at the produced output", async ({
  page,
  request,
}) => {
  test.setTimeout(300_000);
  await resetFixture(request);
  const stamp = Date.now();

  await newPage(page, DIRECTOR);

  const supplier = await api(page, "POST", "/api/catalog/partners", {
    name: `NCC tiền ${stamp}`,
    roles: ["supplier"],
    supplierKind: "material",
    supplierPaymentMode: "credit",
  });
  expect(supplier.status).toBe(201);
  const supplierId = must(supplier.partner as { id: string } | undefined, "supplier").id;

  const film = await api(page, "POST", "/api/catalog/materials", {
    name: `Màng tiền ${stamp}`,
    group: "film",
    unit: "meter",
  });
  expect(film.status).toBe(201);
  const filmId = must(film.material as { id: string } | undefined, "film").id;
  await ensureScrapMaterial(page, stamp);

  const postpaid = await api(page, "POST", "/api/catalog/partners", {
    name: `Khách trả sau ${stamp}`,
    roles: ["customer"],
    customerPaymentMode: "postpaid",
  });
  expect(postpaid.status).toBe(201);
  const postpaidId = must(postpaid.partner as { id: string } | undefined, "postpaid").id;

  const credit = await api(page, "POST", "/api/catalog/partners", {
    name: `Khách công nợ ${stamp}`,
    roles: ["customer"],
    customerPaymentMode: "credit",
  });
  expect(credit.status).toBe(201);
  const creditId = must(credit.partner as { id: string } | undefined, "credit").id;

  const product = await api(page, "POST", "/api/catalog/products", {
    name: `Túi vòi ${stamp}`,
    productGroup: "laminated_pouch",
    printType: "rotogravure",
    pouchStyle: "stand_up_pouch",
    sealType: "none",
    closure: "spout",
    features: [],
    handleType: "none",
    lengthMm: "240",
    widthMm: "160",
    thicknessMic: "80",
    bottomGussetMm: "40",
    cutPitchMm: "100",
    sellingPrice: "5000",
  });
  expect(product.status).toBe(201);
  const productId = must(product.product as { id: string } | undefined, "product").id;

  const bom = await api(page, "POST", `/api/catalog/products/${productId}/bom`, {
    lines: [{ materialId: filmId, quantity: "1.2" }],
  });
  expect(bom.status).toBe(200);

  const purchase = await api(page, "POST", "/api/purchase/orders", {
    origin: "stock",
    supplierId,
    lines: [{ kind: "plain_film", materialId: filmId, quantity: 6000, unitPrice: 50_000 }],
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
    lines: [{ lineId: purchaseLineId, quantity: 6000 }],
  });
  expect(receipt.status).toBe(201);

  const creditProduct = await api(page, "POST", "/api/catalog/products", {
    name: `Túi vòi công nợ ${stamp}`,
    productGroup: "laminated_pouch",
    printType: "rotogravure",
    pouchStyle: "stand_up_pouch",
    sealType: "none",
    closure: "spout",
    features: [],
    handleType: "none",
    lengthMm: "240",
    widthMm: "160",
    thicknessMic: "80",
    bottomGussetMm: "40",
    cutPitchMm: "100",
    sellingPrice: "5000",
    customerId: creditId,
  });
  expect(creditProduct.status).toBe(201);
  const creditProductId = must(creditProduct.product as { id: string } | undefined, "credit product").id;
  const creditBom = await api(page, "POST", `/api/catalog/products/${creditProductId}/bom`, {
    lines: [{ materialId: filmId, quantity: "1.2" }],
  });
  expect(creditBom.status).toBe(200);

  async function confirmedOrder(customerId: string, quantity: number, lineProductId: string = productId) {
    const created = await api(page, "POST", "/api/sales/orders", {
      customerId,
      orderType: "new_print",
      designFileKey: `design/gate2-${stamp}.png`,
      lines: [{ productId: lineProductId, quantity, unitPrice: 5000 }],
    });
    expect(created.status).toBe(201);
    const order = created.order as { id: string; code: string; amountToCollect: number };
    const confirmed = await api(page, "POST", `/api/sales/orders/${order.id}/confirm`);
    expect(confirmed.status).toBe(200);
    const routed = await api(page, "POST", `/api/sales/orders/${order.id}/route`, { route: "in_house" });
    expect(routed.status).toBe(200);
    const detail = await api(page, "GET", `/api/sales/orders/${order.id}`);
    expect(detail.status).toBe(200);
    const line = must(
      (detail.order as { lines: { id: string }[] }).lines[0]?.id,
      "sales line",
    );
    const workOrder = await api(page, "POST", "/api/production/orders", { origin: "sales", salesOrderLineId: line });
    expect(workOrder.status).toBe(201);
    const workOrderId = must(workOrder.order as { id: string } | undefined, "work order").id;
    const approved = await api(page, "POST", `/api/production/orders/${workOrderId}/approve`);
    expect(approved.status).toBe(200);
    return { orderId: order.id, code: order.code, lineId: line, workOrderId, ordered: order.amountToCollect };
  }

  async function report(workOrderId: string, step: string, good: number) {
    const stepId = await stepIdOf(page, workOrderId, step);
    return api(page, "POST", `/api/production/orders/${workOrderId}/steps/${stepId}/report`, {
      goodQuantity: good,
      machine: "Máy vòi",
      scrap: [
        { kind: "blown_plastic", quantity: 0 },
        { kind: "laminated_film", quantity: 0 },
        { kind: "mono_film", quantity: 0 },
      ],
    });
  }

  const short = await confirmedOrder(postpaidId, 1000);
  expect(short.ordered).toBe(5_400_000);

  await test.step("a 900 output bills 4.860.000 and refuses the accessory card", async () => {
    expect((await report(short.workOrderId, "cut", 900)).status).toBe(200);
    const detail = await api(page, "GET", `/api/sales/orders/${short.orderId}`);
    const order = detail.order as { amountToCollect: number; orderReceivable: number };
    expect(order.amountToCollect).toBe(4_860_000);
    expect(order.orderReceivable).toBe(4_860_000);

    const refused = await report(short.workOrderId, "fit_spout", 900);
    expect(refused.status).toBe(400);
    expect(refused.error).toBe("gate2_receivable_unpaid");

    await page.goto("/production");
    await page.getByTestId(`production-card-${short.workOrderId}`).click();
    await expect(page.getByTestId("production-report-form")).toBeVisible();
    const spoutStep = await stepIdOf(page, short.workOrderId, "fit_spout");
    await page.getByTestId("production-report-step").selectOption(spoutStep);
    await page.getByTestId("production-report-machine").fill("Máy dập vòi");
    await page.getByTestId("production-report-good").fill("900");
    for (const kind of ["blown_plastic", "laminated_film", "mono_film"]) {
      await page.getByTestId(`production-scrap-${kind}`).fill("0");
    }
    const [refusedInUi] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.url().includes(`/api/production/orders/${short.workOrderId}/steps/${spoutStep}/report`) &&
          response.request().method() === "POST",
      ),
      page.getByTestId("production-report-submit").click(),
    ]);
    expect(refusedInUi.status()).toBe(400);
    await expect(page.getByTestId("production-alert")).toContainText("công nợ");
    await page.screenshot({ path: path.join(RUN_DIR, "gate2-refusal.png"), fullPage: false });
  });

  await test.step("a partial collection still refuses, and the amount for 900 clears it", async () => {
    const partial = await api(page, "POST", "/api/money/vouchers", {
      category: "customer_receipt",
      partnerId: postpaidId,
      account: "sacom",
      unit: "van_phat",
      amount: 4_000_000,
      note: `Thu một phần ${short.code}`,
      allocations: [{ referenceType: "sales_order", referenceId: short.orderId, allocatedAmount: 4_000_000 }],
    });
    expect(partial.status).toBe(201);
    const stillRefused = await report(short.workOrderId, "fit_spout", 900);
    expect(stillRefused.status).toBe(400);
    expect(stillRefused.error).toBe("gate2_receivable_unpaid");

    const rest = await api(page, "POST", "/api/money/vouchers", {
      category: "customer_receipt",
      partnerId: postpaidId,
      account: "sacom",
      unit: "van_phat",
      amount: 860_000,
      note: `Thu đủ ${short.code}`,
      allocations: [{ referenceType: "sales_order", referenceId: short.orderId, allocatedAmount: 860_000 }],
    });
    expect(rest.status).toBe(201);

    const [reported] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.url().includes(`/api/production/orders/${short.workOrderId}/steps/`) &&
          response.url().endsWith("/report") &&
          response.request().method() === "POST",
      ),
      page.getByTestId("production-report-submit").click(),
    ]);
    expect(reported.status()).toBe(200);

    const [closed] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.url().endsWith(`/api/production/orders/${short.workOrderId}/close`) &&
          response.request().method() === "POST",
      ),
      page.getByTestId("production-close").click(),
    ]);
    expect(closed.status()).toBe(200);

    const detail = await api(page, "GET", `/api/sales/orders/${short.orderId}`);
    const order = detail.order as {
      amountToCollect: number;
      orderReceivable: number;
      orderPaid: number;
    };
    expect(order.amountToCollect).toBe(4_860_000);
    expect(order.orderPaid).toBe(4_860_000);
    expect(order.orderReceivable).toBe(0);
  });

  await test.step("the order drawer shows the settled bill on settled line amounts", async () => {
    await page.goto("/sales");
    await page.getByTestId(`sales-row-${short.code}`).click();
    await expect(page.getByTestId(`sales-line-qty-${short.lineId}`)).toHaveText("900 túi");
    await expect(page.getByTestId(`sales-line-amount-${short.lineId}`)).toHaveText("4.500.000 đ");
    await expect(page.getByTestId("sales-money-goods")).toHaveText("4.500.000 đ");
    await expect(page.getByTestId("sales-money-total")).toHaveText("4.860.000 đ");
    await expect(page.getByTestId("sales-money-receivable")).toHaveText("0 đ");

    const toNumber = (text: string | null): number =>
      Number((text ?? "").replace(/[^\d]/g, ""));
    const lineAmounts = await page
      .locator('[data-testid^="sales-line-amount-"]')
      .allTextContents();
    const toolRow = page.getByTestId("sales-view-tool-row");
    const toolAmount =
      (await toolRow.count()) === 0
        ? 0
        : toNumber(await toolRow.locator("td").last().textContent());
    const goods = toNumber(await page.getByTestId("sales-money-goods").textContent());
    expect(lineAmounts.reduce((total, value) => total + toNumber(value), 0) + toolAmount).toBe(goods);

    const fit = await page.evaluate(() => {
      const measure = (selector: string) => {
        const element = document.querySelector<HTMLElement>(selector);
        if (element === null) return null;
        const rect = element.getBoundingClientRect();
        return {
          scrollWidth: element.scrollWidth,
          clientWidth: element.clientWidth,
          right: rect.right,
        };
      };
      const panel = document.querySelector<HTMLElement>(".drawer-panel");
      return {
        panelRight: panel === null ? null : panel.getBoundingClientRect().right,
        head: measure('[data-testid="sales-view-lines"] th:last-child'),
        line: measure('[data-testid^="sales-line-amount-"]'),
        receivable: measure('[data-testid="sales-money-receivable"]'),
        total: measure('[data-testid="sales-money-total"]'),
      };
    });
    expect(fit.panelRight, "drawer panel").not.toBeNull();
    for (const [name, cell] of [
      ["amount header", fit.head],
      ["line amount", fit.line],
      ["amount to collect", fit.total],
      ["receivable", fit.receivable],
    ] as const) {
      expect(cell, `${name} cell`).not.toBeNull();
      expect(cell?.scrollWidth, `${name} content`).toBeLessThanOrEqual(cell?.clientWidth ?? 0);
      expect(cell?.right, `${name} right edge`).toBeLessThanOrEqual(fit.panelRight ?? 0);
    }
    expect(fit.line, "line amount cell").not.toBeNull();
    expect(fit.receivable, "receivable cell").not.toBeNull();

    await page.screenshot({ path: path.join(RUN_DIR, "settled-order.png"), fullPage: false });
  });

  await test.step("a 1.050 output settles above the ordered quantity", async () => {
    const over = await confirmedOrder(postpaidId, 1000);
    expect((await report(over.workOrderId, "cut", 1050)).status).toBe(200);
    const detail = await api(page, "GET", `/api/sales/orders/${over.orderId}`);
    const order = detail.order as { amountToCollect: number };
    expect(order.amountToCollect).toBe(5_670_000);
  });

  await test.step("a credit order skips the gate", async () => {
    const creditOrder = await confirmedOrder(creditId, 1000, creditProductId);
    expect((await report(creditOrder.workOrderId, "cut", 900)).status).toBe(200);
    const spout = await report(creditOrder.workOrderId, "fit_spout", 900);
    expect(spout.status).toBe(200);
  });
});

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
