import { expect, test } from "@playwright/test";

import { LABEL } from "../../src/modules/access/views/labels.ts";
import { FIXTURE, resetFixture } from "./fixture.ts";

const SIGN_IN_ROUTE = "**/api/auth/sign-in/phone-number";

async function submitSignIn(page: import("@playwright/test").Page, password: string): Promise<number> {
  await page.locator("#password").fill(password);
  const [response] = await Promise.all([
    page.waitForResponse((candidate) => candidate.url().includes("/api/auth/sign-in/phone-number")),
    page.locator('button[type="submit"]').click(),
  ]);
  return response.status();
}

test("A1 lockout: the sign-in page refuses the correct password after five wrong ones", async ({ page, request }) => {
  await resetFixture(request);

  await page.goto("/sign-in");
  await expect(page.locator("#phoneNumber")).toBeVisible();
  await page.locator("#phoneNumber").fill(FIXTURE.phone);

  const alert = page.getByRole("alert");
  for (let attempt = 1; attempt <= 5; attempt += 1) {
    expect(await submitSignIn(page, `sai-mat-khau-${attempt}`)).toBe(401);
    await expect(alert).toHaveText(LABEL.wrong_credentials);
  }

  expect(await submitSignIn(page, FIXTURE.password)).toBe(423);
  await expect(alert).toHaveText(LABEL.account_locked);
  expect(new URL(page.url()).pathname).toBe("/sign-in");
});
