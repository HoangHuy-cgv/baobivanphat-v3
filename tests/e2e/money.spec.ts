import { establishSession, expect, expectViewportFit, resetFixture, test } from "./fixture.ts";

const WAREHOUSE = "0901000001";
const ACCOUNTANT = "0901000002";
const DIRECTOR = "0901000003";
const SALES = "0901000004";

const RECEIVE_COLUMNS = ["Ngày", "Đối tác", "Phân loại", "Số tiền", "Tài khoản", "Trạng thái"];
const PAY_COLUMNS = ["Ngày", "Đối tượng / Nội dung", "Phân loại", "Số tiền", "Tài khoản", "Trạng thái"];
const BLOWING_COLUMNS = ["Ngày", "Loại", "Phân loại", "Số tiền", "Tài khoản", "Nội dung"];

test("director opens Tài chính on Phải thu and can read every tab", async ({ page, request }) => {
  await resetFixture(request);
  await establishSession(page, DIRECTOR);
  await page.goto("/money");

  await expect(page.getByRole("tab", { name: "Phải thu" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByTestId("money-total-receivable")).toHaveAttribute("aria-label", /Tổng phải thu/);
  await expect(page.getByRole("group", { name: "Khoảng thời gian" }).getByRole("button", { name: "Tất cả" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("money-tab-receive")).toBeVisible();
  await expect(page.getByTestId("money-tab-pay")).toBeVisible();
  await expect(page.getByTestId("money-tab-blowing")).toBeVisible();
  await expectViewportFit(page);
  await page.screenshot({ path: "test-results/evidence/money-receivable.png", fullPage: true });

  await page.getByTestId("money-tab-receive").click();
  for (const name of RECEIVE_COLUMNS) {
    await expect(page.getByRole("columnheader", { name, exact: true })).toBeVisible();
  }

  await page.getByTestId("money-tab-pay").click();
  for (const name of PAY_COLUMNS) {
    await expect(page.getByRole("columnheader", { name, exact: true })).toBeVisible();
  }

  await page.getByTestId("money-tab-blowing").click();
  for (const name of BLOWING_COLUMNS) {
    await expect(page.getByRole("columnheader", { name, exact: true })).toBeVisible();
  }
  await expect(page.getByText("Doanh thu", { exact: false })).toBeVisible();
  await expect(page.getByText("Chi phí", { exact: false })).toBeVisible();
  await expect(page.getByText("Kết quả tháng", { exact: false })).toBeVisible();
  await expect(page.getByText("Quỹ Máy thổi", { exact: false })).toBeVisible();
  await page.screenshot({ path: "test-results/evidence/money-blowing.png", fullPage: true });
});

test("a draft link opens Phiếu thu, and a receipt offers the three categories the rules own", async ({
  page,
  request,
}) => {
  await resetFixture(request);
  await establishSession(page, DIRECTOR);
  await page.goto("/money?status=draft");

  await expect(page.getByTestId("money-tab-receive")).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("button", { name: "Nháp", exact: true })).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("button", { name: "Lập phiếu thu", exact: true }).click();
  const drawer = page.getByRole("dialog");
  const category = drawer.getByTestId("money-receive-category");
  await expect(category.getByRole("button")).toHaveText(["Thu khách", "Bán phế liệu", "Thu khác"]);
  await expect(category.getByRole("button", { name: "Thu khách", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(drawer.getByTestId("money-receive-partner")).toBeVisible();
  await page.screenshot({ path: "test-results/evidence/money-receive-draft.png", fullPage: true });

  await category.getByRole("button", { name: "Bán phế liệu", exact: true }).click();
  await expect(category.getByRole("button", { name: "Bán phế liệu", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(drawer.getByTestId("money-receive-partner")).toHaveCount(0);
  await drawer.getByTestId("money-receive-amount").fill("250000");
  await drawer.getByRole("button", { name: "Lập phiếu thu", exact: true }).click();
  await expect(page.getByText("Bán phế liệu", { exact: true }).first()).toBeVisible();

  await page.goto("/money?status=draft");
  await page.getByTestId("money-open-receive").click();
  const next = page.getByRole("dialog");
  await next.getByTestId("money-receive-category").getByRole("button", { name: "Thu khác", exact: true }).click();
  await expect(next.getByTestId("money-receive-partner")).toBeVisible();
  await expect(next.getByTestId("money-receive-partner").locator("option").first()).toHaveText(
    "Không chọn đối tác",
  );
  await page.screenshot({ path: "test-results/evidence/money-receive-categories.png", fullPage: true });
});

test("sales and warehouse are refused, and the accountant sees the four tabs", async ({ browser, request }) => {
  await resetFixture(request);

  for (const phone of [SALES, WAREHOUSE]) {
    const context = await browser.newContext();
    const page = await context.newPage();
    await establishSession(page, phone);
    await page.goto("/money");
    await expect(page.getByTestId("screen-refusal")).toBeVisible();
    await expect(page.getByTestId("money-tab-receivable")).toHaveCount(0);
    await expect(page.getByTestId("money-tab-receive")).toHaveCount(0);
    await expect(page.getByTestId("money-tab-pay")).toHaveCount(0);
    await expect(page.getByTestId("money-tab-blowing")).toHaveCount(0);
    await context.close();
  }

  const context = await browser.newContext();
  const page = await context.newPage();
  await establishSession(page, ACCOUNTANT);
  await page.goto("/money");
  await expect(page.getByTestId("money-tab-receivable")).toBeVisible();
  await expect(page.getByTestId("money-tab-receive")).toBeVisible();
  await expect(page.getByTestId("money-tab-pay")).toBeVisible();
  await expect(page.getByTestId("money-tab-blowing")).toBeVisible();
  await page.screenshot({ path: "test-results/evidence/money-accountant.png", fullPage: true });
  await context.close();
});
