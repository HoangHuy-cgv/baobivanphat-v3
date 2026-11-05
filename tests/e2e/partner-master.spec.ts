import { expect, test, type Page } from "@playwright/test";

import { resetFixture } from "./fixture.ts";

const DIRECTOR_PHONE = "0901000003";
const ACCOUNTANT_PHONE = "0901000002";
const DIRECTOR_NAME = "Lê Quốc Bảo";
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

type PartnerBody = {
  id: string;
  code: string;
  status: string;
  name: string;
  taxCode: string | null;
  customer: { paymentMode: string; salespersonId: string | null } | null;
  supplier: { kind: string; paymentMode: string } | null;
};

async function createPartner(
  page: Page,
  name: string,
  roles: { customer: boolean; supplier: boolean },
  supplier?: { kind: string; paymentMode: string },
): Promise<PartnerBody> {
  const nameInput = page.locator("#create-partner-name");
  if (!(await nameInput.isVisible())) {
    await page.getByTestId("open-create-partner").click();
    await expect(nameInput).toBeVisible();
  }
  await page.locator("#create-partner-name").fill(name);
  const customer = page.getByTestId("create-partner-role-customer");
  const supplierBox = page.getByTestId("create-partner-role-supplier");
  if (roles.customer) await customer.check();
  else await customer.uncheck();
  if (roles.supplier) await supplierBox.check();
  else await supplierBox.uncheck();
  if (supplier) {
    await page.getByTestId("create-partner-supplier-kind").selectOption(supplier.kind);
    await page
      .getByTestId("create-partner-supplier-payment-mode")
      .selectOption(supplier.paymentMode);
  }
  const [response] = await Promise.all([
    page.waitForResponse(
      (candidate) =>
        candidate.url().endsWith("/api/catalog/partners") &&
        candidate.request().method() === "POST",
    ),
    page.getByTestId("create-partner-submit").click(),
  ]);
  expect(response.status()).toBe(201);
  const body = (await response.json()) as { partner: PartnerBody };
  return body.partner;
}

async function saveRow(page: Page, code: string, partnerId: string) {
  const [response] = await Promise.all([
    page.waitForResponse(
      (candidate) =>
        candidate.url().endsWith(`/api/catalog/partners/${partnerId}`) &&
        candidate.request().method() === "PATCH",
    ),
    page.getByTestId("save-partner").click(),
  ]);
  return response;
}

async function openEdit(page: Page, code: string) {
  await page.getByTestId("catalog-search").fill(code);
  await rowOf(page, code).click();
  await page.getByRole("button", { name: "Sửa" }).click();
  return page.getByTestId("edit-partner");
}

function rowOf(page: Page, code: string) {
  return page.locator(`[data-testid="partner-row"][data-partner-code="${code}"]`);
}

test("28-32 partner master: one code, both roles, filters, per-field log, payment mode, concurrency", async ({
  browser,
  request,
}) => {
  await resetFixture(request);

  const context = await browser.newContext();
  const director = await context.newPage();
  await signInAndChangePassword(director, DIRECTOR_PHONE);
  await director.goto("/catalog");
  await director.getByTestId("open-create-partner").click();
  await expect(director.getByTestId("create-partner")).toBeVisible();

  const customerName = `Công ty thử ${Date.now()}`;
  const partner = await createPartner(director, customerName, {
    customer: true,
    supplier: false,
  });
  expect(partner.code).toMatch(/^DT-\d{5}$/);
  expect(partner.customer?.paymentMode).toBe("prepaid");
  expect(partner.supplier).toBeNull();
  console.log(`create: ${partner.code} customer ${partner.customer?.paymentMode}, supplier none`);

  const code = partner.code;
  await director.getByTestId("catalog-search").fill(code);
  const row = rowOf(director, code);
  await expect(row).toBeVisible();
  await expect(row).toHaveAttribute("data-partner-roles", "customer");
  await expect(row).toContainText("Khách hàng");
  console.log("list: a customer-only partner shows Khách hàng");

  const editName = `${customerName} sửa`;
  await row.click();
  await director.getByRole("button", { name: "Sửa" }).click();
  const editForm = director.getByTestId("edit-partner");
  await editForm.locator('input[name="name"]').fill(editName);
  const first = await saveRow(director, partner.code, partner.id);
  expect(first.status()).toBe(200);
  await expect(editForm.locator('input[name="name"]')).toHaveValue(
    editName,
  );
  await expect(director.locator('[data-testid="change-log-row"]')).toHaveCount(1);
  const firstLog = director.locator('[data-testid="change-log-row"]').first();
  await expect(firstLog).toContainText(DIRECTOR_NAME);
  await expect(firstLog.locator("code")).toHaveText("name");
  await expect(firstLog).toContainText(customerName);
  await expect(firstLog).toContainText(editName);
  console.log(`edit one field: 1 change-log row, ${await firstLog.innerText()}`);

  await director.reload();
  const secondName = `Công ty thử hai ${Date.now()}`;
  const secondPartner = await createPartner(director, secondName, {
    customer: true,
    supplier: false,
  });
  await director.reload();
  const secondForm = await openEdit(director, secondPartner.code);
  const salesperson = secondForm.getByTestId("edit-partner-salesperson");
  const salespersonId = await salesperson.locator("option").nth(1).getAttribute("value");
  expect(salespersonId).toBeTruthy();
  await salesperson.selectOption(salespersonId ?? "");
  const secondEdit = `${secondName} sửa`;
  await secondForm.locator('input[name="name"]').fill(secondEdit);
  const second = await saveRow(director, secondPartner.code, secondPartner.id);
  expect(second.status()).toBe(200);
  await expect(director.locator('[data-testid="change-log-row"]')).toHaveCount(2);
  const fields = await director.locator('[data-testid="change-log-row"] code').allInnerTexts();
  expect(fields.sort()).toEqual(["name", "salesperson_id"]);
  await expect(secondForm.getByTestId("edit-partner-salesperson")).toHaveValue(salespersonId ?? "");
  console.log(`edit two fields: ${fields.length} change-log rows, ${fields.join(" + ")}`);

  await director.reload();
  const modeForm = await openEdit(director, code);
  await modeForm.getByTestId("edit-partner-customer-payment-mode").selectOption("postpaid");
  const promoted = await saveRow(director, partner.code, partner.id);
  expect(promoted.status()).toBe(200);
  await expect(modeForm.getByTestId("edit-partner-customer-payment-mode")).toHaveValue("postpaid");

  await director.reload();
  const revertForm = await openEdit(director, code);
  await revertForm.getByTestId("edit-partner-customer-payment-mode").selectOption("prepaid");
  const reverted = await saveRow(director, partner.code, partner.id);
  expect(reverted.status()).toBe(409);
  expect((await reverted.json()) as { error?: string }).toEqual({
    error: "payment_mode_one_way",
  });
  await director.reload();
  const afterForm = await openEdit(director, code);
  await expect(
    afterForm.getByTestId("edit-partner-customer-payment-mode"),
  ).toHaveValue("postpaid");
  console.log("payment mode: prepaid to postpaid 200, back to prepaid 409, stored postpaid");

  const concurrent = await director.evaluate(async () => {
    const send = (index: number) =>
      fetch("/api/catalog/partners", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: `Concurrent ${index}`, roles: ["customer"] }),
      }).then(async (response) => ({
        status: response.status,
        body: (await response.json()) as { partner?: { code?: string } },
      }));
    return Promise.all([send(1), send(2)]);
  });
  expect(concurrent.map((entry) => entry.status)).toEqual([201, 201]);
  const codes = concurrent.map((entry) => entry.body.partner?.code ?? "");
  expect(new Set(codes).size).toBe(2);
  const values = codes.map((entry) => Number(entry.replace(/^DT-/, "")));
  expect(Math.abs((values[0] ?? 0) - (values[1] ?? 0))).toBe(1);
  console.log(`concurrent creates: ${codes.join(", ")}`);

  await director.reload();
  const bothName = `Đối tác hai vai ${Date.now()}`;
  const customerHalf = await createPartner(director, bothName, {
    customer: true,
    supplier: false,
  });
  expect(customerHalf.customer?.paymentMode).toBe("prepaid");
  expect(customerHalf.supplier).toBeNull();

  const accountantContext = await browser.newContext();
  const accountant = await accountantContext.newPage();
  await signInAndChangePassword(accountant, ACCOUNTANT_PHONE);
  await accountant.goto("/catalog");
  const accountantForm = await openEdit(accountant, customerHalf.code);
  await accountantForm.getByTestId("edit-partner-role-supplier").check();
  await accountantForm.getByTestId("edit-partner-supplier-kind").selectOption("material");
  const refusedStep = await saveRow(accountant, customerHalf.code, customerHalf.id);
  expect(refusedStep.status()).toBe(403);
  expect((await refusedStep.json()) as { error?: string }).toEqual({ error: "no_permission" });

  await director.reload();
  const directorForm = await openEdit(director, customerHalf.code);
  await directorForm.getByTestId("edit-partner-customer-payment-mode").selectOption("postpaid");
  const promotedCustomer = await saveRow(director, customerHalf.code, customerHalf.id);
  expect(promotedCustomer.status()).toBe(200);
  const promotedPartner = ((await promotedCustomer.json()) as { partner: PartnerBody }).partner;
  expect(promotedPartner.customer?.paymentMode).toBe("postpaid");
  expect(promotedPartner.supplier).toBeNull();

  await accountant.reload();
  const supplierForm = await openEdit(accountant, customerHalf.code);
  await supplierForm.getByTestId("edit-partner-role-supplier").check();
  await supplierForm.getByTestId("edit-partner-supplier-kind").selectOption("material");
  const secondStep = await saveRow(accountant, customerHalf.code, customerHalf.id);
  expect(secondStep.status()).toBe(200);
  const both = ((await secondStep.json()) as { partner: PartnerBody }).partner;
  expect(both.code).toBe(customerHalf.code);
  expect(both.customer?.paymentMode).toBe("postpaid");
  expect(both.supplier).toEqual({ kind: "material", paymentMode: "postpaid" });
  await accountantContext.close();
  console.log(
    `both roles in two steps: ${customerHalf.code} customer by the Director, supplier added by the accountant, one supplier log row`,
  );
  await director.reload();
  await director.getByTestId("catalog-search").fill(both.code);
  const bothRow = rowOf(director, both.code);
  await expect(bothRow).toHaveAttribute("data-partner-roles", "customer,supplier");
  await expect(bothRow).toContainText("Đối tác");
  await expect(bothRow).toContainText("Trả sau");
  console.log(`both roles: ${both.code} shows Đối tác and Trả sau`);

  const bothEdit = `${bothName} sửa`;
  const bothForm = await openEdit(director, both.code);
  await bothForm.locator('input[name="name"]').fill(bothEdit);
  const directorEdit = await saveRow(director, both.code, both.id);
  expect(directorEdit.status()).toBe(200);
  await expect(bothForm.locator('input[name="name"]')).toHaveValue(bothEdit);
  console.log(`both roles edited by the Director: ${directorEdit.status()}`);

  await director.reload();
  await expect(director.getByTestId("create-partner-supplier-kind")).toHaveCount(0);
  const taxName = `Đối tác thuế ${Date.now()}`;
  const taxCode = "0312345678";
  const partnerName = director.locator("#create-partner-name");
  if (!(await partnerName.isVisible())) {
    await director.getByTestId("open-create-partner").click();
    await expect(partnerName).toBeVisible();
  }
  await partnerName.fill(taxName);
  await director.getByTestId("create-partner-tax-code").fill(taxCode);
  await director.getByTestId("create-partner-role-customer").check();
  await director.getByTestId("create-partner-role-supplier").check();
  await director.getByTestId("create-partner-role-supplier").uncheck();
  await expect(director.getByTestId("create-partner-supplier-kind")).toHaveCount(0);
  const [taxResponse] = await Promise.all([
    director.waitForResponse(
      (candidate) =>
        candidate.url().endsWith("/api/catalog/partners") &&
        candidate.request().method() === "POST",
    ),
    director.getByTestId("create-partner-submit").click(),
  ]);
  expect(taxResponse.status()).toBe(201);
  const taxBody = (await taxResponse.json()) as { partner: PartnerBody };
  expect(taxBody.partner.taxCode).toBe(taxCode);
  expect(taxBody.partner.supplier).toBeNull();
  await director.reload();
  const taxForm = await openEdit(director, taxBody.partner.code);
  await expect(taxForm.getByTestId("edit-partner-tax-code")).toHaveValue(taxCode);
  await expect(taxForm.getByTestId("edit-partner-supplier-kind")).toHaveCount(0);
  const nextTaxCode = "0312345679";
  await taxForm.getByTestId("edit-partner-tax-code").fill(nextTaxCode);
  const taxSaved = await saveRow(director, taxBody.partner.code, taxBody.partner.id);
  expect(taxSaved.status()).toBe(200);
  await expect(taxForm.getByTestId("edit-partner-tax-code")).toHaveValue(nextTaxCode);
  const taxLog = director.locator('[data-testid="change-log-row"]');
  await expect(taxLog).toHaveCount(1);
  await expect(taxLog.locator("code")).toHaveText("tax_code");
  console.log(
    `tax code: ${taxCode} on create, ${nextTaxCode} on edit; the unticked supplier role stored nothing`,
  );

  await resetFixture(request);
  await context.close();
});
