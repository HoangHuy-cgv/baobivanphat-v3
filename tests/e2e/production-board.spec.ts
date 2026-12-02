import path from "node:path";

import { establishSession, expect, resetFixture, test, type Page } from "./fixture.ts";

const DIRECTOR = "0901000003";
const ACCOUNTANT = "0901000002";
const WORKSHOP = "0901000005";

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

type StockRow = { id: string; warehouse: string; closingQuantity: number };

async function stockRows(page: Page): Promise<StockRow[]> {
  const answer = await api(page, "GET", "/api/inventory/stock-balance?period=all");
  expect(answer.status).toBe(200);
  return (answer.rows ?? []) as StockRow[];
}

function closingOf(rows: StockRow[], itemId: string): number {
  const row = rows.find((entry) => entry.id === itemId && entry.warehouse === "van_phat");
  return row === undefined ? 0 : row.closingQuantity;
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

async function supplierWithFilm(page: Page, stamp: number, metres: number) {
  const supplier = await api(page, "POST", "/api/catalog/partners", {
    name: `NCC màng ${stamp}`,
    roles: ["supplier"],
    supplierKind: "material",
    supplierPaymentMode: "credit",
  });
  expect(supplier.status).toBe(201);
  const supplierId = must(supplier.partner as { id: string } | undefined, "supplier").id;
  const film = await api(page, "POST", "/api/catalog/materials", {
    name: `Màng PET ${stamp}`,
    group: "film",
    unit: "meter",
  });
  expect(film.status).toBe(201);
  const filmId = must(film.material as { id: string } | undefined, "film").id;
  const purchase = await api(page, "POST", "/api/purchase/orders", {
    origin: "stock",
    supplierId,
    lines: [{ kind: "plain_film", materialId: filmId, quantity: metres, unitPrice: 50_000 }],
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
    lines: [{ lineId: purchaseLineId, quantity: metres }],
  });
  expect(receipt.status).toBe(201);
  return { supplierId, filmId };
}

async function approvedSalesOrder(
  page: Page,
  input: { customerId: string; productId: string; quantity: number; stamp: number },
) {
  const created = await api(page, "POST", "/api/sales/orders", {
    customerId: input.customerId,
    orderType: "new_print",
    designFileKey: `design/stage-${input.stamp}.png`,
    lines: [{ productId: input.productId, quantity: input.quantity, unitPrice: 5000 }],
  });
  expect(created.status).toBe(201);
  const order = created.order as { id: string; code: string; amountToCollect: number };
  const confirmed = await api(page, "POST", `/api/sales/orders/${order.id}/confirm`);
  expect(confirmed.status).toBe(200);
  const routed = await api(page, "POST", `/api/sales/orders/${order.id}/route`, { route: "in_house" });
  expect(routed.status).toBe(200);
  const detail = await api(page, "GET", `/api/sales/orders/${order.id}`);
  expect(detail.status).toBe(200);
  const lineId = must((detail.order as { lines: { id: string }[] }).lines[0]?.id, "sales line");
  return { ...order, lineId };
}

async function newWorkOrder(page: Page, lineId: string): Promise<{ id: string; code: string }> {
  const created = await api(page, "POST", "/api/production/orders", {
    origin: "sales",
    salesOrderLineId: lineId,
  });
  expect(created.status).toBe(201);
  return created.order as { id: string; code: string };
}

async function openCard(page: Page, stage: string, id: string): Promise<void> {
  await page.getByTestId(`production-card-${stage}-${id}`).click();
  await expect(page.locator(".drawer-panel")).toBeVisible();
}

async function closeDrawer(page: Page): Promise<void> {
  await page.locator(".drawer-header__close").click();
  await expect(page.locator(".drawer-panel")).toHaveCount(0);
}

async function addOutput(page: Page, orderId: string, stage: string, quantity: string): Promise<void> {
  await page.getByTestId("production-stage-select").selectOption(stage);
  await page.getByTestId("production-stage-output").fill(quantity);
  const [added] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().endsWith(`/api/production/orders/${orderId}/stages/${stage}/output`) &&
        response.request().method() === "POST",
    ),
    page.getByTestId("production-stage-add").click(),
  ]);
  expect(added.status()).toBe(200);
}

async function completeStage(
  page: Page,
  orderId: string,
  stage: string,
  kg: string,
  kind = "laminated_film",
): Promise<void> {
  await page.getByTestId("production-complete-stage").selectOption(stage);
  await page.getByTestId("production-complete-kind").selectOption(kind);
  await page.getByTestId("production-complete-kg").fill(kg);
  const [completed] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().endsWith(`/api/production/orders/${orderId}/stages/${stage}/complete`) &&
        response.request().method() === "POST",
    ),
    page.getByTestId("production-stage-complete").click(),
  ]);
  expect(completed.status()).toBe(200);
}

async function closeOrder(page: Page, orderId: string): Promise<void> {
  const [closed] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().endsWith(`/api/production/orders/${orderId}/close`) &&
        response.request().method() === "POST",
    ),
    page.getByTestId("production-close").click(),
  ]);
  expect(closed.status()).toBe(200);
}

test("the stage board runs a spouted order through three columns, badges, and the day-end entry", { tag: ["@M1", "@M3", "@M7", "@M11", "@M12", "@M13", "@S9"] }, async ({
  page,
  request,
  browser,
}) => {
  test.setTimeout(300_000);
  await resetFixture(request);
  const stamp = Date.now();

  await newPage(page, DIRECTOR);
  const { filmId } = await supplierWithFilm(page, stamp, 6000);
  const scrapId = await ensureScrapMaterial(page, stamp);

  const postpaid = await api(page, "POST", "/api/catalog/partners", {
    name: `Khách trả sau ${stamp}`,
    roles: ["customer"],
    customerPaymentMode: "postpaid",
  });
  expect(postpaid.status).toBe(201);
  const customerId = must(postpaid.partner as { id: string } | undefined, "customer").id;

  const productName = `Túi vòi ${stamp}`;
  const product = await api(page, "POST", "/api/catalog/products", {
    name: productName,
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
    customerId,
  });
  expect(product.status).toBe(201);
  const productId = must(product.product as { id: string } | undefined, "product").id;
  const bom = await api(page, "POST", `/api/catalog/products/${productId}/bom`, {
    lines: [{ materialId: filmId, quantity: "1.2" }],
  });
  expect(bom.status).toBe(200);

  const salesOrder = await approvedSalesOrder(page, { customerId, productId, quantity: 1000, stamp });
  const workOrder = await newWorkOrder(page, salesOrder.lineId);

  await page.goto("/production");
  await expect(page.getByTestId("production-board")).toBeVisible();
  for (const stage of ["laminate", "cut", "accessories"]) {
    await expect(page.getByTestId(`production-column-${stage}`)).toBeVisible();
  }
  await expect(page.getByTestId("production-column-blowing")).toHaveCount(0);
  await expect(page.getByTestId("production-column-done")).toHaveCount(0);
  await expect(page.getByTestId(`production-card-cut-${workOrder.id}`)).toHaveCount(0);

  const approved = await api(page, "POST", `/api/production/orders/${workOrder.id}/approve`);
  expect(approved.status).toBe(200);
  await page.reload();
  await expect(page.getByTestId(`production-card-cut-${workOrder.id}`)).toBeVisible();
  await expect(
    page.getByTestId(`production-row-cut-waiting`).getByTestId(`production-card-cut-${workOrder.id}`),
  ).toBeVisible();
  await expect(
    page.getByTestId(`production-row-accessories-waiting`).getByTestId(
      `production-card-accessories-${workOrder.id}`,
    ),
  ).toBeVisible();
  await expect(page.getByTestId(`production-card-code-cut-${workOrder.id}`)).toHaveText(workOrder.code);
  await expect(page.getByTestId(`production-card-code-accessories-${workOrder.id}`)).toHaveText(workOrder.code);
  await expect(page.getByTestId(`production-badge-settlement-accessories-${workOrder.id}`)).toBeVisible();

  await test.step("an approve that stock cannot cover refuses whole and leaves the order draft", async () => {
    const starved = await approvedSalesOrder(page, {
      customerId,
      productId,
      quantity: 5000,
      stamp: stamp + 1,
    });
    const blocked = await newWorkOrder(page, starved.lineId);
    const refused = await api(page, "POST", `/api/production/orders/${blocked.id}/approve`);
    expect(refused.status).toBe(400);
    expect(refused.error).toBe("insufficient_raw_material");
    const left = await api(page, "GET", `/api/production/orders/${blocked.id}`);
    expect((left.order as { state: string }).state).toBe("draft");
  });

  await test.step("the accountant opens the board, enters a stage number, and cannot create, approve, or close", async () => {
    const accountantContext = await browser.newContext();
    const accountantPage = await accountantContext.newPage();
    await newPage(accountantPage, ACCOUNTANT);
    await accountantPage.goto("/production");
    await expect(accountantPage.getByTestId("production-board")).toBeVisible();
    await expect(accountantPage.getByTestId("production-create-open")).toHaveCount(0);
    await openCard(accountantPage, "cut", workOrder.id);
    await addOutput(accountantPage, workOrder.id, "cut", "5");
    await expect(accountantPage.getByTestId(`production-stage-cut`)).toContainText("5");
    expect((await api(accountantPage, "POST", `/api/production/orders/${workOrder.id}/approve`)).status).toBe(403);
    expect((await api(accountantPage, "POST", `/api/production/orders/${workOrder.id}/close`)).status).toBe(403);
    expect(
      (await api(accountantPage, "POST", `/api/production/orders/${workOrder.id}/stages/cut/complete`, {
        scrapKind: "laminated_film",
        scrapQuantity: 0,
      })).status,
    ).toBe(403);
    await accountantContext.close();
  });

  await page.reload();
  await openCard(page, "cut", workOrder.id);
  await expect(page.getByTestId(`production-stage-cut`)).toContainText("5");
  await addOutput(page, workOrder.id, "cut", "895");
  await expect(page.getByTestId("production-view-produced")).toHaveText("900 cái");
  await closeDrawer(page);
  await expect(
    page.getByTestId("production-row-cut-doing").getByTestId(`production-card-cut-${workOrder.id}`),
  ).toBeVisible();
  await expect(page.getByTestId(`production-card-output-cut-${workOrder.id}`)).toContainText("900 cái");

  await test.step("the priority tag covers every card and the pause drops every card", async () => {
    await openCard(page, "cut", workOrder.id);
    const [marked] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.url().endsWith(`/api/production/orders/${workOrder.id}/priority`) &&
          response.request().method() === "POST",
      ),
      page.getByTestId("production-priority").click(),
    ]);
    expect(marked.status()).toBe(200);
    await expect(page.getByTestId("production-history")).toContainText("Ưu tiên");
    await closeDrawer(page);
    await expect(page.getByTestId(`production-badge-priority-cut-${workOrder.id}`)).toBeVisible();
    await expect(page.getByTestId(`production-badge-priority-accessories-${workOrder.id}`)).toBeVisible();

    await openCard(page, "cut", workOrder.id);
    await page.getByTestId("production-pause-reason").fill("Hết màng");
    const [paused] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.url().endsWith(`/api/production/orders/${workOrder.id}/pause`) &&
          response.request().method() === "POST",
      ),
      page.getByTestId("production-pause-submit").click(),
    ]);
    expect(paused.status()).toBe(200);
    await closeDrawer(page);
    await expect(
      page.getByTestId(`production-row-cut-waiting`).getByTestId(`production-card-cut-${workOrder.id}`),
    ).toBeVisible();
    await expect(page.getByTestId(`production-badge-paused-cut-${workOrder.id}`)).toContainText("Hết màng");
    await expect(page.getByTestId(`production-badge-paused-accessories-${workOrder.id}`)).toContainText("Hết màng");

    await openCard(page, "cut", workOrder.id);
    await expect(page.getByTestId("production-stage-form")).toHaveCount(0);
    const refused = await api(page, "POST", `/api/production/orders/${workOrder.id}/stages/cut/output`, {
      quantity: 10,
    });
    expect(refused.status).toBe(400);
    expect(refused.error).toBe("order_paused");
    const [resumed] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.url().endsWith(`/api/production/orders/${workOrder.id}/resume`) &&
          response.request().method() === "POST",
      ),
      page.getByTestId("production-resume").click(),
    ]);
    expect(resumed.status()).toBe(200);
    await closeDrawer(page);
    await expect(
      page.getByTestId("production-row-cut-doing").getByTestId(`production-card-cut-${workOrder.id}`),
    ).toBeVisible();
    await page.screenshot({ path: path.join(test.info().outputDir, "stage-board.png"), fullPage: false });
  });

  await test.step("the completion tick closes cut and the money gate holds accessories", async () => {
    await openCard(page, "cut", workOrder.id);
    await completeStage(page, workOrder.id, "cut", "1.5");
    await expect(page.getByTestId(`production-badge-done-cut-${workOrder.id}`)).toBeVisible();
    await closeDrawer(page);
    await expect(page.getByTestId(`production-card-cut-${workOrder.id}`)).toBeVisible();

    await openCard(page, "accessories", workOrder.id);
    await page.getByTestId("production-stage-select").selectOption("accessories");
    await page.getByTestId("production-stage-output").fill("900");
    const [refused] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.url().endsWith(`/api/production/orders/${workOrder.id}/stages/accessories/output`) &&
          response.request().method() === "POST",
      ),
      page.getByTestId("production-stage-add").click(),
    ]);
    expect(refused.status()).toBe(400);
    expect(((await refused.json()) as { error?: string }).error).toBe("gate2_receivable_unpaid");
    await expect(page.getByTestId("production-alert")).toContainText("công nợ");
    await page.screenshot({ path: path.join(test.info().outputDir, "stage-settlement.png"), fullPage: false });
    await closeDrawer(page);
  });

  await test.step("the collection clears the badge and accessories reports", async () => {
    const collected = await api(page, "POST", "/api/money/vouchers", {
      category: "customer_receipt",
      partnerId: customerId,
      account: "sacom",
      unit: "van_phat",
      amount: 4_860_000,
      note: `Thu đủ ${salesOrder.code}`,
      allocations: [
        { referenceType: "sales_order", referenceId: salesOrder.id, allocatedAmount: 4_860_000 },
      ],
    });
    expect(collected.status).toBe(201);
    await page.reload();
    await expect(page.getByTestId(`production-badge-settlement-accessories-${workOrder.id}`)).toHaveCount(0);
    await openCard(page, "accessories", workOrder.id);
    await page.getByTestId("production-stage-select").selectOption("accessories");
    await page.getByTestId("production-stage-output").fill("901");
    const [aboveCut] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.url().endsWith(`/api/production/orders/${workOrder.id}/stages/accessories/output`) &&
          response.request().method() === "POST",
      ),
      page.getByTestId("production-stage-add").click(),
    ]);
    expect(aboveCut.status()).toBe(400);
    expect(((await aboveCut.json()) as { error?: string }).error).toBe("accessory_above_cut");
    await addOutput(page, workOrder.id, "accessories", "900");
    await expect(page.getByTestId(`production-stage-accessories`)).toContainText("900");
    await closeDrawer(page);
    await expect(
      page.getByTestId("production-row-accessories-doing").getByTestId(
        `production-card-accessories-${workOrder.id}`,
      ),
    ).toBeVisible();
  });

  await test.step("a supplementary issue lowers the film before close", async () => {
    await openCard(page, "cut", workOrder.id);
    const issuesBefore = await page.getByTestId("production-issues").locator("tbody tr").count();
    await page.getByTestId("production-issue-material").selectOption(filmId);
    await page.getByTestId("production-issue-qty").fill("100");
    const [issued] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.url().endsWith(`/api/production/orders/${workOrder.id}/issues`) &&
          response.request().method() === "POST",
      ),
      page.getByTestId("production-issue-submit").click(),
    ]);
    expect(issued.status()).toBe(201);
    expect(closingOf(await stockRows(page), filmId)).toBe(4700);
    await expect(page.getByTestId("production-issues").locator("tbody tr")).toHaveCount(issuesBefore + 1);

    await page.getByTestId("production-issue-material").selectOption(filmId);
    await page.getByTestId("production-issue-qty").fill("5000");
    const [shortIssue] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.url().endsWith(`/api/production/orders/${workOrder.id}/issues`) &&
          response.request().method() === "POST",
      ),
      page.getByTestId("production-issue-submit").click(),
    ]);
    expect(shortIssue.status()).toBe(400);
    expect(((await shortIssue.json()) as { error?: string }).error).toBe("negative_stock");
    await closeDrawer(page);
  });

  await test.step("accessories completes and close returns the unused film", async () => {
    await openCard(page, "accessories", workOrder.id);
    await completeStage(page, workOrder.id, "accessories", "0", "mono_film");
    await expect(page.getByTestId(`production-badge-done-accessories-${workOrder.id}`)).toBeVisible();
    await closeOrder(page, workOrder.id);
    await expect(page.getByTestId("production-view-pill")).toHaveText("Xong");
    await closeDrawer(page);
    await expect(page.getByTestId(`production-card-cut-${workOrder.id}`)).toHaveCount(0);
    await expect(page.getByTestId(`production-card-accessories-${workOrder.id}`)).toHaveCount(0);

    const stock = await stockRows(page);
    expect(closingOf(stock, filmId)).toBe(4920);
    expect(closingOf(stock, productId)).toBe(900);
    expect(closingOf(stock, scrapId)).toBe(1.5);

    const detail = await api(page, "GET", `/api/sales/orders/${salesOrder.id}`);
    const order = detail.order as {
      amountToCollect: number;
      orderPaid: number;
      orderReceivable: number;
    };
    expect(order.amountToCollect).toBe(4_860_000);
    expect(order.orderPaid).toBe(4_860_000);
    expect(order.orderReceivable).toBe(0);
  });

  await page.context().close();
});

test("a done order corrects its cut total down and runs a rework on the same line", { tag: ["@M9"] }, async ({
  page,
  request,
}) => {
  test.setTimeout(240_000);
  await resetFixture(request);
  const stamp = Date.now();

  await newPage(page, DIRECTOR);
  const { filmId } = await supplierWithFilm(page, stamp, 3000);
  const scrapId = await ensureScrapMaterial(page, stamp);
  const scrapBefore = closingOf(await stockRows(page), scrapId);

  const customer = await api(page, "POST", "/api/catalog/partners", {
    name: `Khách lên bù ${stamp}`,
    roles: ["customer"],
    customerPaymentMode: "postpaid",
  });
  expect(customer.status).toBe(201);
  const customerId = must(customer.partner as { id: string } | undefined, "customer").id;

  const product = await api(page, "POST", "/api/catalog/products", {
    name: `Túi lên bù ${stamp}`,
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

  const salesOrder = await approvedSalesOrder(page, { customerId, productId, quantity: 1000, stamp });
  const workOrder = await newWorkOrder(page, salesOrder.lineId);
  expect((await api(page, "POST", `/api/production/orders/${workOrder.id}/approve`)).status).toBe(200);

  await page.goto("/production");
  await openCard(page, "cut", workOrder.id);
  await addOutput(page, workOrder.id, "cut", "900");
  await completeStage(page, workOrder.id, "cut", "0");
  await closeOrder(page, workOrder.id);
  await expect(page.getByTestId("production-view-pill")).toHaveText("Xong");

  await test.step("the done cut total corrects down and the stock follows", async () => {
    await page.getByTestId("production-correct-stage").selectOption("cut");
    await page.getByTestId("production-correct-output").fill("800");
    const [corrected] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.url().endsWith(`/api/production/orders/${workOrder.id}/stages/cut/correct`) &&
          response.request().method() === "POST",
      ),
      page.getByTestId("production-correct-submit").click(),
    ]);
    expect(corrected.status()).toBe(200);
    await expect(page.getByTestId("production-view-produced")).toHaveText("800 cái");
    expect(closingOf(await stockRows(page), productId)).toBe(800);
  });

  await test.step("the rework opens on the same line with its reason", async () => {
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
    expect(body.order.code).toMatch(/^SX-\d{4}-\d{3}$/);
    expect(body.order.salesOrderLineId).toBe(salesOrder.lineId);
    expect(body.order.reworkOfCode).toBe(workOrder.code);
    const reworkId = body.order.id;

    const [approved] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.url().endsWith(`/api/production/orders/${reworkId}/approve`) &&
          response.request().method() === "POST",
      ),
      page.getByTestId("production-approve").click(),
    ]);
    expect(approved.status()).toBe(200);
    await addOutput(page, reworkId, "cut", "100");
    await completeStage(page, reworkId, "cut", "0");
    await closeOrder(page, reworkId);
    await expect(page.getByTestId("production-view-pill")).toHaveText("Xong");

    const prior = await api(page, "GET", `/api/production/orders/${workOrder.id}`);
    const rework = await api(page, "GET", `/api/production/orders/${reworkId}`);
    expect((prior.order as { producedQuantity: number }).producedQuantity).toBe(800);
    expect((rework.order as { producedQuantity: number }).producedQuantity).toBe(100);
    const stock = await stockRows(page);
    expect(closingOf(stock, productId)).toBe(900);
    expect(closingOf(stock, filmId)).toBe(1800);
    expect(closingOf(stock, scrapId) - scrapBefore).toBe(0);
  });

  await page.context().close();
});

test("a stock work order creates from the drawer and runs into stock with no sales order", { tag: ["@M2"] }, async ({
  page,
  request,
}) => {
  test.setTimeout(240_000);
  await resetFixture(request);
  const stamp = Date.now();

  await newPage(page, DIRECTOR);
  const { filmId } = await supplierWithFilm(page, stamp, 1000);
  const scrapId = await ensureScrapMaterial(page, stamp);
  const scrapBefore = closingOf(await stockRows(page), scrapId);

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

  await page.goto("/production");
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
  const orderId = body.order.id;
  expect(body.order.code).toMatch(/^SX-\d{4}-\d{3}$/);
  expect(body.order.salesOrderCode).toBeNull();
  expect(body.order.salesOrderLineId).toBeNull();
  await expect(page.getByTestId("production-view-pill")).toHaveText("Nháp lệnh");
  await test.step("the draft drawer shows its action footer", async () => {
    await expect(page.locator(".drawer-panel .drawer-footer")).toBeVisible();
  });

  const [approved] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().endsWith(`/api/production/orders/${orderId}/approve`) &&
        response.request().method() === "POST",
    ),
    page.getByTestId("production-approve").click(),
  ]);
  expect(approved.status()).toBe(200);
  expect(closingOf(await stockRows(page), filmId)).toBe(880);
  await closeDrawer(page);

  await openCard(page, "cut", orderId);
  await addOutput(page, orderId, "cut", "100");
  await completeStage(page, orderId, "cut", "0.5");
  await addOutput(page, orderId, "accessories", "100");
  await completeStage(page, orderId, "accessories", "0", "mono_film");
  await closeOrder(page, orderId);
  await expect(page.getByTestId("production-view-pill")).toHaveText("Xong");
  await test.step("the finished stock drawer ends at the panel bottom with no footer reserve", async () => {
    await expect(page.locator(".drawer-panel .drawer-footer")).toHaveCount(0);
    const state = await page.locator(".drawer-panel").evaluate((panel) => {
      const body = panel.querySelector(".drawer-view__body");
      if (body === null) throw new Error("the drawer has no body");
      const panelRect = panel.getBoundingClientRect();
      const bodyRect = body.getBoundingClientRect();
      return {
        viewportHeight: window.innerHeight,
        panelBottom: panelRect.bottom,
        bodyBottom: bodyRect.bottom,
      };
    });
    expect(Math.abs(state.panelBottom - state.viewportHeight)).toBeLessThanOrEqual(1);
    expect(Math.abs(state.bodyBottom - state.panelBottom)).toBeLessThanOrEqual(1);

    const viewport = page.viewportSize() ?? { width: 0, height: 0 };
    const artifactDir = process.env.DEVMODE_ARTIFACT_DIR;
    if (artifactDir !== undefined) {
      await page.screenshot({
        path: path.join(artifactDir, `devmode-production-drawer-finished-${viewport.width}x${viewport.height}.png`),
      });
    }
    await page.screenshot({ path: path.join(test.info().outputDir, "devmode-production-drawer-finished.png") });
  });
  await closeDrawer(page);

  const stock = await stockRows(page);
  expect(closingOf(stock, productId)).toBe(100);
  expect(closingOf(stock, filmId)).toBe(880);
  expect(closingOf(stock, scrapId) - scrapBefore).toBe(0.5);
  await expect(page.getByTestId(`production-card-cut-${orderId}`)).toHaveCount(0);

  await page.context().close();
});

test("workshop manager opens the board and warehouse is refused", { tag: ["@A3"] }, async ({ browser, request }) => {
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

test("an overrun bills the overrun and a credit order reports accessories with its receivable open", { tag: ["@S9", "@M13"] }, async ({
  page,
  request,
}) => {
  test.setTimeout(240_000);
  await resetFixture(request);
  const stamp = Date.now();

  await newPage(page, DIRECTOR);
  const { filmId } = await supplierWithFilm(page, stamp, 3000);

  const credit = await api(page, "POST", "/api/catalog/partners", {
    name: `Khách công nợ ${stamp}`,
    roles: ["customer"],
    customerPaymentMode: "credit",
  });
  expect(credit.status).toBe(201);
  const customerId = must(credit.partner as { id: string } | undefined, "customer").id;

  const product = await api(page, "POST", "/api/catalog/products", {
    name: `Túi chạy vượt ${stamp}`,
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
    customerId,
  });
  expect(product.status).toBe(201);
  const productId = must(product.product as { id: string } | undefined, "product").id;
  const bom = await api(page, "POST", `/api/catalog/products/${productId}/bom`, {
    lines: [{ materialId: filmId, quantity: "1.2" }],
  });
  expect(bom.status).toBe(200);

  const salesOrder = await approvedSalesOrder(page, { customerId, productId, quantity: 1000, stamp });
  const workOrder = await newWorkOrder(page, salesOrder.lineId);
  expect((await api(page, "POST", `/api/production/orders/${workOrder.id}/approve`)).status).toBe(200);

  await page.goto("/production");
  await openCard(page, "cut", workOrder.id);
  await addOutput(page, workOrder.id, "cut", "1050");
  await completeStage(page, workOrder.id, "cut", "0");
  await addOutput(page, workOrder.id, "accessories", "1050");

  const detail = await api(page, "GET", `/api/sales/orders/${salesOrder.id}`);
  const order = detail.order as { amountToCollect: number; orderReceivable: number };
  expect(order.orderReceivable).toBe(5_670_000);
  expect(order.amountToCollect).toBe(5_670_000);

  await page.context().close();
});

test("a stock work order created in the drawer rereads its order and stock after reload", { tag: ["@M2"] }, async ({
  page,
  request,
}) => {
  test.setTimeout(240_000);
  await resetFixture(request);
  const stamp = Date.now();

  await newPage(page, DIRECTOR);
  const { filmId } = await supplierWithFilm(page, stamp, 1000);

  const product = await api(page, "POST", "/api/catalog/products", {
    name: `Túi NGCS tồn kho ${stamp}`,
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

  await page.goto("/production");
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
  const createdBody = (await created.json()) as { order: { id: string; code: string } };
  const orderId = createdBody.order.id;
  const orderCode = createdBody.order.code;
  expect(orderCode).toMatch(/^SX-\d{4}-\d{3}$/);
  await expect(page.getByTestId("production-view-pill")).toHaveText("Nháp lệnh");

  const [approved] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().endsWith(`/api/production/orders/${orderId}/approve`) &&
        response.request().method() === "POST",
    ),
    page.getByTestId("production-approve").click(),
  ]);
  expect(approved.status()).toBe(200);
  expect(closingOf(await stockRows(page), filmId)).toBe(880);
  await closeDrawer(page);

  await page.reload();
  await expect(page.getByTestId("production-board")).toBeVisible();
  await expect(
    page.getByTestId(`production-row-cut-waiting`).getByTestId(`production-card-cut-${orderId}`),
  ).toBeVisible();
  await expect(page.getByTestId(`production-card-code-cut-${orderId}`)).toHaveText(orderCode);
  await openCard(page, "cut", orderId);
  await expect(page.getByTestId("production-view-pill")).toHaveText("Sẵn sàng");
  await closeDrawer(page);

  const reread = await api(page, "GET", `/api/production/orders/${orderId}`);
  expect((reread.order as { state: string }).state).toBe("ready");
  expect(closingOf(await stockRows(page), filmId)).toBe(880);

  await openCard(page, "cut", orderId);
  await addOutput(page, orderId, "cut", "100");
  await completeStage(page, orderId, "cut", "0");
  await addOutput(page, orderId, "accessories", "100");
  await completeStage(page, orderId, "accessories", "0", "mono_film");
  await closeOrder(page, orderId);
  await expect(page.getByTestId("production-view-pill")).toHaveText("Xong");
  await closeDrawer(page);

  await page.reload();
  await expect(page.getByTestId("production-board")).toBeVisible();
  await expect(page.getByTestId(`production-card-cut-${orderId}`)).toHaveCount(0);
  const stock = await stockRows(page);
  expect(closingOf(stock, productId)).toBe(100);
  expect(closingOf(stock, filmId)).toBe(880);

  await page.context().close();
});
