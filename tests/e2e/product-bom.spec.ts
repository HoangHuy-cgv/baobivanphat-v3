import { mkdirSync } from "node:fs";
import path from "node:path";

import { expect, test, type Locator, type Page } from "@playwright/test";

import type { BomVersionRow } from "../../src/modules/catalog/model/bom.ts";
import type { MaterialRow } from "../../src/modules/catalog/model/material.ts";
import type { ProductRow } from "../../src/modules/catalog/model/product.ts";
import { resetFixture } from "./fixture.ts";

const ACCOUNTANT_PHONE = "0901000002";
const WORKSHOP_PHONE = "0901000005";
const TEMP_PASSWORD = "VanPhat!2026";
const NEW_PASSWORD = "VanPhat!2026-doi";
const RUN_DIR = path.resolve(import.meta.dirname, "../../.opencode/runs/2026-11-04-c4-bom");

type ProductValues = {
  name: string;
  productGroup: string;
  printType: string;
  webWidthMm: string;
  finishedWidthMm: string;
};

async function signInAndChangePassword(page: Page, phone: string): Promise<void> {
  await page.goto("/sign-in");
  await page.locator("#phoneNumber").fill(phone);
  await page.locator("#password").fill(TEMP_PASSWORD);
  await page.locator('button[type="submit"]').click();
  await expect(page).toHaveURL(/\/change-password$/);
  await page.locator("#currentPassword").fill(TEMP_PASSWORD);
  await page.locator("#newPassword").fill(NEW_PASSWORD);
  await page.locator("#confirmPassword").fill(NEW_PASSWORD);
  await page.locator('button[type="submit"]').click();
  await expect(page).toHaveURL("/");
}

async function shot(page: Page, name: string, target?: Locator): Promise<void> {
  if (target) await target.scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(RUN_DIR, `${name}.png`) });
}

function rowOf(page: Page, code: string): Locator {
  return page.locator(`[data-testid="product-row"][data-product-code="${code}"]`);
}

async function openProductDrawer(page: Page, code: string): Promise<void> {
  await page.keyboard.press("Escape");
  await page.getByTestId("catalog-tab-product").click();
  await page.getByTestId("catalog-search").fill(code);
  await rowOf(page, code).click();
  await expect(page.getByTestId("bom-version").first()).toBeVisible();
}

function versionBlock(page: Page, code: string, version: number): Locator {
  void code;
  return page.locator(`[data-testid="bom-version"][data-version="${version}"]`);
}

async function createMaterial(page: Page, name: string): Promise<MaterialRow> {
  await page.keyboard.press("Escape");
  if (!(await page.getByTestId("create-material").isVisible())) {
    await page.getByTestId("open-create-material").click();
  }
  await expect(page.getByTestId("create-material")).toBeVisible();
  const form = page.getByTestId("create-material");
  await form.locator('input[name="name"]').fill(name);
  const [response] = await Promise.all([
    page.waitForResponse(
      (candidate) =>
        new URL(candidate.url()).pathname === "/api/catalog/materials" &&
        candidate.request().method() === "POST",
    ),
    page.getByTestId("create-material-submit").click(),
  ]);
  expect(response.status()).toBe(201);
  const body = (await response.json()) as { material?: MaterialRow; error?: string };
  expect(body.material).toBeTruthy();
  return body.material as MaterialRow;
}

async function createProduct(page: Page, values: ProductValues): Promise<ProductRow> {
  await page.keyboard.press("Escape");
  if (!(await page.getByTestId("create-product").isVisible())) {
    await page.getByTestId("open-create-product").click();
  }
  await expect(page.getByTestId("create-product")).toBeVisible();
  const form = page.getByTestId("create-product");
  await form.locator('input[name="name"]').fill(values.name);
  await form.locator('select[name="productGroup"]').selectOption(values.productGroup);
  await form.locator('select[name="printType"]').selectOption(values.printType);
  await form.locator('input[name="webWidthMm"]').fill(values.webWidthMm);
  await form.locator('input[name="finishedWidthMm"]').fill(values.finishedWidthMm);
  const [response] = await Promise.all([
    page.waitForResponse(
      (candidate) =>
        new URL(candidate.url()).pathname === "/api/catalog/products" &&
        candidate.request().method() === "POST",
    ),
    page.getByTestId("create-product-submit").click(),
  ]);
  expect(response.status()).toBe(201);
  const body = (await response.json()) as { product?: ProductRow; error?: string };
  expect(body.product).toBeTruthy();
  const product = body.product as ProductRow;
  expect(product.code).toMatch(/^SP-\d{5}$/);
  return product;
}

async function saveBom(
  page: Page,
  product: ProductRow,
  lines: { materialId: string; quantity: string }[],
): Promise<{ status: number; version?: number; error?: string }> {
  const editor = page.getByTestId("bom-editor");
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] as { materialId: string; quantity: string };
    if (index > 0) await editor.getByTestId("bom-add-line").click();
    await editor.getByTestId(`bom-material-${index}`).selectOption(line.materialId);
    await editor.getByTestId(`bom-quantity-${index}`).fill(line.quantity);
  }
  const [response] = await Promise.all([
    page.waitForResponse(
      (candidate) =>
        new URL(candidate.url()).pathname === `/api/catalog/products/${product.id}/bom` &&
        candidate.request().method() === "POST",
    ),
    editor.getByTestId("bom-save").click(),
  ]);
  const body = (await response.json().catch(() => ({}))) as {
    version?: number;
    error?: string;
  };
  return {
    status: response.status(),
    ...(body.version === undefined ? {} : { version: body.version }),
    ...(body.error === undefined ? {} : { error: body.error }),
  };
}

function listProducts(page: Page): Promise<ProductRow[]> {
  return page.evaluate(async () => {
    const response = await fetch("/api/catalog/products");
    const body = (await response.json()) as { products?: ProductRow[] };
    return body.products ?? [];
  });
}

function listBom(page: Page, productId: string): Promise<BomVersionRow[]> {
  return page.evaluate(async (id) => {
    const response = await fetch(`/api/catalog/products/${id}/bom`);
    const body = (await response.json()) as { bom?: BomVersionRow[] };
    return body.bom ?? [];
  }, productId);
}

function patchBomVersion(
  page: Page,
  productId: string,
  version: number,
): Promise<{ status: number; error?: string }> {
  return page.evaluate(
    async ({ id, at }) => {
      const response = await fetch(`/api/catalog/products/${id}/bom/${at}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ lines: [{ materialId: "changed", quantity: "9" }] }),
      });
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      return {
        status: response.status,
        ...(body.error === undefined ? {} : { error: body.error }),
      };
    },
    { id: productId, at: version },
  );
}

function postBomLines(
  page: Page,
  productId: string,
  lines: { materialId: string; quantity: string }[],
): Promise<{ status: number; error?: string; version?: number }> {
  return page.evaluate(
    async ({ id, payload }) => {
      const response = await fetch(`/api/catalog/products/${id}/bom`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ lines: payload }),
      });
      const body = (await response.json().catch(() => ({}))) as {
        version?: number;
        error?: string;
      };
      return {
        status: response.status,
        ...(body.version === undefined ? {} : { version: body.version }),
        ...(body.error === undefined ? {} : { error: body.error }),
      };
    },
    { id: productId, payload: lines },
  );
}

function linesOf(version: BomVersionRow): string[] {
  return version.lines
    .map((line) => `${line.code} ${line.quantityMicros}`)
    .sort();
}

test.beforeAll(() => {
  mkdirSync(RUN_DIR, { recursive: true });
});

test("63a-63c BOM versions", async ({ browser, request }) => {
  test.setTimeout(240_000);
  await resetFixture(request);

  const stamp = Date.now();
  const accountantContext = await browser.newContext();
  const accountantPage = await accountantContext.newPage();
  await signInAndChangePassword(accountantPage, ACCOUNTANT_PHONE);
  await accountantPage.goto("/catalog");
  await accountantPage.getByTestId("catalog-tab-material").click();
  await accountantPage.getByTestId("open-create-material").click();
  await expect(accountantPage.getByTestId("create-material")).toBeVisible();
  const film = await createMaterial(accountantPage, `Màng PET ${stamp}`);
  const ink = await createMaterial(accountantPage, `Mực in ${stamp}`);
  const glue = await createMaterial(accountantPage, `Keo ghép ${stamp}`);
  await accountantContext.close();

  const context = await browser.newContext();
  const page = await context.newPage();
  await signInAndChangePassword(page, WORKSHOP_PHONE);
  await page.goto("/catalog");
  await page.getByTestId("catalog-tab-product").click();
  await page.getByTestId("open-create-product").click();
  await expect(page.getByTestId("create-product")).toBeVisible();

  const product = await createProduct(page, {
    name: `Cuộn định mức ${stamp}`,
    productGroup: "laminated_roll",
    printType: "rotogravure",
    webWidthMm: "700",
    finishedWidthMm: "350",
  });
  await page.reload();
  await page.getByTestId("catalog-tab-product").click();
  await expect(page.getByPlaceholder("Tìm sản phẩm...")).toBeVisible();
  await page.getByTestId("catalog-search").fill(product.code);
  const productRow = rowOf(page, product.code);
  await expect(productRow).toBeVisible();
  await productRow.click();
  await expect(page.getByTestId("bom-empty")).toBeVisible();
  await expect(page.getByTestId("bom-editor")).toBeVisible();
  await expect(page.getByTestId("bom-editor")).toContainText("m/m");

  const firstSave = await saveBom(page, product, [
    { materialId: film.id, quantity: "1.5" },
    { materialId: ink.id, quantity: "0.25" },
  ]);
  expect(firstSave.status).toBe(201);
  expect(firstSave.version).toBe(1);

  await openProductDrawer(page, product.code);
  await expect(versionBlock(page, product.code, 1)).toBeVisible();
  await expect(versionBlock(page, product.code, 1)).toContainText(film.code);
  await expect(versionBlock(page, product.code, 1)).toContainText(ink.code);
  await expect(versionBlock(page, product.code, 1)).toContainText("1.5");
  await expect(versionBlock(page, product.code, 1)).toContainText("0.25");

  const afterFirst = await listBom(page, product.id);
  expect(afterFirst).toHaveLength(1);
  const versionOneBefore = afterFirst[0] as BomVersionRow;
  expect(versionOneBefore.version).toBe(1);
  expect(linesOf(versionOneBefore)).toEqual(
    [`${film.code} 1500000`, `${ink.code} 250000`].sort(),
  );
  console.log(
    `63a version 1 stored: ${versionOneBefore.lines
      .map((line) => `${line.code} ${line.quantity}`)
      .join(", ")}`,
  );

  const secondSave = await saveBom(page, product, [
    { materialId: film.id, quantity: "1.6" },
    { materialId: ink.id, quantity: "0.25" },
    { materialId: glue.id, quantity: "0.125" },
  ]);
  expect(secondSave.status).toBe(201);
  expect(secondSave.version).toBe(2);

  await openProductDrawer(page, product.code);
  await expect(versionBlock(page, product.code, 2)).toBeVisible();
  await expect(versionBlock(page, product.code, 2)).toContainText(glue.code);
  await expect(versionBlock(page, product.code, 1)).toContainText(film.code);
  await expect(versionBlock(page, product.code, 1)).toContainText("1.5");
  await expect(versionBlock(page, product.code, 1)).toContainText(ink.code);
  await expect(versionBlock(page, product.code, 1)).toContainText("0.25");

  const afterSecond = await listBom(page, product.id);
  expect(afterSecond.map((version) => version.version)).toEqual([2, 1]);
  const versionOneAfter = afterSecond.find((version) => version.version === 1) as BomVersionRow;
  const versionTwo = afterSecond.find((version) => version.version === 2) as BomVersionRow;
  expect(linesOf(versionOneAfter)).toEqual(linesOf(versionOneBefore));
  expect(linesOf(versionTwo)).toEqual(
    [`${film.code} 1600000`, `${ink.code} 250000`, `${glue.code} 125000`].sort(),
  );
  console.log(
    `63a version 1 after version 2: ${versionOneAfter.lines
      .map((line) => `${line.code} ${line.quantity}`)
      .join(", ")}`,
  );
  console.log(
    `63a version 2 stored: ${versionTwo.lines
      .map((line) => `${line.code} ${line.quantity}`)
      .join(", ")}`,
  );

  await shot(page, "63a-success", page.getByTestId("bom-versions"));

  const beforeRefusal = (await listBom(page, product.id)).find(
    (version) => version.version === 1,
  ) as BomVersionRow;
  const refused: { status: number; error?: string } = await patchBomVersion(
    page,
    product.id,
    1,
  );
  expect(refused.status).toBe(409);
  expect(refused.error).toBe("bom_version_locked");
  await page.reload();
  const afterRefusal = (await listBom(page, product.id)).find(
    (version) => version.version === 1,
  ) as BomVersionRow;
  expect(linesOf(afterRefusal)).toEqual(linesOf(beforeRefusal));
  expect(afterRefusal.lines.map((line) => line.quantity)).toEqual(
    beforeRefusal.lines.map((line) => line.quantity),
  );
  const latest = await listProducts(page);
  expect(latest.find((entry) => entry.id === product.id)?.bom[0]?.version).toBe(2);
  await openProductDrawer(page, product.code);
  await openProductDrawer(page, product.code);
  await expect(versionBlock(page, product.code, 1)).toBeVisible();
  await expect(versionBlock(page, product.code, 1)).toContainText("1.5");
  await shot(page, "63b-refused", versionBlock(page, product.code, 1));
  console.log(
    "63b: a signed-in PATCH on stored version 1 answered 409 bom_version_locked; after reload version 1 still reads 1.5 and 0.25 and version 2 is still the latest",
  );

  const versionsBeforeRefusal = await listBom(page, product.id);
  const unknownMaterial = await postBomLines(page, product.id, [
    { materialId: `missing-${stamp}`, quantity: "1" },
  ]);
  expect(unknownMaterial.status).toBe(400);
  expect(unknownMaterial.error).toBe("unknown_material");
  await page.reload();
  const versionsAfterRefusal = await listBom(page, product.id);
  expect(versionsAfterRefusal).toEqual(versionsBeforeRefusal);
  expect(versionsAfterRefusal.map((version) => version.version)).toEqual([2, 1]);
  await openProductDrawer(page, product.code);
  await expect(versionBlock(page, product.code, 1)).toBeVisible();
  await openProductDrawer(page, product.code);
  await expect(versionBlock(page, product.code, 2)).toBeVisible();
  await shot(page, "63c-refused", page.getByTestId("bom-versions"));
  console.log(
    "63c: a signed-in POST naming an unstored material answered 400 unknown_material; versions 2 and 1 kept their lines and no third version appeared",
  );

  const thirdSave = await saveBom(page, product, [
    { materialId: film.id, quantity: "1.6" },
    { materialId: ink.id, quantity: "0.25" },
    { materialId: glue.id, quantity: "0.125" },
  ]);
  expect(thirdSave.status).toBe(201);
  expect(thirdSave.version).toBe(3);
  await openProductDrawer(page, product.code);
  await expect(versionBlock(page, product.code, 3)).toBeVisible();
  await shot(
    page,
    "63c-version-not-spent",
    versionBlock(page, product.code, 3),
  );
  console.log(
    "63c: the next valid save stored version 3, so the refused request spent no version number",
  );

  await resetFixture(request);
  await context.close();
});
