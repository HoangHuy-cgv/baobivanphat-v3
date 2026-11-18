import { establishSession, expect, expectViewportFit, resetFixture, test } from "./fixture.ts";

const WAREHOUSE = "0901000001";
const ACCOUNTANT = "0901000002";
const DIRECTOR = "0901000003";
const SALES = "0901000004";

const RECEIVE_COLUMNS = ["Ngày", "Đối tác", "Phân loại", "Số tiền", "Tài khoản", "Trạng thái"];
const PAY_COLUMNS = ["Ngày", "Đối tượng / Nội dung", "Phân loại", "Số tiền", "Tài khoản", "Trạng thái"];
const BLOWING_COLUMNS = ["Ngày", "Loại", "Phân loại", "Số tiền", "Tài khoản", "Nội dung"];

test("director opens Tài chính on Phải thu and can read every tab", async ({ page, request }) => {
  await resetFixture(request);
  await establishSession(page, DIRECTOR);
  await page.goto("/money");

  await expect(page.getByRole("tab", { name: "Phải thu" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByTestId("money-total-receivable")).toHaveAttribute("aria-label", /Tổng phải thu/);
  await expect(page.getByRole("group", { name: "Khoảng thời gian" }).getByRole("button", { name: "Tất cả" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("money-tab-receive")).toBeVisible();
  await expect(page.getByTestId("money-tab-pay")).toBeVisible();
  await expect(page.getByTestId("money-tab-blowing")).toBeVisible();
  await expectViewportFit(page);
  await page.screenshot({ path: ".audit/evidence/money-receivable.png", fullPage: true });

  await page.getByTestId("money-tab-receive").click();
  for (const name of RECEIVE_COLUMNS) {
    await expect(page.getByRole("columnheader", { name, exact: true })).toBeVisible();
  }

  await page.getByTestId("money-tab-pay").click();
  for (const name of PAY_COLUMNS) {
    await expect(page.getByRole("columnheader", { name, exact: true })).toBeVisible();
  }

  await page.getByTestId("money-tab-blowing").click();
  for (const name of BLOWING_COLUMNS) {
    await expect(page.getByRole("columnheader", { name, exact: true })).toBeVisible();
  }
  await expect(page.getByText("Doanh thu", { exact: false })).toBeVisible();
  await expect(page.getByText("Chi phí", { exact: false })).toBeVisible();
  await expect(page.getByText("Kết quả tháng", { exact: false })).toBeVisible();
  await expect(page.getByText("Quỹ Máy thổi", { exact: false })).toBeVisible();
  await page.screenshot({ path: ".audit/evidence/money-blowing.png", fullPage: true });
});

test("a draft link opens Phiếu thu and the create drawer opens", async ({ page, request }) => {
  await resetFixture(request);
  await establishSession(page, DIRECTOR);

  const stamp = Date.now();
  const customerName = `KH An Nhiên ${stamp}`;
  const supplierName = `NCC Minh Phát ${stamp}`;
  const customerReply = await page.request.post("/api/catalog/partners", {
    data: { name: customerName, roles: ["customer"], customerPaymentMode: "prepaid" },
  });
  expect(customerReply.status()).toBe(201);
  const { partner: customer } = (await customerReply.json()) as { partner: { id: string } };
  const supplierReply = await page.request.post("/api/catalog/partners", {
    data: {
      name: supplierName,
      roles: ["supplier"],
      supplierKind: "material",
      supplierPaymentMode: "prepaid",
    },
  });
  expect(supplierReply.status()).toBe(201);
  const { partner: supplier } = (await supplierReply.json()) as { partner: { id: string } };

  await page.goto("/money?status=draft");

  await expect(page.getByTestId("money-tab-receive")).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("button", { name: "Nháp", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Chờ duyệt", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Chờ duyệt", exact: true }).click();
  await expect(page.getByRole("button", { name: "Chờ duyệt", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByTestId("money-ledger-table")).toContainText("Không có dữ liệu phù hợp");
  await page.getByRole("button", { name: "Nháp", exact: true }).click();

  await page.getByRole("button", { name: "Lập phiếu thu", exact: true }).click();
  const drawer = page.getByRole("dialog");
  const categories = drawer.getByTestId("money-receive-category");
  const customerChip = categories.getByRole("button", { name: /Thu khách/ });
  const supplierRefundChip = categories.getByRole("button", { name: /NCC hoàn tiền/ });
  const partnerPicker = drawer.getByTestId("money-receive-partner");

  await expect(drawer.getByText("Thu khách", { exact: true })).toBeVisible();
  await expect(customerChip).toHaveAttribute("aria-pressed", "true");
  await expect(supplierRefundChip).toBeVisible();
  await expect(partnerPicker.locator(`option[value="${customer.id}"]`)).toHaveText(customerName);
  await expect(partnerPicker.locator(`option[value="${supplier.id}"]`)).toHaveCount(0);
  await page.screenshot({ path: ".audit/evidence/money-receive-draft.png", fullPage: true });

  await supplierRefundChip.click();
  await expect(supplierRefundChip).toHaveAttribute("aria-pressed", "true");
  await expect(customerChip).toHaveAttribute("aria-pressed", "false");
  await expect(partnerPicker).toBeVisible();
  await expect(partnerPicker.locator(`option[value="${supplier.id}"]`)).toHaveText(supplierName);
  await expect(partnerPicker.locator(`option[value="${customer.id}"]`)).toHaveCount(0);
  await partnerPicker.selectOption(supplier.id);
  await expect(partnerPicker).toHaveValue(supplier.id);
  await expect(drawer.locator(".money-alloc-row")).toHaveCount(0);
  await page.screenshot({ path: ".audit/evidence/money-receive-supplier-refund.png", fullPage: true });

  await customerChip.click();
  await expect(customerChip).toHaveAttribute("aria-pressed", "true");
  await expect(supplierRefundChip).toHaveAttribute("aria-pressed", "false");
  await expect(partnerPicker.locator(`option[value="${customer.id}"]`)).toHaveText(customerName);
  await expect(partnerPicker.locator(`option[value="${supplier.id}"]`)).toHaveCount(0);
  await partnerPicker.selectOption(customer.id);
  await expect(partnerPicker).toHaveValue(customer.id);

  await supplierRefundChip.click();
  await partnerPicker.selectOption(supplier.id);
  await expect(partnerPicker).toHaveValue(supplier.id);
  await drawer.getByTestId("money-receive-amount").fill("500000");
  await drawer.getByRole("button", { name: "Lập phiếu thu", exact: true }).click();

  await expect(page.getByRole("dialog")).toContainText(supplierName);
  await expect(page.getByRole("dialog")).toContainText("331 · NCC hoàn tiền");
  await expect(page.getByRole("dialog")).toContainText("+500.000 đ");
  await expect(page.getByRole("dialog")).not.toContainText("Còn chưa phân bổ");
  await expect(page.getByRole("dialog").getByTestId("money-allocate-order")).toHaveCount(0);
  await expect(page.getByTestId("money-ledger-table")).toContainText(supplierName);
  await expect(page.getByTestId("money-ledger-table")).toContainText("NCC hoàn tiền");
  await expect(page.getByTestId("money-ledger-table")).toContainText("500.000 đ");

  await page.getByRole("dialog").getByRole("button", { name: "Đóng" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByTestId("money-ledger-table").getByRole("row").filter({ hasText: supplierName }).click();
  await expect(page.getByRole("dialog")).toContainText(supplierName);
  await expect(page.getByRole("dialog")).toContainText("331 · NCC hoàn tiền");
  await expect(page.getByRole("dialog")).toContainText("+500.000 đ");
  await expect(page.getByRole("dialog")).not.toContainText("Còn chưa phân bổ");
  await expect(page.getByRole("dialog").getByTestId("money-allocate-order")).toHaveCount(0);
});

test("sales and warehouse are refused, and the accountant sees the four tabs", async ({ browser, request }) => {
  await resetFixture(request);

  for (const phone of [SALES, WAREHOUSE]) {
    const context = await browser.newContext();
    const page = await context.newPage();
    await establishSession(page, phone);
    await page.goto("/money");
    await expect(page.getByTestId("screen-refusal")).toBeVisible();
    await expect(page.getByTestId("money-tab-receivable")).toHaveCount(0);
    await expect(page.getByTestId("money-tab-receive")).toHaveCount(0);
    await expect(page.getByTestId("money-tab-pay")).toHaveCount(0);
    await expect(page.getByTestId("money-tab-blowing")).toHaveCount(0);
    await context.close();
  }

  const context = await browser.newContext();
  const page = await context.newPage();
  await establishSession(page, ACCOUNTANT);
  await page.goto("/money");
  await expect(page.getByTestId("money-tab-receivable")).toBeVisible();
  await expect(page.getByTestId("money-tab-receive")).toBeVisible();
  await expect(page.getByTestId("money-tab-pay")).toBeVisible();
  await expect(page.getByTestId("money-tab-blowing")).toBeVisible();
  await page.screenshot({ path: ".audit/evidence/money-accountant.png", fullPage: true });
  await context.close();
});

test("dual-role partner supplier_refund hides unallocated amount and allocation controls and is excluded from Hoàn khách", async ({
  page,
  request,
}) => {
  await resetFixture(request);
  await establishSession(page, DIRECTOR);

  const stamp = Date.now();
  const dualName = `DT Hai Vai ${stamp}`;
  const partnerReply = await page.request.post("/api/catalog/partners", {
    data: {
      name: dualName,
      brands: ["Hai Vai"],
      roles: ["customer", "supplier"],
      customerPaymentMode: "postpaid",
      supplierKind: "material",
      supplierPaymentMode: "postpaid",
    },
  });
  expect(partnerReply.status()).toBe(201);
  const { partner: dual } = (await partnerReply.json()) as { partner: { id: string } };

  const matReply = await page.request.post("/api/catalog/materials", {
    data: { name: `Màng gốc ${stamp}` },
  });
  expect(matReply.status()).toBe(201);
  const { material } = (await matReply.json()) as { material: { id: string } };

  const productReply = await page.request.post("/api/catalog/products", {
    data: {
      name: `Túi NGCS ${stamp}`,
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
      sellingPrice: "9400",
    },
  });
  expect(productReply.status()).toBe(201);
  const { product } = (await productReply.json()) as { product: { id: string } };

  const bomReply = await page.request.post(`/api/catalog/products/${product.id}/bom`, {
    data: { lines: [{ materialId: material.id, quantity: "1" }] },
  });
  expect(bomReply.status()).toBe(200);

  const orderReply = await page.request.post("/api/sales/orders", {
    data: {
      customerId: dual.id,
      brand: "Hai Vai",
      orderType: "new_print",
      designFileKey: "design/dual.png",
      lines: [{ productId: product.id, quantity: 1000 }],
    },
  });
  expect(orderReply.status()).toBe(201);
  const { order } = (await orderReply.json()) as { order: { id: string } };

  const confirmReply = await page.request.post(`/api/sales/orders/${order.id}/confirm`);
  expect(confirmReply.status()).toBe(200);

  await page.goto("/money?tab=receive");
  await page.getByTestId("money-open-receive").click();
  const drawer = page.getByRole("dialog");
  await drawer.getByTestId("money-receive-category").getByRole("button", { name: /NCC hoàn tiền/ }).click();
  await drawer.getByTestId("money-receive-partner").selectOption(dual.id);
  await drawer.getByTestId("money-receive-amount").fill("500000");
  await drawer.getByRole("button", { name: "Lập phiếu thu", exact: true }).click();

  await expect(page.getByRole("dialog")).toContainText(dualName);
  await expect(page.getByRole("dialog")).toContainText("331 · NCC hoàn tiền");
  await expect(page.getByRole("dialog")).toContainText("+500.000 đ");
  await expect(page.getByRole("dialog")).not.toContainText("Còn chưa phân bổ");
  await expect(page.getByRole("dialog").getByTestId("money-allocate-order")).toHaveCount(0);

  await page.getByRole("dialog").getByRole("button", { name: "Đóng" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByTestId("money-ledger-table").getByRole("row").filter({ hasText: dualName }).click();
  await expect(page.getByRole("dialog")).toContainText(dualName);
  await expect(page.getByRole("dialog")).toContainText("331 · NCC hoàn tiền");
  await expect(page.getByRole("dialog")).toContainText("+500.000 đ");
  await expect(page.getByRole("dialog")).not.toContainText("Còn chưa phân bổ");
  await expect(page.getByRole("dialog").getByTestId("money-allocate-order")).toHaveCount(0);
  await page.getByRole("dialog").getByRole("button", { name: "Đóng" }).click();

  await page.getByTestId("money-tab-pay").click();
  await page.getByTestId("money-open-pay").click();
  const payDrawer = page.getByRole("dialog");
  await payDrawer.getByTestId("money-pay-category").getByRole("button", { name: /Hoàn khách/ }).click();
  await payDrawer.getByTestId("money-refund-partner").selectOption(dual.id);
  await expect(payDrawer.getByTestId("money-refund-receipt")).toHaveValue("");
  await expect(
    payDrawer.getByTestId("money-refund-receipt").locator('option:not([value=""])'),
  ).toHaveCount(0);
});
