import { expect, test, type Page } from "@playwright/test";

import { resetFixture } from "./fixture.ts";

const ACCOUNTANT_PHONE = "0901000002";
const SALES_PHONE = "0901000004";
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

function postEmployee(
  page: Page,
  body: unknown,
): Promise<{ status: number; error: string; code?: string }> {
  return page.evaluate(async (payload) => {
    const response = await fetch("/api/access/employees", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    const result = (await response.json()) as { error?: string; employee?: { code: string } };
    return { status: response.status, error: result.error ?? "", code: result.employee?.code };
  }, body);
}

test("C6 employee master: hire, role move, offboard, and the refused sign-in", async ({
  browser,
  request,
}) => {
  await resetFixture(request);

  const accountantContext = await browser.newContext();
  const accountant = await accountantContext.newPage();
  await signInAndChangePassword(accountant, ACCOUNTANT_PHONE);
  await accountant.goto("/catalog");
  await accountant.getByTestId("catalog-tab-employee").click();
  await expect(accountant.getByTestId("open-create-employee")).toBeVisible();

  const hireName = `Thợ thử ${Date.now()}`;
  const hirePhone = `0902${String(Date.now()).slice(-6)}`;
  await accountant.getByTestId("open-create-employee").click();
  await accountant.getByTestId("create-employee-name").fill(hireName);
  await accountant.getByTestId("create-employee-phone").fill(hirePhone);
  await accountant.getByTestId("create-employee-role").selectOption("worker");
  const [created] = await Promise.all([
    accountant.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === "/api/access/employees" &&
        response.request().method() === "POST",
    ),
    accountant.getByTestId("create-employee-submit").click(),
  ]);
  expect(created.status()).toBe(201);
  const createdBody = (await created.json()) as { employee: { id: string; code: string } };
  expect(createdBody.employee.code).toBe("NV-00006");
  const hireId = createdBody.employee.id;
  console.log(`hire: ${created.status()} ${createdBody.employee.code} ${hireName}`);

  await accountant.getByTestId("catalog-search").fill(hirePhone);
  const hireRow = accountant.locator('[data-testid="employee-row"]', { hasText: hirePhone });
  await expect(hireRow).toBeVisible();

  for (const [payload, status, error] of [
    [{ name: "Trùng số", phone: hirePhone, role: "worker" }, 409, "duplicate_phone"],
    [{ name: "Hai vai", phone: "0902000001", role: "worker", roles: ["worker", "sales"] }, 400, "second_role"],
    [{ name: "Giám đốc mới", phone: "0902000002", role: "director" }, 400, "director_not_assignable"],
  ] as const) {
    const refused = await postEmployee(accountant, payload);
    expect(refused.status).toBe(status);
    expect(refused.error).toBe(error);
  }
  console.log("hire refusals: duplicate phone 409, second role 400, director chair 400");

  const salesContext = await browser.newContext();
  const sales = await salesContext.newPage();
  await signInAndChangePassword(sales, SALES_PHONE);
  const salesHire = await postEmployee(sales, {
    name: "Kinh doanh thêm",
    phone: "0902000003",
    role: "worker",
  });
  expect(salesHire.status).toBe(403);
  expect(salesHire.error).toBe("no_permission");
  console.log(`sales hire: ${salesHire.status} no_permission`);

  await hireRow.click();
  await accountant.getByRole("button", { name: "Đổi vai" }).click();
  await accountant.getByTestId("edit-employee-role").selectOption("technician");
  const [moved] = await Promise.all([
    accountant.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === `/api/access/employees/${hireId}` &&
        response.request().method() === "PATCH",
    ),
    accountant.getByTestId("save-employee").click(),
  ]);
  expect(moved.status()).toBe(200);
  await expect(accountant.locator('[data-testid="change-log-row"]')).toHaveCount(2);
  console.log("role move: 200, hire row plus role row in the log");

  await accountant.keyboard.press("Escape");
  await hireRow.click();
  const [gone] = await Promise.all([
    accountant.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === `/api/access/employees/${hireId}/deactivate` &&
        response.request().method() === "POST",
    ),
    accountant.getByTestId("deactivate-employee").click(),
  ]);
  expect(gone.status()).toBe(200);
  await expect(hireRow).toContainText("Đã ngưng");
  console.log("offboard: 200, row reads Đã ngưng");

  const refusedSignIn = await request.post("/api/auth/sign-in/phone-number", {
    data: { phoneNumber: hirePhone, password: TEMP_PASSWORD },
  });
  expect(refusedSignIn.status()).toBe(403);
  expect(await refusedSignIn.json()).toEqual({ error: "inactive_employee" });
  console.log("offboarded sign-in: 403 inactive_employee");

  const secondPhone = `0903${String(Date.now()).slice(-6)}`;
  const second = await postEmployee(accountant, {
    name: "Thợ mới",
    phone: secondPhone,
    role: "worker",
  });
  expect(second.status).toBe(201);
  const firstSignIn = await request.post("/api/auth/sign-in/phone-number", {
    data: { phoneNumber: secondPhone, password: TEMP_PASSWORD },
  });
  expect(firstSignIn.status()).toBe(200);
  const meBefore = await request.get("/api/access/me");
  expect(meBefore.status()).toBe(409);
  expect(await meBefore.json()).toEqual({ error: "must_change_password" });
  console.log("new hire: sign-in 200, first access 409 must_change_password");

  await resetFixture(request);
  await accountantContext.close();
  await salesContext.close();
});
