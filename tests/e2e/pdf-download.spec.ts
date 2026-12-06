import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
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
  const context = await browser.newContext({ acceptDownloads: true });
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

function artifactDir(): string {
  const dir =
    process.env.ARTIFACT_DIR ?? path.join(process.cwd(), ".audit", "pdf-download");
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  return dir;
}

async function downloadPdf(
  page: Page,
  dir: string,
  expectedName: RegExp,
): Promise<{ file: string; bytes: number }> {
  const [download] = await Promise.all([
    page.waitForEvent("download", { timeout: 60_000 }),
    page.getByTestId("drawer-pdf-download").click(),
  ]);
  const suggested = download.suggestedFilename();
  expect(suggested).toMatch(expectedName);
  const file = path.join(dir, suggested);
  await download.saveAs(file);
  const raw = readFileSync(file);
  expect(raw.subarray(0, 5).toString("latin1")).toBe("%PDF-");
  expect(raw.length).toBeGreaterThan(2048);
  return { file, bytes: raw.length };
}

test("P1 pdf download: one-click vector PDF for all eight sheets", { tag: ["@P1"] }, async ({
  browser,
  request,
}) => {
  test.setTimeout(300_000);
  await resetFixture(request);
  await assertNonEmptyState(request, DIRECTOR_PHONE);
  const stamp = Date.now();
  const dir = artifactDir();
  const manifest: string[] = [];

  const director = await newPage(browser, DIRECTOR_PHONE);
  const failures: string[] = [];
  director.on("pageerror", (error) => failures.push(`pageerror: ${String(error)}`));
  director.on("console", (message) => {
    if (message.type() === "error") failures.push(`console: ${message.text()}`);
  });

  const sellerId = await api(director, "GET", "/api/access/employees").then((answer) => {
    expect(answer.status).toBe(200);
    const row = (answer.employees as { id: string; phone: string }[]).find(
      (entry) => entry.phone === SALES_PHONE,
    );
    expect(row).toBeTruthy();
    return row!.id;
  });

  const customer = await api(director, "POST", "/api/catalog/partners", {
    name: `In Pdf ${stamp}`,
    brands: [`In Pdf ${stamp}`],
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
    name: `Mang ghep pdf ${stamp}`,
    group: "film",
    unit: "kg",
  });
  expect(mat.status).toBe(201);
  const product = await api(director, "POST", "/api/catalog/products", {
    name: `Tui Mang Ghep Pdf ${stamp}`,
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
    designFileKey: "design/mau.png",
    cylinderQuantity: 2,
    cylinderUnitPrice: 2_000_000,
    lines: [{ productId: prodId, quantity: 1000, unitPrice: 5000 }],
  });
  expect(created.status).toBe(201);
  const orderId = must(created.order, "order").id;
  const orderCode = must(created.order, "order").code;
  expect(await api(director, "POST", `/api/sales/orders/${orderId}/confirm`)).toMatchObject({
    status: 200,
  });
  expect(
    await api(director, "POST", `/api/sales/orders/${orderId}/route`, { route: "in_house" }),
  ).toMatchObject({ status: 200 });

  await test.step("six sales sheets download as real PDFs", async () => {
    await director.goto(`/sales?open=${orderId}`);
    await expect(director.getByTestId("sales-print-target")).toBeVisible();
    await expect(director.getByTestId("drawer-pdf-download")).toBeVisible();
    await director
      .locator(".drawer-panel")
      .screenshot({ path: path.join(dir, "pdf-drawer-tai-pdf.png") });
    const pickerCases = [
      { doc: "order", pattern: /-don-dat-hang\.pdf$/ },
      { doc: "contract", pattern: /-hop-dong-mua-ban\.pdf$/ },
      { doc: "production", pattern: /-lenh-san-xuat\.pdf$/ },
      { doc: "payment_request", pattern: /-thong-bao-thanh-toan\.pdf$/ },
      { doc: "delivery", pattern: /-phieu-xuat-kho\.pdf$/ },
      { doc: "settlement", pattern: /-bien-ban-doi-soat-cong-no\.pdf$/ },
    ] as const;
    for (const { doc, pattern } of pickerCases) {
      await director.getByTestId("sales-print-target").selectOption(doc);
      const full = new RegExp(`^${orderCode}${pattern.source}`);
      const saved = await downloadPdf(director, dir, full);
      manifest.push(`${doc}: ${path.basename(saved.file)} (${saved.bytes} bytes)`);
    }
  });

  await test.step("priced quotation downloads the Bao gia PDF", async () => {
    const sales = await newPage(browser, SALES_PHONE);
    const quote = await api(sales, "POST", "/api/sales/quotations", {
      customerId,
      brand: `In Pdf ${stamp}`,
      productGroup: "laminated_pouch",
      printType: "rotogravure",
      hasCylinder: false,
      colorCount: 3,
      lines: [
        {
          productName: `Tui In Pdf ${stamp} - In Pdf ${stamp}`,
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
    const quoteCode = must(quote.quotation, "quotation").code;
    const lineId = must(must(quote.quotation, "quotation").lines[0], "line").id;

    const workshop = await newPage(browser, WORKSHOP_PHONE);
    const priced = await api(workshop, "POST", `/api/sales/quotations/${quoteId}/price`, {
      lines: [{ lineId, unitPrice: 13500, moq: 2000 }],
      cylinderQuantity: 3,
      cylinderUnitPrice: 2_000_000,
    });
    expect(priced.status).toBe(200);

    await sales.goto("/quotations?tab=priced");
    await sales.getByTestId(`quote-row-${quoteCode}`).click();
    await expect(sales.locator("#v3-print-sheet-quotation")).toContainText("BẢNG BÁO GIÁ");
    const saved = await downloadPdf(
      sales,
      dir,
      new RegExp(`^${quoteCode}-bao-gia\\.pdf$`),
    );
    manifest.push(`quotation: ${path.basename(saved.file)} (${saved.bytes} bytes)`);
    await sales.context().close();
    await workshop.context().close();
  });

  await test.step("purchase order downloads the Don mua hang PDF", async () => {
    await director.goto("/purchase");
    await expect(director.getByTestId("order-purchase-table")).toBeVisible();
    await expect(director.getByTestId(`need-row-${orderId}`)).toBeVisible();
    await director.getByTestId(`need-row-${orderId}`).getByTestId("need-create-po-btn").click();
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
    const saved = await downloadPdf(director, dir, /^PO-.+-don-mua-hang\.pdf$/);
    manifest.push(`purchase: ${path.basename(saved.file)} (${saved.bytes} bytes)`);
  });

  await test.step("no page or console errors during any download", async () => {
    expect(failures).toEqual([]);
  });

  const summary = manifest
    .map((line) => {
      const hash = createHash("sha256").update(line).digest("hex").slice(0, 8);
      return `${line} [${hash}]`;
    })
    .join("\n");
  writeFileSync(path.join(dir, "pdf-download-manifest.txt"), `${summary}\n`);
  await director.context().close();
});
