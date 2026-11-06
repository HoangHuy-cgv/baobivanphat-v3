import { expect, test, type Page } from "@playwright/test";

import { resetFixture } from "./fixture.ts";

const ACCOUNTANT_PHONE = "0901000002";
const ACCOUNTANT_NAME = "Nguyễn Thị Lan";
const DIRECTOR_PHONE = "0901000003";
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

test("35-37 material master: create, item id, edit log, and the accountant boundary", async ({
  browser,
  request,
}) => {
  await resetFixture(request);

  const accountantContext = await browser.newContext();
  const accountant = await accountantContext.newPage();
  await signInAndChangePassword(accountant, ACCOUNTANT_PHONE);
  await accountant.goto("/catalog");
  await expect(accountant.getByTestId("catalog-tab-material")).toBeVisible();
  await accountant.getByTestId("catalog-tab-material").click();
  await accountant.getByTestId("open-create-material").click();
  await expect(accountant.getByTestId("create-material")).toBeVisible();

  const materialName = `Vật tư thử ${Date.now()}`;
  await accountant.locator("#create-material-name").fill(materialName);
  const [createdMaterial] = await Promise.all([
    accountant.waitForResponse(
      (response) =>
        response.url().endsWith("/api/catalog/materials") &&
        response.request().method() === "POST",
    ),
    accountant.getByTestId("create-material-submit").click(),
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

  await accountant.getByTestId("catalog-search").fill(materialCode);
  const materialRow = accountant.locator(
    `[data-testid="material-row"][data-material-code="${materialCode}"]`,
  );
  await expect(materialRow).toBeVisible();
  await expect(materialRow).toHaveAttribute("data-item-id", materialId);

  const editedName = `${materialName} sửa`;
  await materialRow.click();
  await accountant.getByRole("button", { name: "Sửa" }).click();
  await accountant.locator('[data-testid="edit-material"] input[name="name"]').fill(editedName);
  const [updatedMaterial] = await Promise.all([
    accountant.waitForResponse(
      (response) =>
        response.url().endsWith(`/api/catalog/materials/${materialId}`) &&
        response.request().method() === "PATCH",
    ),
    accountant.getByTestId("save-material").click(),
  ]);
  expect(updatedMaterial.status()).toBe(200);
  await expect(
    accountant.locator('[data-testid="edit-material"] input[name="name"]'),
  ).toHaveValue(editedName);
  await expect(accountant.locator('[data-testid="change-log-row"]')).toHaveCount(1);
  const materialLog = accountant.locator('[data-testid="change-log-row"]').first();
  await expect(materialLog).toContainText(ACCOUNTANT_NAME);
  await expect(materialLog.locator("code")).toHaveText("name");
  await expect(materialLog).toContainText(materialName);
  await expect(materialLog).toContainText(editedName);
  console.log(`material edit: ${updatedMaterial.status()} ${await materialLog.innerText()}`);

  const directorContext = await browser.newContext();
  const director = await directorContext.newPage();
  await signInAndChangePassword(director, DIRECTOR_PHONE);
  await director.goto("/catalog");
  await expect(director.getByTestId("open-create-partner")).toBeVisible();
  await director.getByTestId("catalog-tab-material").click();
  await expect(director.getByTestId("open-create-material")).toHaveCount(0);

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
    `director: material create ${directorMaterial.status} with no create control, because the material action belongs to the accountant`,
  );

  await resetFixture(request);
  await accountantContext.close();
  await directorContext.close();
});
