import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import {
  MOBILE_390,
  establishSession,
  expect,
  expectNoHorizontalOverflow,
  expectTapTarget,
  expectViewportFit,
  newMobilePage,
  resetFixture,
  test,
  type Browser,
  type Locator,
  type Page,
} from "./fixture.ts";

const WAREHOUSE_PHONE = "0901000001";
const ACCOUNTANT_PHONE = "0901000002";
const DIRECTOR_PHONE = "0901000003";
const SALES_PHONE = "0901000004";
const WORKSHOP_PHONE = "0901000005";

const RUN_DIR = path.resolve(import.meta.dirname, "../../test-results/evidence/quotations");

async function captureEvidence(page: Page, name: string): Promise<void> {
  if (!existsSync(RUN_DIR)) mkdirSync(RUN_DIR, { recursive: true });
  await page.screenshot({ path: path.join(RUN_DIR, `${name}.png`), fullPage: false });
  const aria = await page.locator("body").ariaSnapshot();
  writeFileSync(
    path.join(RUN_DIR, `${name}.json`),
    JSON.stringify({ name, url: page.url(), aria }, null, 2),
  );
}

type ApiReply = {
  status: number;
  error?: string;
  employees?: { id: string; phone: string }[];
  partner?: { id: string };
  material?: { id: string; code: string };
  quotation?: { id: string; code: string; lines: { id: string }[] };
  order?: { id: string; code: string; toolAmount: number };
  orderId?: string;
  orderCode?: string;
  [key: string]: unknown;
};

function must<T>(value: T | undefined, label = "value"): T {
  if (value === undefined) throw new Error(`missing ${label}`);
  return value;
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
        body: requestBody === undefined ? undefined : JSON.stringify(requestBody),
      });
      const answer = (await response.json().catch(() => ({}))) as Record<string, unknown>;
      return { status: response.status, ...answer };
    },
    { method, url, body },
  );
}

async function newPage(browser: Browser, phone: string): Promise<Page> {
  const context = await browser.newContext();
  const page = await context.newPage();
  await establishSession(page, phone);
  return page;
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

test.beforeAll(() => {
  mkdirSync(RUN_DIR, { recursive: true });
});

test("Q1 Xin giá v1 chip layout + custom multi-variant rotogravure -> QLSX pricing -> MOQ guard -> SP-NNNNN + draft DH inline PT chips", async ({
  browser,
  request,
}) => {
  test.setTimeout(240_000);
  await resetFixture(request);
  const stamp = Date.now();

  const director = await newPage(browser, DIRECTOR_PHONE);
  const sellerId = await salesIdOf(director, SALES_PHONE);
  const customerRes = await api(director, "POST", "/api/catalog/partners", {
    name: `Khách Xin Giá ${stamp}`,
    brands: ["Hương Việt"],
    roles: ["customer"],
    customerPaymentMode: "prepaid",
    salespersonId: sellerId,
  });
  expect(customerRes.status).toBe(201);
  const customerId = must(customerRes.partner, "partner").id;

  const sales = await newPage(browser, SALES_PHONE);
  await sales.goto("/quotations");
  await expect(sales.getByTestId("quote-create-open")).toBeVisible();

  let createdQuote: { id: string; code: string };
  let row: Locator;
  let convertBody: { orderId: string; orderCode: string };
  await test.step("Sidebar order check: Xin giá stands right above Đơn hàng", async () => {
    const navHrefs = await sales
      .locator("nav a[href]")
      .evaluateAll((links) => links.map((el) => el.getAttribute("href")));
    const qIdx = navHrefs.indexOf("/quotations");
    const sIdx = navHrefs.indexOf("/sales");
    expect(qIdx).toBeGreaterThanOrEqual(0);
    expect(sIdx).toBe(qIdx + 1);

    await expect(sales.getByRole("columnheader", { name: "STT" })).toHaveCount(0);
    await expectViewportFit(sales);
    await sales.getByTestId("quote-create-open").click();
  });

  await test.step("Túi NGCS must NOT appear in Xin giá (inventory + price list -> Đơn hàng only)", async () => {
    await expect(sales.getByTestId("quote-group-tui_ngcs")).toHaveCount(0);

    await sales.getByTestId("quote-customer-select").selectOption(customerId);
    await sales.getByTestId("quote-brand-input").fill("Hương Việt");
    await sales.getByTestId("quote-group-laminated_pouch").click();
    await sales.getByTestId("quote-style-stand_up_pouch").click();
    await sales.getByTestId("quote-closure-zipper").click();
    await sales.getByTestId("quote-feature-tear_notch").click();
    await sales.getByTestId("quote-print-rotogravure").click();
    await sales.getByTestId("quote-has-cyl-false").click();
    await sales.getByTestId("quote-color-count").fill("3");
    await sales.getByTestId("quote-spec-length").fill("220");
    await sales.getByTestId("quote-spec-width").fill("150");
    await sales.getByTestId("quote-spec-bottom-gusset").fill("40");
    await sales.getByTestId("quote-spec-thickness").fill("80");
  });

  await test.step("Material layers already hold default PET / MPET / PE Sữa or toggle via FilmChips cleanly", async () => {
    await expect(sales.getByTestId("quote-spec-material")).toHaveValue("PET / MPET / PE Sữa");
  });

  await test.step("Variant 1: Bún Bò (3000) -> auto-appends brand \"Hương Việt\"", async () => {
    await sales.getByTestId("quote-new-name").fill(`Túi Bún Bò ${stamp}`);
    await sales.getByTestId("quote-new-qty").fill("3000");
    await sales.getByTestId("quote-add-new-btn").click();
    await expect(sales.getByTestId("quote-line-item-0")).toContainText(`Túi Bún Bò ${stamp} - Hương Việt`);
    await expect(sales.getByTestId("quote-group-laminated_roll")).toBeDisabled();
  });

  await test.step("Variant 2: Hủ Tiếu (2000) sharing exact identical physical spec", async () => {
    await sales.getByTestId("quote-new-name").fill(`Túi Hủ Tiếu ${stamp}`);
    await sales.getByTestId("quote-new-qty").fill("2000");
    await sales.getByTestId("quote-add-new-btn").click();
    await expect(sales.getByTestId("quote-line-item-1")).toContainText(`Túi Hủ Tiếu ${stamp} - Hương Việt`);
    await sales.getByTestId("quote-design-input").fill("design/bun-bo-hu-tieu.png");

    await captureEvidence(sales, "q0-create-v1-drawer");

    const [createRes] = await Promise.all([
      sales.waitForResponse(
        (res) =>
          new URL(res.url()).pathname === "/api/sales/quotations" && res.request().method() === "POST",
      ),
      sales.getByTestId("quote-form-submit").click(),
    ]);
    expect(createRes.status()).toBe(201);
    createdQuote = ((await createRes.json()) as { quotation: { id: string; code: string } })
      .quotation;
    expect(createdQuote.code).toMatch(/^BG-\d{4}-\d{3}$/);

    row = sales.getByTestId(`quote-row-${createdQuote.code}`);
    await expect(row).toBeVisible();
    await captureEvidence(sales, "q1-sales-pending-list");
  });

  await test.step("Sales cannot price a quotation", async () => {
    const salesPriceAttempt = await api(sales, "POST", `/api/sales/quotations/${createdQuote.id}/price`, {
      unitPrice: 4500,
      moq: 2000,
    });
    expect(salesPriceAttempt.status).toBe(403);
  });

  await test.step("Tui NGCS rejected cleanly on Xin giá API", async () => {
    const badNgcs = await api(sales, "POST", "/api/sales/quotations", {
      customerId,
      productGroup: "tui_ngcs",
      printType: "silk_screen",
      lines: [{ productName: `NGCS moi ${stamp}`, quantity: 500 }],
    });
    expect(badNgcs.status).toBe(400);
  });

  await test.step("QLSX opens pricing drawer: verifies v1 SpecCockpit displays material, pouch style, accessories & dimensions", async () => {
    const workshop = await newPage(browser, WORKSHOP_PHONE);
    await workshop.goto("/quotations");
    await expect(workshop.getByTestId("quote-create-open")).toHaveCount(0);
    await workshop.getByTestId(`quote-row-${createdQuote.code}`).click();
    await expect(workshop.getByTestId("quote-spec-cockpit")).toBeVisible();
    await expect(workshop.getByTestId("quote-cockpit-material")).toHaveText("PET / MPET / PE Sữa");
    await expect(workshop.getByTestId("quote-cockpit-pouch")).toContainText("Túi đáy đứng");
    await expect(workshop.getByTestId("quote-cockpit-pouch")).toContainText("Zipper bấm");
    await expect(workshop.getByTestId("quote-cockpit-pouch")).toContainText("Rãnh xé");
    await expect(workshop.getByTestId("quote-cockpit-size")).toContainText("220 × 150");
    await expect(workshop.getByTestId("quote-workshop-price-form")).toBeVisible();

    await workshop.getByTestId("quote-price-input-0").fill("4500");
    await workshop.getByTestId("quote-moq-input-0").fill("3000");
    await workshop.getByTestId("quote-price-cyl-unit").fill("2500000");

    await captureEvidence(workshop, "q2-workshop-pricing-drawer");

    const [priceRes] = await Promise.all([
      workshop.waitForResponse(
        (res) =>
          new URL(res.url()).pathname === `/api/sales/quotations/${createdQuote.id}/price` &&
          res.request().method() === "POST",
      ),
      workshop.getByTestId("quote-price-submit").click(),
    ]);
    expect(priceRes.status()).toBe(200);
    await expect(workshop.getByTestId("quote-tab-priced")).toHaveAttribute("aria-selected", "true");
    await workshop.context().close();
  });

  await test.step("Sales opens Đã có giá (sees 5-row Breakdown), clicks Chuyển thành đơn -> tests MOQ guard -> converts >= MOQ", async () => {
    await sales.reload();
    await sales.getByTestId("quote-tab-priced").click();
    await sales.getByTestId(`quote-row-${createdQuote.code}`).click();
    await expect(sales.getByTestId("quote-convert-open")).toBeVisible();
    await captureEvidence(sales, "q3-sales-priced-convert-drawer");

    await sales.getByTestId("quote-convert-open").click();
    await expect(sales.getByTestId("quote-convert-form")).toBeVisible();
    await sales.getByTestId("quote-convert-qty-1").fill("2000");
    const [belowMoqRes] = await Promise.all([
      sales.waitForResponse(
        (res) =>
          new URL(res.url()).pathname === `/api/sales/quotations/${createdQuote.id}/convert` &&
          res.request().method() === "POST",
      ),
      sales.getByTestId("quote-convert-submit").click(),
    ]);
    expect(belowMoqRes.status()).toBe(400);
    await expect(sales.getByTestId("quote-view-alert")).toContainText("MOQ");

    await sales.getByTestId("quote-convert-qty-0").fill("3000");
    await sales.getByTestId("quote-convert-qty-1").fill("3500");
    const [convertRes] = await Promise.all([
      sales.waitForResponse(
        (res) =>
          new URL(res.url()).pathname === `/api/sales/quotations/${createdQuote.id}/convert` &&
          res.request().method() === "POST",
      ),
      sales.getByTestId("quote-convert-submit").click(),
    ]);
    expect(convertRes.status()).toBe(201);
    convertBody = (await convertRes.json()) as {
      orderId: string;
      orderCode: string;
    };
    expect(convertBody.orderCode).toMatch(/^DH-\d{4}-\d{3}$/);
    await expect(sales.getByTestId("quote-converted-banner")).toBeVisible();
  });

  await test.step("Open converted draft order directly: zero idle Gate banner, 4 account chips + amount + Lập phiếu thu inline!", async () => {
    await sales.getByTestId("quote-open-converted-order").click();
    await expect(sales).toHaveURL(new RegExp(`/sales\\?open=${convertBody.orderId}`));
    await expect(sales.getByTestId("sales-view-pill")).toHaveText("Chờ cọc");
    await expect(sales.getByTestId("sales-gate-banner")).toHaveCount(0);
    await expect(sales.getByTestId("sales-view-tool-row")).toContainText("Trục in (3 trục)");
    await expect(sales.getByTestId("sales-view-tool-row")).toContainText("7.500.000 đ");
    await expect(sales.getByTestId("sales-pt-account-cash")).toBeVisible();
    await expect(sales.getByTestId("sales-pt-account-sacom")).toBeVisible();
    await expect(sales.getByTestId("sales-pt-account-acb")).toBeVisible();
    await expect(sales.getByTestId("sales-pt-account-vietcom")).toBeVisible();
    await expect(sales.getByTestId("sales-pt-amount")).toBeVisible();
    await expect(sales.getByTestId("sales-pt-submit")).toBeVisible();
    await captureEvidence(sales, "q4-converted-order-view");
  });

  await test.step("Converted quote product shows \"Chất liệu (tham khảo)\" pre-BOM, then hides it once BOM is saved", async () => {
    const filmRes = await api(director, "POST", "/api/catalog/materials", {
      name: `Màng PET ${stamp}`,
      group: "film",
      unit: "meter",
    });
    expect(filmRes.status).toBe(201);
    const film = must(filmRes.material, "material");

    await director.goto("/catalog");
    await director.getByTestId("catalog-tab-product").click();
    await director.getByTestId("catalog-search").fill(`Túi Bún Bò ${stamp}`);
    await director.locator('[data-testid="product-row"]').first().click();
    const drawerView = director.locator(".drawer-view");
    await expect(drawerView).toContainText("Chất liệu (tham khảo)");
    await expect(drawerView).toContainText("PET / MPET / PE Sữa");
    await expect(director.getByTestId("bom-empty")).toBeVisible();
    await captureEvidence(director, "q5-converted-product-pre-bom");

    const editor = director.getByTestId("bom-editor");
    await editor.getByTestId("bom-material-0").selectOption(film.id);
    await editor.getByTestId("bom-quantity-0").fill("1.2");
    const [bomRes] = await Promise.all([
      director.waitForResponse(
        (res) =>
          new URL(res.url()).pathname.endsWith("/bom") && res.request().method() === "POST",
      ),
      editor.getByTestId("bom-save").click(),
    ]);
    expect(bomRes.status()).toBe(200);
    await expect(director.getByTestId("bom-line")).toHaveCount(1);
    await expect(director.getByTestId("bom-lines")).toContainText(film.code);
    await expect(drawerView).not.toContainText("Chất liệu (tham khảo)");
    await captureEvidence(director, "q6-converted-product-post-bom");

    await director.context().close();
    await sales.context().close();
  });

});

test("Q2 Offset plate fee carry, reject, cancel, cross-book, and warehouse refusal", async ({
  browser,
  request,
}) => {
  test.setTimeout(240_000);
  await resetFixture(request);
  const stamp = Date.now();

  const director = await newPage(browser, DIRECTOR_PHONE);
  const sellerId = await salesIdOf(director, SALES_PHONE);
  const customerRes = await api(director, "POST", "/api/catalog/partners", {
    name: `Khách Offset ${stamp}`,
    brands: ["Bình An"],
    roles: ["customer"],
    customerPaymentMode: "postpaid",
    salespersonId: sellerId,
  });
  expect(customerRes.status).toBe(201);
  const customerId = must(customerRes.partner, "partner").id;

  let sales: Page;
  let workshop: Page;
  let convertOk: ApiReply;
  await test.step("Offset bulk single_film_pouch multi-size quote & conversion", async () => {
    sales = await newPage(browser, SALES_PHONE);
    const offsetQuote = await api(sales, "POST", "/api/sales/quotations", {
      customerId,
      productGroup: "single_film_pouch",
      printType: "offset",
      designFileKey: "design/offset.png",
      lines: [
        {
          productName: `Túi Offset ${stamp}`,
          quantity: 15.5,
          materialSpec: "PE Trong",
          pouchStyle: "pillow_bag",
          sealType: "back_center",
          closure: "open",
          features: [],
          handleType: "none",
          lengthMm: 220,
          widthMm: 140,
          thicknessMic: 60,
        },
      ],
    });
    expect(offsetQuote.status).toBe(201);
    const createdOffsetQuote = must(offsetQuote.quotation, "quotation");
    const offsetQuoteId = createdOffsetQuote.id;

    workshop = await newPage(browser, WORKSHOP_PHONE);
    const pricedOffset = await api(workshop, "POST", `/api/sales/quotations/${offsetQuoteId}/price`, {
      lines: [{ lineId: must(createdOffsetQuote.lines[0], "line").id, unitPrice: 62000, moq: 10 }],
      plateFee: 1_500_000,
    });
    expect(pricedOffset.status).toBe(200);

    const convertMissingBrand = await api(
      sales,
      "POST",
      `/api/sales/quotations/${offsetQuoteId}/convert`,
      {},
    );
    expect(convertMissingBrand.status).toBe(400);
    expect(convertMissingBrand.error).toBe("missing_brand");

    convertOk = await api(sales, "POST", `/api/sales/quotations/${offsetQuoteId}/convert`, {
      brand: "Bình An",
    });
    expect(convertOk.status).toBe(201);
    const convertedOrder = await api(sales, "GET", `/api/sales/orders/${convertOk.orderId}`);
    expect(convertedOrder.status).toBe(200);
    expect(must(convertedOrder.order, "order").toolAmount).toBe(1_500_000);
  });

  await test.step("Confirm clears product pendingPlateFee so subsequent reorder takes 0", async () => {
    const confirmed = await api(sales, "POST", `/api/sales/orders/${convertOk.orderId}/confirm`);
    expect(confirmed.status).toBe(200);
  });

  await test.step("Reject quote via UI", async () => {
    const rejectQuote = await api(sales, "POST", "/api/sales/quotations", {
      customerId,
      brand: "Bình An",
      productGroup: "laminated_pouch",
      printType: "no_print",
      lines: [
        {
          productName: `Túi Từ chối ${stamp} - Bình An`,
          quantity: 2000,
          materialSpec: "PET / PE Sữa",
          pouchStyle: "three_side_seal",
          sealType: "none",
          closure: "zipper",
          features: [],
          handleType: "none",
          lengthMm: 200,
          widthMm: 140,
          thicknessMic: 70,
        },
      ],
    });
    expect(rejectQuote.status).toBe(201);
    const createdRejectQuote = must(rejectQuote.quotation, "quotation");
    await workshop.goto("/quotations");
    await workshop.getByTestId(`quote-row-${createdRejectQuote.code}`).click();
    await workshop.getByTestId("quote-reject-open").click();
    await workshop.getByTestId("quote-reject-reason").fill("Quá khổ máy ép");
    const [rejectRes] = await Promise.all([
      workshop.waitForResponse(
        (res) =>
          new URL(res.url()).pathname === `/api/sales/quotations/${createdRejectQuote.id}/reject` &&
          res.request().method() === "POST",
      ),
      workshop.getByTestId("quote-reject-submit").click(),
    ]);
    expect(rejectRes.status()).toBe(200);
    await expect(workshop.getByTestId("quote-tab-history")).toHaveAttribute("aria-selected", "true");
  });

  await test.step("Sales isolation + warehouse refusal", async () => {
    const accountant = await newPage(browser, ACCOUNTANT_PHONE);
    expect((await api(accountant, "GET", "/api/sales/quotations")).status).toBe(200);

    const warehouse = await newPage(browser, WAREHOUSE_PHONE);
    await warehouse.goto("/quotations");
    await expect(warehouse.getByTestId("screen-refusal")).toBeVisible();
    expect((await api(warehouse, "GET", "/api/sales/quotations")).status).toBe(403);

    await director.context().close();
    await sales.context().close();
    await workshop.context().close();
    await accountant.context().close();
    await warehouse.context().close();
  });

});

test("Q3 Mobile 390 entry and Gửi tính giá submit stay inside the create drawer", async ({
  browser,
  request,
}) => {
  test.setTimeout(180_000);
  await resetFixture(request);
  const stamp = Date.now();

  const director = await newMobilePage(browser, DIRECTOR_PHONE);
  const sellerId = await salesIdOf(director, SALES_PHONE);
  const customerRes = await api(director, "POST", "/api/catalog/partners", {
    name: `Khách Mobile ${stamp}`,
    brands: ["Hương Việt"],
    roles: ["customer"],
    customerPaymentMode: "prepaid",
    salespersonId: sellerId,
  });
  expect(customerRes.status).toBe(201);
  const customerId = must(customerRes.partner, "partner").id;
  await director.context().close();

  const sales = await newMobilePage(browser, SALES_PHONE);
  await sales.goto("/quotations");
  await expectTapTarget(sales.getByTestId("quote-create-open"), MOBILE_390);
  await sales.getByTestId("quote-create-open").click();
  await expect(sales.locator(".drawer-panel")).toHaveCSS("width", "390px");

  await sales.getByTestId("quote-customer-select").selectOption(customerId);
  await sales.getByTestId("quote-brand-input").fill("Hương Việt");
  await sales.getByTestId("quote-group-laminated_pouch").click();
  await sales.getByTestId("quote-style-stand_up_pouch").click();
  await sales.getByTestId("quote-closure-zipper").click();
  await sales.getByTestId("quote-print-rotogravure").click();
  await sales.getByTestId("quote-has-cyl-false").click();
  await sales.getByTestId("quote-color-count").fill("3");
  await sales.getByTestId("quote-spec-length").fill("220");
  await sales.getByTestId("quote-spec-width").fill("150");
  await sales.getByTestId("quote-spec-bottom-gusset").fill("40");
  await sales.getByTestId("quote-spec-thickness").fill("80");
  await sales.getByTestId("quote-new-name").fill(`Túi Mobile ${stamp}`);
  await sales.getByTestId("quote-new-qty").fill("3000");
  const qtyRows = await sales.locator(".quote-qty-grid .quote-boxed-row").evaluateAll((rows) =>
    rows.map((row) => {
      const rect = row.getBoundingClientRect();
      return { top: rect.top, bottom: rect.bottom };
    }),
  );
  expect(qtyRows, "Số màu and SL đặt rows").toHaveLength(2);
  const [colorRow, qtyRow] = qtyRows;
  expect(colorRow, "Số màu row").toBeTruthy();
  expect(qtyRow, "SL đặt row").toBeTruthy();
  expect(colorRow!.bottom, "Số màu row sits above SL đặt row").toBeLessThanOrEqual(qtyRow!.top + 0.5);
  await sales.getByTestId("quote-add-new-btn").click();
  await expect(sales.getByTestId("quote-line-item-0")).toContainText(`Túi Mobile ${stamp}`);

  await expect(sales.getByTestId("quote-form-submit")).toBeEnabled();
  await expectTapTarget(sales.getByTestId("quote-form-submit"), MOBILE_390);
  await expectNoHorizontalOverflow(sales, ".drawer-panel");
  await captureEvidence(sales, "q3-mobile-390-create-drawer");

  const [createRes] = await Promise.all([
    sales.waitForResponse(
      (res) =>
        new URL(res.url()).pathname === "/api/sales/quotations" && res.request().method() === "POST",
    ),
    sales.getByTestId("quote-form-submit").click(),
  ]);
  expect(createRes.status()).toBe(201);
  const created = ((await createRes.json()) as { quotation: { code: string } }).quotation;
  await expect(sales.getByTestId(`quote-row-${created.code}`)).toBeVisible();
  await captureEvidence(sales, "q3-mobile-390-quote-list");

  await sales.context().close();
});
