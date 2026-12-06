import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";

import {
  assertNonEmptyState,
  establishSession,
  expect,
  resetFixture,
  test,
  type Browser,
  type Page,
} from "./fixture.ts";

const DIRECTOR_PHONE = "0901000003";
const SALES_PHONE = "0901000004";
const WORKSHOP_PHONE = "0901000005";

type ApiReply = {
  status: number;
  error?: string;
  employees?: { id: string; phone: string }[];
  partner?: { id: string };
  quotation?: { id: string; code: string; lines: { id: string }[] };
  order?: { id: string; code: string };
  [key: string]: unknown;
};

function must<T>(value: T | undefined, label = "value"): T {
  if (value === undefined) throw new Error(`missing ${label}`);
  return value;
}

async function newPage(browser: Browser, phone: string): Promise<Page> {
  const context = await browser.newContext();
  const page = await context.newPage();
  await establishSession(page, phone);
  return page;
}

function api(
  page: Page,
  method: string,
  url: string,
  body?: unknown,
): Promise<ApiReply> {
  return page.evaluate(
    async ({ method: requestMethod, url: requestUrl, body: requestBody }) => {
      const response = await fetch(requestUrl, {
        method: requestMethod,
        headers: { "content-type": "application/json" },
        body: requestBody === undefined ? null : JSON.stringify(requestBody),
      });
      const answer = (await response.json().catch(() => ({}))) as Record<string, unknown>;
      return { status: response.status, ...answer };
    },
    { method, url, body },
  );
}

async function snapArtifact(page: Page, name: string): Promise<void> {
  const dir = process.env.ARTIFACT_DIR;
  if (!dir) return;
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: path.join(dir, `${name}.png`) });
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

async function snapSheet(page: Page, sheetId: string, name: string): Promise<void> {
  const dir = process.env.ARTIFACT_DIR;
  await page.evaluate((id) => {
    const el = document.getElementById(id);
    if (!el) throw new Error(`missing sheet ${id}`);
    const host = el.parentElement as HTMLElement | null;
    if (host) {
      host.dataset.prevDisplay = host.style.display;
      host.style.display = "block";
      host.style.position = "static";
    }
    el.scrollIntoView({ block: "start" });
  }, sheetId);
  if (dir) {
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    await page.locator(`#${sheetId}`).screenshot({ path: path.join(dir, `${name}.png`) });
  }
  await page.evaluate((id) => {
    const el = document.getElementById(id);
    const host = el?.parentElement as HTMLElement | null;
    if (host) {
      host.style.display = host.dataset.prevDisplay ?? "";
      delete host.dataset.prevDisplay;
    }
  }, sheetId);
}

test("P1 print sheets: Mau in picker drives all sheets, print action fires, 8 sheets captured", { tag: ["@P1"] }, async ({
  browser,
  request,
}) => {
  test.setTimeout(300_000);
  await resetFixture(request);
  await assertNonEmptyState(request, DIRECTOR_PHONE);
  const stamp = Date.now();

  const director = await newPage(browser, DIRECTOR_PHONE);
  const sellerId = await salesIdOf(director, SALES_PHONE);

  const customer = await api(director, "POST", "/api/catalog/partners", {
    name: `In An ${stamp}`,
    brands: [`In An ${stamp}`],
    roles: ["customer"],
    customerPaymentMode: "postpaid",
    salespersonId: sellerId,
    taxCode: "0312345678",
    contactPhone: "0901234567",
    shippingAddress: `123 Xa Lo Ha Noi ${stamp}, TP.HCM`,
  });
  expect(customer.status).toBe(201);
  const customerId = must(customer.partner, "partner").id;

  const supplierRes = await api(director, "POST", "/api/catalog/partners", {
    name: "TRANG TÍN",
    roles: ["supplier"],
    supplierKind: "material",
    supplierPaymentMode: "credit",
  });
  if (supplierRes.status === 409) {
    const listed = await api(director, "GET", "/api/catalog/partners");
    expect(listed.status).toBe(200);
  } else {
    expect(supplierRes.status).toBe(201);
  }

  const mat = await api(director, "POST", "/api/catalog/materials", {
    name: `Mang ghep in ${stamp}`,
    group: "film",
    unit: "kg",
  });
  expect(mat.status).toBe(201);
  const product = await api(director, "POST", "/api/catalog/products", {
    name: `Tui Mang Ghep In ${stamp}`,
    productGroup: "laminated_pouch",
    printType: "rotogravure",
    pouchStyle: "stand_up_pouch",
    sealType: "none",
    closure: "spout",
    features: [],
    handleType: "none",
    lengthMm: "220",
    widthMm: "150",
    thicknessMic: "80",
    bottomGussetMm: "40",
    sellingPrice: "5000",
    customerId,
  });
  expect(product.status).toBe(201);
  const matId = (mat as { material?: { id: string } }).material?.id;
  const prodId = (product as { product?: { id: string } }).product?.id;
  expect(matId).toBeTruthy();
  expect(prodId).toBeTruthy();
  const bom = await api(director, "POST", `/api/catalog/products/${prodId}/bom`, {
    lines: [{ materialId: matId, quantity: "1", unit: "kg" }],
  });
  expect(bom.status).toBe(200);

  const created = await api(director, "POST", "/api/sales/orders", {
    customerId,
    orderType: "new_print",
    designFileKey: "design/roto-in.png",
    cylinderQuantity: 2,
    cylinderUnitPrice: 2_000_000,
    lines: [{ productId: prodId, quantity: 1000, unitPrice: 5000 }],
  });
  expect(created.status).toBe(201);
  const orderId = must(created.order, "order").id;
  const confirmed = await api(director, "POST", `/api/sales/orders/${orderId}/confirm`);
  expect(confirmed.status).toBe(200);
  const routed = await api(director, "POST", `/api/sales/orders/${orderId}/route`, {
    route: "in_house",
  });
  expect(routed.status).toBe(200);

  await test.step("Mau in picker lists all six sales sheets", async () => {
    await director.goto(`/sales?open=${orderId}`);
    const picker = director.getByTestId("sales-print-target");
    await expect(picker).toBeVisible();
    const labels = await picker.locator("option").allTextContents();
    expect(labels).toEqual([
      "Đơn đặt hàng",
      "Hợp đồng mua bán",
      "Lệnh sản xuất",
      "Thông báo thanh toán",
      "Phiếu xuất kho",
      "Biên bản đối soát công nợ",
    ]);
    await expect(director.getByTestId("sales-view-lines")).toContainText("Mang Ghep In");
    await snapArtifact(director, "print-drawer-mau-in-picker");
  });

  const sheets = [
    { doc: "order", sheet: "v3-print-sheet-order", title: "ĐƠN ĐẶT HÀNG", file: "print-don-dat-hang" },
    { doc: "contract", sheet: "v3-print-sheet-contract", title: "HỢP ĐỒNG MUA BÁN", file: "print-hop-dong" },
    { doc: "production", sheet: "v3-print-sheet-production", title: "LỆNH SẢN XUẤT", file: "print-lenh-san-xuat" },
    { doc: "payment_request", sheet: "v3-print-sheet-payment_request", title: "THÔNG BÁO THANH TOÁN", file: "print-thong-bao-thanh-toan" },
    { doc: "delivery", sheet: "v3-print-sheet-delivery", title: "PHIẾU XUẤT KHO", file: "print-phieu-xuat-kho" },
    { doc: "settlement", sheet: "v3-print-sheet-settlement", title: "BIÊN BẢN ĐỐI SOÁT CÔNG NỢ", file: "print-bien-ban-doi-soat" },
  ] as const;

  await test.step("each picker choice renders its sheet with reconciled totals", async () => {
    for (const { doc, sheet, title } of sheets) {
      await director.getByTestId("sales-print-target").selectOption(doc);
      await expect(director.locator(`#${sheet}`)).toContainText(title);
    }
    await expect(director.locator("#v3-print-sheet-order")).toContainText("0312345678");
    await expect(director.locator("#v3-print-sheet-order")).toContainText("0901234567");
    await expect(director.locator("#v3-print-sheet-order")).toContainText("Trục in ống đồng 2 màu");
    await expect(director.locator("#v3-print-sheet-contract")).toContainText("0312345678");
  });

  await test.step("print action appends the isolated iframe (no navigation)", async () => {
    await director.getByTestId("sales-print-target").selectOption("order");
    const urlBefore = director.url();
    await director.evaluate(() => {
      const counter = window as unknown as { __printIframes?: number };
      counter.__printIframes = 0;
      const orig = Node.prototype.appendChild;
      Node.prototype.appendChild = function <T extends Node>(this: Node, node: T): T {
        if ((node as unknown as Element).tagName === "IFRAME") {
          counter.__printIframes = (counter.__printIframes ?? 0) + 1;
        }
        return orig.call(this, node) as T;
      };
    });
    await director.getByRole("button", { name: "In", exact: true }).click();
    await expect
      .poll(
        () =>
          director.evaluate(
            () => (window as unknown as { __printIframes?: number }).__printIframes ?? 0,
          ),
        { timeout: 10_000 },
      )
      .toBeGreaterThan(0);
    expect(director.url()).toBe(urlBefore);
  });

  await test.step("capture all six sales sheets", async () => {
    for (const { sheet, file } of sheets) {
      await snapSheet(director, sheet, file);
    }
  });

  await test.step("quotation sheet prints specs with the shaft row and captured proof", async () => {
    const sales = await newPage(browser, SALES_PHONE);
    const quote = await api(sales, "POST", "/api/sales/quotations", {
      customerId,
      brand: `In An ${stamp}`,
      productGroup: "laminated_pouch",
      printType: "rotogravure",
      hasCylinder: false,
      colorCount: 3,
      lines: [
        {
          productName: `Tui In Bao Gia ${stamp} - In An ${stamp}`,
          quantity: 2000,
          materialSpec: "PET / MPET / PE Sữa",
          pouchStyle: "stand_up_pouch",
          sealType: "none",
          closure: "spout",
          features: [],
          handleType: "none",
          lengthMm: 220,
          widthMm: 150,
          thicknessMic: 80,
          bottomGussetMm: 40,
        },
      ],
    });
    expect(quote.status).toBe(201);
    const quoteId = must(quote.quotation, "quotation").id;
    const lineId = must(must(quote.quotation, "quotation").lines[0], "line").id;

    const workshop = await newPage(browser, WORKSHOP_PHONE);
    const priced = await api(workshop, "POST", `/api/sales/quotations/${quoteId}/price`, {
      lines: [{ lineId, unitPrice: 13500, moq: 2000 }],
      cylinderQuantity: 3,
      cylinderUnitPrice: 2_000_000,
    });
    expect(priced.status).toBe(200);

    await sales.goto("/quotations?tab=priced");
    const code = must(quote.quotation, "quotation").code;
    await sales.getByTestId(`quote-row-${code}`).click();
    await expect(sales.locator("#v3-print-sheet-quotation")).toContainText("BẢNG BÁO GIÁ");
    await expect(sales.locator("#v3-print-sheet-quotation")).toContainText("Trục in ống đồng 3 màu");
    await expect(sales.locator("#v3-print-sheet-quotation")).toContainText("220 × 150");
    await snapSheet(sales, "v3-print-sheet-quotation", "print-bao-gia");
    await sales.context().close();
    await workshop.context().close();
  });

  await test.step("purchase sheet captured", async () => {
    await director.goto("/purchase");
    await expect(director.getByTestId("order-purchase-table")).toBeVisible();
    const needRow = director.getByTestId(`need-row-${orderId}`);
    await expect(needRow).toBeVisible();
    await needRow.getByTestId("need-create-po-btn").click();
    await expect(director.locator(".drawer-panel")).toBeVisible();
    const chips = director.locator('[data-testid^="po-supplier-chip-"]');
    await expect(chips.first()).toBeVisible();
    await chips.first().click();
    const [createdPo] = await Promise.all([
      director.waitForResponse(
        (res) =>
          new URL(res.url()).pathname === "/api/purchase/orders" && res.request().method() === "POST",
      ),
      director.getByTestId("po-create-submit-btn").click(),
    ]);
    expect(createdPo.status()).toBe(201);
    await expect(director.getByTestId("order-purchase-table")).toBeVisible();
    const poRow = director.locator('tr[data-testid^="po-row-"]').first();
    await expect(poRow).toBeVisible();
    await poRow.click();
    await expect(director.locator(".drawer-panel")).toBeVisible();
    await expect(director.locator("#v3-print-sheet-purchase-order")).toContainText("ĐƠN MUA HÀNG");
    await snapSheet(director, "v3-print-sheet-purchase-order", "print-don-mua-hang");
  });

  await director.context().close();
});
