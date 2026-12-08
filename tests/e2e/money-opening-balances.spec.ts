import { readFile } from "node:fs/promises";

import { establishSession, expect, resetFixture, test } from "./fixture.ts";

const ACCOUNTANT = "0901000002";

const tableMoney = (value: number) =>
  new Intl.NumberFormat("vi-VN").format(value);

test(
  "accountant sets the cash opening balance and it persists across reload",
  { tag: ["@Y10"] },
  async ({ page, request }) => {
    await resetFixture(request);
    await establishSession(page, ACCOUNTANT);

    await page.goto("/money?tab=accounts");
    await expect(page.getByTestId("money-accounts-table")).toBeVisible();
    for (const name of [
      "Tài khoản",
      "Số giao dịch",
      "Phiếu thu",
      "Phiếu chi",
      "Số dư đầu kỳ",
      "Số dư",
    ]) {
      await expect(
        page.getByRole("columnheader", { name, exact: true }),
      ).toBeVisible();
    }

    const boardReply = await page.request.get("/api/money/board");
    expect(boardReply.status()).toBe(200);
    const board = (await boardReply.json()) as {
      accounts: {
        items: {
          account: string;
          openingBalance: number;
          inTotal: number;
          outTotal: number;
          balance: number;
        }[];
      };
    };
    const cash = board.accounts.items.find((item) => item.account === "cash");
    expect(cash).toBeDefined();
    const opening = 1500000;
    const expectedBalance =
      opening + (cash?.inTotal ?? 0) - (cash?.outTotal ?? 0);

    await page.locator('tr[data-account="cash"]').click();
    await page.getByTestId("money-opening-amount-cash").fill(String(opening));
    await expect(page.getByTestId("money-opening-amount-cash")).toHaveValue(
      tableMoney(opening),
    );
    await page
      .getByTestId("money-opening-reason-cash")
      .fill("Số dư đầu kỳ E2E");
    await page.getByTestId("money-opening-save-cash").click();
    await expect(page.getByTestId("money-opening-value-cash")).toContainText(
      tableMoney(opening),
    );

    await page.goto("/money?tab=accounts");
    await page.locator('tr[data-account="cash"]').click();
    await expect(page.getByTestId("money-opening-value-cash")).toContainText(
      tableMoney(opening),
    );
    await expect(page.locator('tr[data-account="cash"]')).toContainText(
      tableMoney(expectedBalance),
    );

    const reread = await page.request.get("/api/money/board");
    expect(reread.status()).toBe(200);
    const stored = (await reread.json()) as typeof board;
    expect(
      stored.accounts.items.find((item) => item.account === "cash"),
    ).toMatchObject({
      openingBalance: opening,
      balance: expectedBalance,
    });

    const downloadPromise = page.waitForEvent("download");
    await page.getByTestId("export-accounts-csv").click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/\.csv$/);
    const file = await download.path();
    expect(file).toBeTruthy();
    const raw = await readFile(file as string, "utf8");
    expect(raw.charCodeAt(0)).toBe(0xfeff);
    expect(raw).toContain("Số dư đầu kỳ");
  },
);
