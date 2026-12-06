import path from "node:path";

import { establishSession, expect, resetFixture, test } from "./fixture.ts";

const DIRECTOR = "0901000003";

const money = (value: number) => `${new Intl.NumberFormat("vi-VN").format(value)} đ`;

test.use({ viewport: { width: 1920, height: 1080 } });

test("purchase drawer sync: film and warehouse chips, meta, thumb, and thousand separators", { tag: ["@P1"] }, async ({
  page,
  request,
}) => {
  test.setTimeout(240_000);
  await resetFixture(request);
  await establishSession(page, DIRECTOR);
  const stamp = Date.now();

  const customerRes = await page.request.post("/api/catalog/partners", {
    data: { name: `KH Drawer ${stamp}`, roles: ["customer"], customerPaymentMode: "postpaid" },
  });
  expect(customerRes.status()).toBe(201);
  const { partner: customer } = (await customerRes.json()) as { partner: { id: string } };

  const filmSupplierRes = await page.request.post("/api/catalog/partners", {
    data: { name: "TRANG TÍN", roles: ["supplier"], supplierKind: "material", supplierPaymentMode: "postpaid" },
  });
  expect(filmSupplierRes.status()).toBe(201);
  const { partner: filmSupplier } = (await filmSupplierRes.json()) as { partner: { id: string } };

  const stockSupplierRes = await page.request.post("/api/catalog/partners", {
    data: { name: "SUNGDO", roles: ["supplier"], supplierKind: "material", supplierPaymentMode: "postpaid" },
  });
  expect(stockSupplierRes.status()).toBe(201);
  const { partner: stockSupplier } = (await stockSupplierRes.json()) as { partner: { id: string } };

  const extraSupplierRes = await page.request.post("/api/catalog/partners", {
    data: { name: `NCC Phu ${stamp}`, roles: ["supplier"], supplierKind: "material", supplierPaymentMode: "postpaid" },
  });
  expect(extraSupplierRes.status()).toBe(201);
  const { partner: extraSupplier } = (await extraSupplierRes.json()) as { partner: { id: string } };

  const keoRes = await page.request.post("/api/catalog/materials", {
    data: { name: `Keo Drawer ${stamp}`, group: "chemical", unit: "kg" },
  });
  expect(keoRes.status()).toBe(201);
  await keoRes.json();

  const voiRes = await page.request.post("/api/catalog/materials", {
    data: { name: `Voi Drawer ${stamp}`, group: "accessory", unit: "piece" },
  });
  expect(voiRes.status()).toBe(201);

  const filmRes = await page.request.post("/api/catalog/materials", {
    data: { name: `Mang Ghep Drawer ${stamp}`, group: "film", unit: "kg" },
  });
  expect(filmRes.status()).toBe(201);
  const { material: film } = (await filmRes.json()) as { material: { id: string } };

  const productRes = await page.request.post("/api/catalog/products", {
    data: {
      name: `Tui ghep Drawer ${stamp}`,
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
      sellingPrice: "50000",
      customerId: customer.id,
    },
  });
  expect(productRes.status()).toBe(201);
  const { product } = (await productRes.json()) as { product: { id: string } };

  const bomRes = await page.request.post(`/api/catalog/products/${product.id}/bom`, {
    data: { lines: [{ materialId: film.id, quantity: "1", unit: "kg" }] },
  });
  expect(bomRes.status()).toBe(200);

  const orderRes = await page.request.post("/api/sales/orders", {
    data: {
      customerId: customer.id,
      brand: `Drawer ${stamp}`,
      orderType: "new_print",
      designFileKey: "design/drawer-sync.png",
      lines: [{ productId: product.id, productName: `Tui ghep Drawer ${stamp}`, quantity: "500", unitPrice: "50000" }],
    },
  });
  expect(orderRes.status()).toBe(201);
  const { order: salesOrder } = (await orderRes.json()) as { order: { id: string } };

  expect((await page.request.post(`/api/sales/orders/${salesOrder.id}/confirm`)).status()).toBe(200);
  const routeRes = await page.request.post(`/api/sales/orders/${salesOrder.id}/route`, {
    data: { route: "combine" },
  });
  expect(routeRes.status()).toBe(200);

  await test.step("order mode create: film chips, meta, thumb, and 3-row ledger", async () => {
    await page.goto("/purchase");
    const needRow = page.getByTestId(`need-row-${salesOrder.id}`);
    await expect(needRow).toBeVisible();
    await needRow.getByTestId("need-create-po-btn").click();
    await expect(page.locator(".drawer-panel")).toBeVisible();

    const filmChip = page.getByTestId(`po-supplier-chip-${filmSupplier.id}`);
    await expect(filmChip).toBeVisible();
    await expect(filmChip).toHaveText("TRANG TÍN");

    await expect(page.getByTestId("po-create-meta")).toContainText("In mới");
    await expect(page.getByTestId("po-thumb")).toBeVisible();
    await expect(page.getByTestId("po-create-amount")).toBeVisible();

    await page.screenshot({
      path: path.join(test.info().outputDir, "purchase_drawer_sync_create_order.png"),
      fullPage: true,
      animations: "disabled",
    });

    await filmChip.click();
    await page.getByPlaceholder("Ghi chú đơn mua...").fill(`Giao sớm ${stamp}`);
    const [created] = await Promise.all([
      page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname === "/api/purchase/orders" &&
          response.request().method() === "POST",
      ),
      page.getByTestId("po-create-submit-btn").click(),
    ]);
    expect(created.status()).toBe(201);
  });

  let poId = "";
  await test.step("order mode view: supplier title, meta, note, thumb, and 5-row ledger", async () => {
    const poRow = page.locator(`tr[data-testid^="po-row-"]`).first();
    await expect(poRow).toBeVisible();
    poId = (await poRow.getAttribute("data-testid"))?.replace(/^po-row-/, "") ?? "";
    expect(poId).not.toBe("");

    await poRow.click();
    await expect(page.locator(".drawer-panel")).toBeVisible();
    await expect(page.locator(".drawer-header__title")).toHaveText("TRANG TÍN");
    await expect(page.getByTestId("po-view-status")).toHaveText("Đã đặt");

    const meta = page.getByTestId("po-view-meta");
    await expect(meta).toContainText(`KH Drawer ${stamp}`);
    await expect(meta).toContainText("In mới");
    await expect(meta).toContainText("Kết hợp");

    await expect(page.getByTestId("po-note-strip")).toContainText(`Giao sớm ${stamp}`);
    await expect(page.getByTestId("po-thumb")).toBeVisible();

    const stored = (
      (await (await page.request.get(`/api/purchase/orders/${poId}`)).json()) as {
        order: { subtotal: number; vat: number; amount: number };
      }
    ).order;
    expect(stored.subtotal).toBe(25_000_000);
    await expect(page.getByTestId("po-subtotal")).toHaveText(money(25_000_000));
    await expect(page.getByTestId("po-vat")).toHaveText(money(2_000_000));
    await expect(page.getByTestId("po-amount")).toHaveText(money(27_000_000));

    const docs = page.getByTestId("po-view-docs");
    await expect(docs).not.toHaveAttribute("open", "");

    await page.screenshot({
      path: path.join(test.info().outputDir, "purchase_drawer_sync_view_order.png"),
      fullPage: true,
      animations: "disabled",
    });
    await page.locator(".drawer-header__close").click();
  });

  await test.step("stock mode create: warehouse chips filter materials, no unit chips", async () => {
    await page.getByTestId("purchase-tab-stock").click();
    await expect(page.getByTestId("stock-purchase-table")).toBeVisible();
    await page.getByTestId("stock-create-po-btn").click();
    await expect(page.locator(".drawer-panel")).toBeVisible();

    const stockChip = page.getByTestId(`po-supplier-chip-${stockSupplier.id}`);
    await expect(stockChip).toBeVisible();
    await expect(stockChip).toHaveText("SUNGDO");
    await expect(page.locator(".drawer-panel")).not.toContainText("Vạn Phát");

    await stockChip.click();
    const options = await page.getByTestId("po-line-material-0").locator("option").allTextContents();
    expect(options).toEqual([`Keo Drawer ${stamp}`]);

    await page.getByTestId("po-line-qty-0").fill("40");
    await expect(page.getByTestId("po-unlock-supplier")).toBeVisible();
    await page.getByTestId("po-unlock-supplier").click();
    const extraChip = page.getByTestId(`po-supplier-chip-${extraSupplier.id}`);
    await expect(extraChip).toBeEnabled();
    await extraChip.click();
    const unlockedOptions = await page.getByTestId("po-line-material-0").locator("option").allTextContents();
    expect([...unlockedOptions].sort()).toEqual(
      [`Keo Drawer ${stamp}`, `Voi Drawer ${stamp}`, `Mang Ghep Drawer ${stamp}`].sort(),
    );

    await stockChip.click();
    await page.screenshot({
      path: path.join(test.info().outputDir, "purchase_drawer_sync_create_stock.png"),
      fullPage: true,
      animations: "disabled",
    });

    const [created] = await Promise.all([
      page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname === "/api/purchase/orders" &&
          response.request().method() === "POST",
      ),
      page.getByTestId("po-create-submit-btn").click(),
    ]);
    expect(created.status()).toBe(201);
  });

  await test.step("stock mode view: creator-only meta and 5-row ledger", async () => {
    const stockRow = page.locator(`tr[data-testid^="stock-order-row-"]`).first();
    await expect(stockRow).toBeVisible();
    await stockRow.click();
    await expect(page.locator(".drawer-panel")).toBeVisible();
    await expect(page.locator(".drawer-header__title")).toHaveText("SUNGDO");

    const meta = page.getByTestId("po-view-meta");
    await expect(meta).not.toBeEmpty();
    await expect(meta).not.toContainText("In mới");
    await expect(page.getByTestId("po-thumb")).toHaveCount(0);
    await expect(page.getByTestId("po-note-strip")).toHaveCount(0);
    await expect(page.getByTestId("po-subtotal")).toHaveText(money(50_000_000));
    await expect(page.getByTestId("po-vat")).toHaveText(money(4_000_000));
    await expect(page.getByTestId("po-amount")).toHaveText(money(54_000_000));

    await page.screenshot({
      path: path.join(test.info().outputDir, "purchase_drawer_sync_view_stock.png"),
      fullPage: true,
      animations: "disabled",
    });
    await page.locator(".drawer-header__close").click();
  });
});
