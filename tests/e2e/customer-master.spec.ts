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

test("28-32 customer master: create, edit, mode refusal, deactivate, and the accountant boundary", async ({
  browser,
  request,
}) => {
  await resetFixture(request);

  const directorContext = await browser.newContext();
  const director = await directorContext.newPage();
  await signInAndChangePassword(director, DIRECTOR_PHONE);
  await director.goto("/catalog");
  await expect(director.locator('[data-testid="create-customer"]')).toBeVisible();

  const name = `Công ty thử ${Date.now()}`;
  await director.locator("#create-customer-name").fill(name);
  const [created] = await Promise.all([
    director.waitForResponse(
      (response) =>
        response.url().endsWith("/api/catalog/customers") &&
        response.request().method() === "POST",
    ),
    director.locator('[data-testid="create-customer-submit"]').click(),
  ]);
  expect(created.status()).toBe(201);
  const createdBody = (await created.json()) as {
    customer: { id: string; code: string; paymentMode: string };
  };
  const code = createdBody.customer.code;
  const id = createdBody.customer.id;
  expect(code).toMatch(/^KH-\d{5}$/);
  expect(createdBody.customer.paymentMode).toBe("prepaid");
  console.log(`create: ${created.status()} ${code} ${createdBody.customer.paymentMode}`);

  const row = director.locator(
    `[data-testid="customer-row"][data-customer-code="${code}"]`,
  );
  await expect(row).toBeVisible();

  const newName = `${name} sửa`;
  await row.locator('[data-testid="edit-customer"] input[name="name"]').fill(newName);
  const [updated] = await Promise.all([
    director.waitForResponse(
      (response) =>
        response.url().endsWith(`/api/catalog/customers/${id}`) &&
        response.request().method() === "PATCH",
    ),
    row.locator('[data-testid="save-customer"]').click(),
  ]);
  expect(updated.status()).toBe(200);
  await expect(row.locator('[data-testid="edit-customer"] input[name="name"]')).toHaveValue(
    newName,
  );
  const log = director.locator('[data-testid="change-log"]');
  await expect(log).toBeVisible();
  const firstLog = director.locator('[data-testid="change-log-row"]').first();
  await expect(firstLog).toContainText(DIRECTOR_NAME);
  await expect(firstLog.locator("code")).toHaveText("name");
  await expect(firstLog).toContainText(name);
  await expect(firstLog).toContainText(newName);
  console.log(`edit: ${updated.status()} ${await firstLog.innerText()}`);

  const accountantContext = await browser.newContext();
  const accountant = await accountantContext.newPage();
  await signInAndChangePassword(accountant, ACCOUNTANT_PHONE);
  await accountant.goto("/catalog");
  const accountantRow = accountant.locator(
    `[data-testid="customer-row"][data-customer-code="${code}"]`,
  );
  await expect(accountantRow).toBeVisible();
  await expect(accountant.locator('[data-testid="create-customer"]')).toHaveCount(0);

  const accountantCreate = await accountant.evaluate(async () => {
    const response = await fetch("/api/catalog/customers", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Kế toán tạo", paymentMode: "prepaid", salespersonId: null }),
    });
    return { status: response.status, body: (await response.json()) as { error?: string } };
  });
  expect(accountantCreate.status).toBe(403);
  expect(accountantCreate.body.error).toBe("no_permission");

  const accountantDeactivate = await accountant.evaluate(async (customerId) => {
    const response = await fetch(`/api/catalog/customers/${customerId}/deactivate`, {
      method: "POST",
    });
    return { status: response.status, body: (await response.json()) as { error?: string } };
  }, id);
  expect(accountantDeactivate.status).toBe(403);
  expect(accountantDeactivate.body.error).toBe("no_permission");
  await expect(accountantRow).toBeVisible();
  console.log(
    `accountant: create ${accountantCreate.status}, deactivate ${accountantDeactivate.status}, list visible`,
  );

  await row.locator('select[name="paymentMode"]').selectOption("postpaid");
  const [promoted] = await Promise.all([
    director.waitForResponse(
      (response) =>
        response.url().endsWith(`/api/catalog/customers/${id}`) &&
        response.request().method() === "PATCH",
    ),
    row.locator('[data-testid="save-customer"]').click(),
  ]);
  expect(promoted.status()).toBe(200);
  await expect(row.locator('select[name="paymentMode"]')).toHaveValue("postpaid");

  await row.locator('select[name="paymentMode"]').selectOption("prepaid");
  const [reverted] = await Promise.all([
    director.waitForResponse(
      (response) =>
        response.url().endsWith(`/api/catalog/customers/${id}`) &&
        response.request().method() === "PATCH",
    ),
    row.locator('[data-testid="save-customer"]').click(),
  ]);
  expect(reverted.status()).toBe(409);
  expect((await reverted.json()) as { error?: string }).toEqual({
    error: "payment_mode_one_way",
  });
  console.log(`mode: prepaid to postpaid ${promoted.status()}, back ${reverted.status()}`);
  await director.reload();
  const reloadedRow = director.locator(
    `[data-testid="customer-row"][data-customer-code="${code}"]`,
  );
  await expect(reloadedRow.locator('select[name="paymentMode"]')).toHaveValue("postpaid");

  const concurrent = await director.evaluate(async () => {
    const send = (index: number) =>
      fetch("/api/catalog/customers", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: `Concurrent ${index}`,
          paymentMode: "prepaid",
          salespersonId: null,
        }),
      }).then(async (response) => ({
        status: response.status,
        body: (await response.json()) as { customer?: { code?: string } },
      }));
    return Promise.all([send(1), send(2)]);
  });
  expect(concurrent.map((entry) => entry.status)).toEqual([201, 201]);
  const codes = concurrent.map((entry) => entry.body.customer?.code ?? "");
  expect(new Set(codes).size).toBe(2);
  const values = codes.map((entry) => Number(entry.replace(/^KH-/, "")));
  const firstValue = values[0] ?? 0;
  const secondValue = values[1] ?? 0;
  expect(Math.abs(firstValue - secondValue)).toBe(1);
  console.log(`concurrent: ${codes.join(", ")}`);

  const [deactivated] = await Promise.all([
    director.waitForResponse(
      (response) =>
        response.url().endsWith(`/api/catalog/customers/${id}/deactivate`) &&
        response.request().method() === "POST",
    ),
    row.locator('[data-testid="deactivate-customer"]').click(),
  ]);
  expect(deactivated.status()).toBe(200);
  await expect(
    director.locator(`[data-testid="customer-row"][data-customer-code="${code}"]`),
  ).toHaveCount(0);
  await expect(director.locator('[data-testid="change-log"]')).toContainText("status");
  await expect(director.locator('[data-testid="change-log"]')).toContainText("inactive");
  console.log(`deactivate: ${deactivated.status()}, row gone, status logged`);

  await resetFixture(request);
  await directorContext.close();
  await accountantContext.close();
});
