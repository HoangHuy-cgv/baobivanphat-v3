import path from "node:path";

import { establishSession, expect, resetFixture, test, type Page } from "./fixture.ts";

const DIRECTOR = "0901000003";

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

async function readyStockOrder(page: Page, stamp: number): Promise<{ orderId: string }> {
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

  const product = await api(page, "POST", "/api/catalog/products", {
    name: `Túi NGCS kho ${stamp}`,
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

  const created = await api(page, "POST", "/api/production/orders", {
    origin: "stock",
    productId,
    quantity: 100,
  });
  expect(created.status).toBe(201);
  const orderId = must(created.order as { id: string } | undefined, "work order").id;
  const approved = await api(page, "POST", `/api/production/orders/${orderId}/approve`);
  expect(approved.status).toBe(200);
  return { orderId };
}

async function reportStage(page: Page, orderId: string, stage: string, quantity: string, kg: string): Promise<void> {
  await page.getByTestId("production-stage-select").selectOption(stage);
  await page.getByTestId("production-stage-output").fill(quantity);
  const [reported] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().endsWith(`/api/production/orders/${orderId}/stages/${stage}/output`) &&
        response.request().method() === "POST",
    ),
    page.getByTestId("production-stage-add").click(),
  ]);
  expect(reported.status()).toBe(200);

  await page.getByTestId("production-complete-stage").selectOption(stage);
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

test("a finished stock order drawer ends at the panel bottom with no footer reserve", { tag: ["@M2"] }, async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  await resetFixture(request);
  await establishSession(page, DIRECTOR);
  const { orderId } = await readyStockOrder(page, Date.now());

  await page.goto("/production");
  await page.getByTestId(`production-card-cut-${orderId}`).click();
  await expect(page.locator(".drawer-panel")).toBeVisible();

  await reportStage(page, orderId, "cut", "100", "0");
  await reportStage(page, orderId, "accessories", "100", "0");

  const [closed] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().endsWith(`/api/production/orders/${orderId}/close`) &&
        response.request().method() === "POST",
    ),
    page.getByTestId("production-close").click(),
  ]);
  expect(closed.status()).toBe(200);
  await expect(page.getByTestId("production-view-pill")).toHaveText("Xong");

  await test.step("the finished drawer reserves no bottom strip", async () => {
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
        footerCount: panel.querySelectorAll(".drawer-footer").length,
      };
    });
    expect(state.footerCount).toBe(0);
    expect(Math.abs(state.panelBottom - state.viewportHeight)).toBeLessThanOrEqual(1);
    expect(Math.abs(state.bodyBottom - state.panelBottom)).toBeLessThanOrEqual(1);
  });

  const viewport = page.viewportSize() ?? { width: 0, height: 0 };
  const artifactDir = process.env.DEVMODE_ARTIFACT_DIR;
  if (artifactDir !== undefined) {
    await page.screenshot({
      path: path.join(artifactDir, `devmode-production-drawer-finished-${viewport.width}x${viewport.height}.png`),
    });
  }
  await page.screenshot({ path: path.join(test.info().outputDir, "devmode-production-drawer-finished.png") });

  await page.locator(".drawer-header__close").click();
  await expect(page.locator(".drawer-panel")).toHaveCount(0);
  await page.context().close();
});
