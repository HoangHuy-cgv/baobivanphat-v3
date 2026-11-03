import { expect, test, type Page } from "@playwright/test";

import { resetFixture } from "./fixture.ts";

const ACCOUNTANT_PHONE = "0901000002";
const DIRECTOR_PHONE = "0901000003";
const ACCOUNTANT_NAME = "Nguyễn Thị Lan";
const TEMP_PASSWORD = "VanPhat!2026";
const NEW_PASSWORD = "VanPhat!2026-doi";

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

test("33-37 supplier and material master: create, code, item link, edit log, refusals, and the accountant boundary", async ({
  browser,
  request,
}) => {
  await resetFixture(request);

  const accountantContext = await browser.newContext();
  const accountant = await accountantContext.newPage();
  await signInAndChangePassword(accountant, ACCOUNTANT_PHONE);
  await accountant.goto("/catalog");
  await expect(accountant.locator('[data-testid="create-supplier"]')).toBeVisible();
  await expect(accountant.locator('[data-testid="create-material"]')).toBeVisible();
  await expect(accountant.locator('[data-testid="create-customer"]')).toHaveCount(0);

  const supplierName = `Nhà cung cấp thử ${Date.now()}`;
  await accountant.locator("#create-supplier-name").fill(supplierName);
  await accountant
    .locator('[data-testid="create-supplier"] select[name="kind"]')
    .selectOption("material");
  await accountant
    .locator('[data-testid="create-supplier"] select[name="paymentMode"]')
    .selectOption("prepaid");
  const [createdSupplier] = await Promise.all([
    accountant.waitForResponse(
      (response) =>
        response.url().endsWith("/api/catalog/suppliers") &&
        response.request().method() === "POST",
    ),
    accountant.locator('[data-testid="create-supplier-submit"]').click(),
  ]);
  expect(createdSupplier.status()).toBe(201);
  const supplierBody = (await createdSupplier.json()) as {
    supplier: { id: string; code: string; name: string; kind: string; paymentMode: string };
  };
  expect(supplierBody.supplier.code).toMatch(/^NCC-\d{5}$/);
  expect(supplierBody.supplier.kind).toBe("material");
  expect(supplierBody.supplier.paymentMode).toBe("prepaid");
  const supplierCode = supplierBody.supplier.code;
  const supplierId = supplierBody.supplier.id;
  console.log(
    `supplier create: ${createdSupplier.status()} ${supplierCode} ${supplierBody.supplier.kind}/${supplierBody.supplier.paymentMode}`,
  );
  const supplierRow = accountant.locator(
    `[data-testid="supplier-row"][data-supplier-code="${supplierCode}"]`,
  );
  await expect(supplierRow).toBeVisible();

  const materialName = `Vật tư thử ${Date.now()}`;
  await accountant.locator("#create-material-name").fill(materialName);
  const [createdMaterial] = await Promise.all([
    accountant.waitForResponse(
      (response) =>
        response.url().endsWith("/api/catalog/materials") &&
        response.request().method() === "POST",
    ),
    accountant.locator('[data-testid="create-material-submit"]').click(),
  ]);
  expect(createdMaterial.status()).toBe(201);
  const materialBody = (await createdMaterial.json()) as {
    material: { id: string; code: string; name: string };
  };
  expect(materialBody.material.code).toMatch(/^NVL-\d{5}$/);
  expect(materialBody.material.id).toBeTruthy();
  const materialCode = materialBody.material.code;
  const materialId = materialBody.material.id;
  console.log(`material create: ${createdMaterial.status()} ${materialCode} item ${materialId}`);
  const materialRow = accountant.locator(
    `[data-testid="material-row"][data-material-code="${materialCode}"]`,
  );
  await expect(materialRow).toBeVisible();
  await expect(materialRow).toHaveAttribute("data-item-id", materialId);

  const editedName = `${supplierName} sửa`;
  await supplierRow.locator('[data-testid="edit-supplier"] input[name="name"]').fill(editedName);
  const [updatedSupplier] = await Promise.all([
    accountant.waitForResponse(
      (response) =>
        response.url().endsWith(`/api/catalog/suppliers/${supplierId}`) &&
        response.request().method() === "PATCH",
    ),
    supplierRow.locator('[data-testid="save-supplier"]').click(),
  ]);
  expect(updatedSupplier.status()).toBe(200);
  await expect(accountant.locator('[data-testid="change-log"]')).toBeVisible();
  await expect(accountant.locator('[data-testid="change-log-row"]')).toHaveCount(1);
  const supplierLog = accountant.locator('[data-testid="change-log-row"]').first();
  await expect(supplierLog).toContainText(ACCOUNTANT_NAME);
  await expect(supplierLog.locator("code")).toHaveText("name");
  await expect(supplierLog).toContainText(supplierName);
  await expect(supplierLog).toContainText(editedName);
  console.log(`supplier edit: ${updatedSupplier.status()} ${await supplierLog.innerText()}`);

  const editedMaterialName = `${materialName} sửa`;
  await materialRow
    .locator('[data-testid="edit-material"] input[name="name"]')
    .fill(editedMaterialName);
  const [updatedMaterial] = await Promise.all([
    accountant.waitForResponse(
      (response) =>
        response.url().endsWith(`/api/catalog/materials/${materialId}`) &&
        response.request().method() === "PATCH",
    ),
    materialRow.locator('[data-testid="save-material"]').click(),
  ]);
  expect(updatedMaterial.status()).toBe(200);
  await expect(
    materialRow.locator('[data-testid="edit-material"] input[name="name"]'),
  ).toHaveValue(editedMaterialName);
  await expect(accountant.locator('[data-testid="change-log-row"]')).toHaveCount(1);
  const materialLog = accountant.locator('[data-testid="change-log-row"]').first();
  await expect(materialLog.locator("code")).toHaveText("name");
  await expect(materialLog).toContainText(materialName);
  await expect(materialLog).toContainText(editedMaterialName);
  console.log(`material edit: ${updatedMaterial.status()} ${await materialLog.innerText()}`);

  const badKind = await accountant.evaluate(async () => {
    const response = await fetch("/api/catalog/suppliers", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Sai loại", kind: "cylinder", paymentMode: "prepaid" }),
    });
    return { status: response.status, body: (await response.json()) as { error?: string } };
  });
  expect(badKind.status).toBe(400);
  expect(badKind.body.error).toBe("invalid_supplier_kind");

  const badPayment = await accountant.evaluate(async () => {
    const response = await fetch("/api/catalog/suppliers", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Sai kỳ hạn", kind: "material", paymentMode: "net30" }),
    });
    return { status: response.status, body: (await response.json()) as { error?: string } };
  });
  expect(badPayment.status).toBe(400);
  expect(badPayment.body.error).toBe("invalid_payment_mode");

  const silkPrepaid = await accountant.evaluate(async () => {
    const response = await fetch("/api/catalog/suppliers", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Lụa sai kỳ hạn", kind: "silk", paymentMode: "prepaid" }),
    });
    return { status: response.status, body: (await response.json()) as { error?: string } };
  });
  expect(silkPrepaid.status).toBe(400);
  expect(silkPrepaid.body.error).toBe("supplier_silk_needs_postpaid");
  console.log(
    `supplier refusals: kind ${badKind.status} ${badKind.body.error}, payment ${badPayment.status} ${badPayment.body.error}, silk ${silkPrepaid.status} ${silkPrepaid.body.error}`,
  );

  await accountant.evaluate(() => {
    const select = document.querySelector('[data-testid="create-supplier"] select[name="kind"]');
    if (!(select instanceof HTMLSelectElement)) return;
    const option = document.createElement("option");
    option.value = "cylinder";
    option.textContent = "cylinder";
    select.appendChild(option);
  });
  await accountant.locator("#create-supplier-name").fill("Loại sai");
  await accountant
    .locator('[data-testid="create-supplier"] select[name="kind"]')
    .selectOption("cylinder");
  await accountant.locator('[data-testid="create-supplier-submit"]').click();
  const strip = accountant.locator(".strip--danger");
  await expect(strip).toBeVisible();
  await expect(strip).toContainText("invalid_supplier_kind");
  console.log(`page strip: ${await strip.innerText()}`);

  const directorContext = await browser.newContext();
  const director = await directorContext.newPage();
  await signInAndChangePassword(director, DIRECTOR_PHONE);
  await director.goto("/catalog");
  await expect(director.locator('[data-testid="create-customer"]')).toBeVisible();
  await expect(director.locator('[data-testid="create-supplier"]')).toHaveCount(0);
  await expect(director.locator('[data-testid="create-material"]')).toHaveCount(0);

  const directorSupplier = await director.evaluate(async () => {
    const response = await fetch("/api/catalog/suppliers", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Giám đốc tạo", kind: "material", paymentMode: "prepaid" }),
    });
    return { status: response.status, body: (await response.json()) as { error?: string } };
  });
  expect(directorSupplier.status).toBe(403);
  expect(directorSupplier.body.error).toBe("no_permission");

  const directorMaterial = await director.evaluate(async () => {
    const response = await fetch("/api/catalog/materials", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Giám đốc tạo vật tư" }),
    });
    return { status: response.status, body: (await response.json()) as { error?: string } };
  });
  expect(directorMaterial.status).toBe(403);
  expect(directorMaterial.body.error).toBe("no_permission");
  console.log(
    `director: supplier ${directorSupplier.status} ${directorSupplier.body.error}, material ${directorMaterial.status} ${directorMaterial.body.error}`,
  );

  await resetFixture(request);
  await accountantContext.close();
  await directorContext.close();
});
