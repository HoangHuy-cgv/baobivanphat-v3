import path from "node:path";

import { establishSession, expect, expectViewportFit, resetFixture, test } from "./fixture.ts";

const WAREHOUSE = "0901000001";
const ACCOUNTANT = "0901000002";
const DIRECTOR = "0901000003";

const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

test.use({ viewport: { width: 1920, height: 1080 } });

test("purchase hub: director and accountant access, 3 tabs, PO lifecycle, silk screen, and stock purchases", { tag: ["@P1", "@P3", "@P4", "@P5", "@P6"] }, async ({
  page,
  request,
}) => {
  test.setTimeout(240_000);
  await resetFixture(request);

  await establishSession(page, WAREHOUSE);
  await page.goto("/purchase");
  await expect(page.getByTestId("screen-refusal")).toBeVisible();
  await expect(page.locator("body")).not.toContainText("Unexpected Application Error");

  await establishSession(page, DIRECTOR);
  await page.goto("/purchase");
  await expect(page).toHaveURL("/purchase");
  await expect(page.getByTestId("purchase-tab-order")).toBeVisible();
  await expect(page.getByTestId("purchase-tab-silk")).toBeVisible();
  await expect(page.getByTestId("purchase-tab-stock")).toBeVisible();

  await expectViewportFit(page);

  const stamp = Date.now();

  const customerRes = await page.request.post("/api/catalog/partners", {
    data: { name: `KH ${stamp}`, roles: ["customer"], customerPaymentMode: "postpaid" },
  });
  expect(customerRes.status()).toBe(201);
  const { partner: customer } = (await customerRes.json()) as { partner: { id: string } };

  const supplierRes = await page.request.post("/api/catalog/partners", {
    data: { name: `NCC ${stamp}`, roles: ["supplier"], supplierKind: "material", supplierPaymentMode: "credit" },
  });
  expect(supplierRes.status()).toBe(201);
  const { partner: supplier } = (await supplierRes.json()) as { partner: { id: string } };

  const silkSupplierRes = await page.request.post("/api/catalog/partners", {
    data: { name: `In Lua ${stamp}`, roles: ["supplier"], supplierKind: "silk", supplierPaymentMode: "credit" },
  });
  expect(silkSupplierRes.status()).toBe(201);

  const materialRes = await page.request.post("/api/catalog/materials", {
    data: { name: `Mang ${stamp}`, group: "film", unit: "kg" },
  });
  expect(materialRes.status()).toBe(201);
  const { material } = (await materialRes.json()) as { material: { id: string } };

  const productRes = await page.request.post("/api/catalog/products", {
    data: {
      name: `Tui don ${stamp}`,
      productGroup: "single_film_pouch",
      printType: "silk_screen",
      pouchStyle: "pillow_bag",
      sealType: "back_center",
      closure: "open",
      features: [],
      handleType: "none",
      lengthMm: "240",
      widthMm: "160",
      thicknessMic: "60",
      sellingPrice: "45000",
    },
  });
  expect(productRes.status()).toBe(201);
  const { product } = (await productRes.json()) as { product: { id: string } };

  await page.request.post(`/api/catalog/products/${product.id}/bom`, {
    data: {
      lines: [{ materialId: material.id, quantity: "1", unit: "kg" }],
    },
  });

  const orderRes = await page.request.post("/api/sales/orders", {
    data: {
      customerId: customer.id,
      brand: `Hieu ${stamp}`,
      orderType: "new_print",
      designFileKey: "design/test-silk.png",
      lines: [
        {
          productId: product.id,
          productName: `Tui don ${stamp}`,
          quantity: "500",
          unitPrice: "45000",
        },
      ],
    },
  });
  expect(orderRes.status()).toBe(201);
  const { order: salesOrder } = (await orderRes.json()) as { order: { id: string } };

  const confirmRes = await page.request.post(`/api/sales/orders/${salesOrder.id}/confirm`);
  expect(confirmRes.status()).toBe(200);

  await page.goto("/purchase");
  await expect(page.getByTestId("order-purchase-table")).toBeVisible();

  const needRow = page.getByTestId(`need-row-${salesOrder.id}`);
  await expect(needRow).toBeVisible();
  await expect(needRow).toContainText(`KH ${stamp}`);
  await page.screenshot({ path: path.join(test.info().outputDir, "purchase_app_order_tab_1920.png"), fullPage: true });

  await needRow.getByTestId("need-create-po-btn").click();

  await expect(page.locator(".drawer-panel")).toBeVisible();
  const supplierSelect = page.getByTestId("po-supplier-select");
  await expect(supplierSelect).toBeVisible();
  await page.screenshot({ path: path.join(test.info().outputDir, "purchase_drawer_create_po_1920.png"), fullPage: true, animations: "disabled" });
  await supplierSelect.selectOption(supplier.id);

  await page.getByTestId("po-create-submit-btn").click();

  await expect(page.getByTestId("order-purchase-table")).toBeVisible();
  const poRow = page.locator(`tr[data-testid^="po-row-"]`).first();
  await expect(poRow).toBeVisible();
  await expect(poRow).toContainText(`NCC ${stamp}`);

  await poRow.click();

  await expect(page.locator(".drawer-panel")).toBeVisible();
  const printBtn = page.locator(".sales-print");
  await expect(printBtn).toBeVisible();
  await expect(page.getByTestId("po-view-status")).toBeVisible();

  const poId = (await poRow.getAttribute("data-testid"))?.replace(/^po-row-/, "") ?? "";
  expect(poId).not.toBe("");
  const poRes = await page.request.get(`/api/purchase/orders/${poId}`);
  expect(poRes.status()).toBe(200);
  const { order: po } = (await poRes.json()) as {
    order: {
      subtotal: number;
      vat: number;
      amount: number;
      lines: Array<{ quantity: number; unitPrice: number; lineAmount: number }>;
    };
  };

  expect(po.lines).toHaveLength(1);
  const firstLine = po.lines[0];
  if (firstLine === undefined) throw new Error("the purchase order must have one line");
  expect(firstLine.quantity).toBe(500);
  expect(firstLine.unitPrice).toBe(50_000);
  expect(firstLine.lineAmount).toBe(25_000_000);
  expect(po.subtotal).toBe(25_000_000);
  expect(po.vat).toBe(2_000_000);
  expect(po.amount).toBe(27_000_000);
  expect(po.subtotal).toBe(po.lines.reduce((sum, line) => sum + line.lineAmount, 0));
  expect(po.vat).toBe(po.amount - po.subtotal);
  expect(po.amount).toBe(po.subtotal + po.vat);

  const money = (value: number) => `${new Intl.NumberFormat("vi-VN").format(value)} đ`;
  await expect(page.getByTestId("po-subtotal")).toHaveText(money(po.subtotal));
  await expect(page.getByTestId("po-vat")).toHaveText(money(po.vat));
  await expect(page.getByTestId("po-amount")).toHaveText(money(po.amount));

  await page.screenshot({ path: path.join(test.info().outputDir, "purchase_drawer_view_po_1920.png"), fullPage: true, animations: "disabled" });

  const noReason = await page.request.patch(`/api/purchase/orders/${poId}`, { data: { lines: [] } });
  expect(noReason.status()).toBe(400);
  expect(((await noReason.json()) as { error?: string }).error).toBe("missing_reason");

  await page.getByTestId("po-receive-open-btn").click();
  await expect(page.getByTestId("inline-receive-panel")).toBeVisible();
  await expect(page.getByTestId("receive-submit-btn")).toBeVisible();
  await page.screenshot({ path: path.join(test.info().outputDir, "purchase_drawer_receive_1920.png"), fullPage: true, animations: "disabled" });

  const receiveInput = page.locator('input[data-testid^="receive-qty-input-"]').first();
  await receiveInput.fill("400");
  await page.getByTestId("receive-submit-btn").click();

  await expect(page.getByTestId("po-view-status")).toContainText("Nhận một phần");

  const cancelBlocked = await page.request.post(`/api/purchase/orders/${poId}/cancel`, {
    data: { reason: "Thu huy sau khi nhan hang" },
  });
  expect(cancelBlocked.status()).toBe(400);
  expect(((await cancelBlocked.json()) as { error?: string }).error).toBe("po_has_posted_receipts");

  await page.getByTestId("po-return-open-btn").click();
  await expect(page.locator(".drawer-panel")).toContainText("Phiếu trả hàng");
  await expect(page.getByTestId("return-submit-btn")).toBeVisible();

  await page.getByTestId("return-reason-wrong-spec").click();

  await page.getByTestId("return-photo-file-input").setInputFiles({
    name: "proof.png",
    mimeType: "image/png",
    buffer: TINY_PNG,
  });
  await expect(page.getByTestId("return-photo-preview")).toBeVisible();
  const preview = page.getByTestId("return-photo-preview");
  await expect(preview).toHaveJSProperty("complete", true);
  await expect.poll(() => preview.evaluate((img) => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  await page.screenshot({ path: path.join(test.info().outputDir, "purchase_drawer_return_1920.png"), fullPage: true });

  const returnInput = page.locator('input[data-testid^="return-qty-input-"]').first();
  await returnInput.fill("200");
  await page.getByTestId("return-submit-btn").click();

  await expect(page.locator(".purchase-receipts-list")).toContainText("Phiếu trả hàng");

  await page.getByTestId("po-close-short-btn").click();
  await expect(page.getByTestId("po-view-status")).toContainText("Đã nhận đủ");

  const settled = await page.request.get(`/api/purchase/orders/${poId}`);
  const settledOrder = ((await settled.json()) as {
    order: { amount: number; lines: Array<{ unitPrice: number }> };
  }).order;
  expect(settledOrder.lines[0]?.unitPrice).toBe(50_000);
  expect(settledOrder.amount).toBe(10_800_000);

  await page.locator(".drawer-header__close").click();

  await page.getByTestId("purchase-tab-silk").click();
  await expect(page.getByTestId("silk-purchase-table")).toBeVisible();
  await page.screenshot({ path: path.join(test.info().outputDir, "purchase_app_silk_tab_1920.png"), fullPage: true });

  const silkLineRow = page.locator(`tr[data-testid^="silk-line-row-"]`).first();
  await expect(silkLineRow).toBeVisible();
  await silkLineRow.locator('input[type="checkbox"]').check();

  const silkCreateBtn = page.getByTestId("silk-create-job-btn");
  await expect(silkCreateBtn).toBeEnabled();
  await silkCreateBtn.click();

  await expect(page.locator(".drawer-panel")).toBeVisible();
  await expect(page.getByTestId("silk-dispatch-submit-btn")).toBeVisible();
  await page.screenshot({ path: path.join(test.info().outputDir, "purchase_drawer_silk_dispatch_1920.png"), fullPage: true, animations: "disabled" });
  await page.getByTestId("silk-dispatch-submit-btn").click();

  await expect(page.getByTestId("silk-purchase-table")).toBeVisible();
  const silkJobRow = page.locator(`tr[data-testid^="silk-job-row-"]`).first();
  await expect(silkJobRow).toBeVisible();

  await silkJobRow.click();
  await expect(page.locator(".drawer-panel")).toBeVisible();
  await expect(page.getByTestId("silk-job-view-status")).toBeVisible();
  await page.screenshot({ path: path.join(test.info().outputDir, "purchase_drawer_silk_view_1920.png"), fullPage: true, animations: "disabled" });
  await page.locator(".drawer-header__close").click();

  await page.getByTestId("purchase-tab-stock").click();
  await expect(page.getByTestId("stock-purchase-table")).toBeVisible();
  await page.screenshot({ path: path.join(test.info().outputDir, "purchase_app_stock_tab_1920.png"), fullPage: true });

  await page.getByTestId("filter-unit-van-phat").click();
  await page.getByTestId("filter-unit-may-thoi").click();
  await page.getByTestId("filter-unit-all").click();

  await page.getByTestId("stock-create-po-btn").click();
  await expect(page.locator(".drawer-panel")).toBeVisible();
  await expect(page.getByTestId("po-create-submit-btn")).toBeVisible();
  await page.getByTestId("po-supplier-select").selectOption(supplier.id);
  await page.getByTestId("po-create-submit-btn").click();

  await expect(page.getByTestId("stock-purchase-table")).toBeVisible();
  const stockRow = page.locator(`tr[data-testid^="stock-order-row-"]`).first();
  await expect(stockRow).toBeVisible();

  await page.screenshot({ path: path.join(test.info().outputDir, "purchase_toolbar_single_row.png"), fullPage: true });

  await establishSession(page, ACCOUNTANT);
  await page.goto("/purchase");
  await expect(page).toHaveURL("/purchase");
  await expect(page.getByTestId("purchase-tab-order")).toBeVisible();
});

test("a stock purchase derives its unit from the lines and carries the fixed 8% VAT", { tag: ["@P2"] }, async ({
  page,
  request,
}) => {
  await resetFixture(request);
  const stamp = Date.now();

  await establishSession(page, DIRECTOR);
  const supplierResponse = await page.request.post("/api/catalog/partners", {
    data: {
      name: `NCC kho ${stamp}`,
      roles: ["supplier"],
      supplierKind: "material",
      supplierPaymentMode: "credit",
    },
  });
  expect(supplierResponse.status()).toBe(201);
  const supplierId = ((await supplierResponse.json()) as { partner: { id: string } }).partner.id;

  const filmResponse = await page.request.post("/api/catalog/materials", {
    data: { name: `Mang PET ${stamp}`, group: "film", unit: "meter" },
  });
  expect(filmResponse.status()).toBe(201);
  const filmId = ((await filmResponse.json()) as { material: { id: string } }).material.id;

  const resinResponse = await page.request.post("/api/catalog/materials", {
    data: { name: `Hat nhua ${stamp}`, group: "chemical", kind: "resin", unit: "kg" },
  });
  expect(resinResponse.status()).toBe(201);
  const resinId = ((await resinResponse.json()) as { material: { id: string } }).material.id;

  const filmLine = { kind: "plain_film", materialId: filmId, quantity: 1000, unitPrice: 50_000 };
  const resinLine = { kind: "accessory", materialId: resinId, quantity: 100, unitPrice: 30_000 };

  const filmPurchase = await page.request.post("/api/purchase/orders", {
    data: { origin: "stock", supplierId, lines: [filmLine] },
  });
  expect(filmPurchase.status()).toBe(201);
  const filmId2 = ((await filmPurchase.json()) as { order: { id: string } }).order.id;
  const filmView = (await (await page.request.get(`/api/purchase/orders/${filmId2}`)).json()) as {
    order: { unit: string; subtotal: number; vat: number; amount: number };
  };
  expect(filmView.order.unit).toBe("van_phat");
  expect(filmView.order.subtotal).toBe(50_000_000);
  expect(filmView.order.vat).toBe(4_000_000);
  expect(filmView.order.amount).toBe(54_000_000);

  const resinPurchase = await page.request.post("/api/purchase/orders", {
    data: { origin: "stock", supplierId, lines: [resinLine] },
  });
  expect(resinPurchase.status()).toBe(201);
  const resinId2 = ((await resinPurchase.json()) as { order: { id: string } }).order.id;
  const resinView = (await (await page.request.get(`/api/purchase/orders/${resinId2}`)).json()) as {
    order: { unit: string };
  };
  expect(resinView.order.unit).toBe("blowing_machine");

  const mixed = await page.request.post("/api/purchase/orders", {
    data: { origin: "stock", supplierId, lines: [filmLine, resinLine] },
  });
  expect(mixed.status()).toBe(400);
  expect(((await mixed.json()) as { error?: string }).error).toBe("invalid_unit");

  const withOrder = await page.request.post("/api/purchase/orders", {
    data: { origin: "stock", salesOrderId: "not-a-sale", supplierId, lines: [filmLine] },
  });
  expect(withOrder.status()).toBe(400);
  expect(((await withOrder.json()) as { error?: string }).error).toBe("invalid_origin");
});
