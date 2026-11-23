import { mkdirSync } from "node:fs";
import path from "node:path";

import { establishSession, expect, resetFixture, test, type Page } from "./fixture.ts";

const DIRECTOR = "0901000003";
const WAREHOUSE = "0901000001";

let seedSerial = 0;

const RUN_DIR = process.env.INVENTORY_EVIDENCE_DIR
  ? path.resolve(process.env.INVENTORY_EVIDENCE_DIR)
  : path.resolve(import.meta.dirname, "../../.audit/evidence/inventory");

type Reply = Record<string, unknown> & { status: number; error?: string };

async function api(page: Page, method: string, url: string, data?: unknown): Promise<Reply> {
  const response = await page.request.fetch(url, {
    method,
    ...(data === undefined ? {} : { data }),
  });
  const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  return { status: response.status(), ...body };
}

function must<T>(value: T | undefined, label = "value"): T {
  if (value === undefined) throw new Error(`missing ${label}`);
  return value;
}

async function receiveStock(
  page: Page,
  input: {
    stamp: number;
    materialName: string;
    group: "film" | "chemical";
    kind?: "resin";
    unit: "meter" | "kg";
    quantity: number;
    unitPrice: number;
  },
): Promise<{ materialId: string; materialName: string }> {
  seedSerial += 1;
  const supplier = await api(page, "POST", "/api/catalog/partners", {
    name: `NCC kho ${input.stamp}-${String(seedSerial)}`,
    roles: ["supplier"],
    supplierKind: "material",
    supplierPaymentMode: "credit",
  });
  expect(supplier.status).toBe(201);
  const supplierId = must(supplier.partner as { id: string } | undefined, "supplier").id;

  const material = await api(page, "POST", "/api/catalog/materials", {
    name: input.materialName,
    group: input.group,
    ...(input.kind === undefined ? {} : { kind: input.kind }),
    unit: input.unit,
  });
  expect(material.status).toBe(201);
  const materialId = must(material.material as { id: string } | undefined, "material").id;

  const purchase = await api(page, "POST", "/api/purchase/orders", {
    origin: "stock",
    supplierId,
    lines: [
      {
        kind: input.group === "film" ? "plain_film" : "accessory",
        materialId,
        quantity: input.quantity,
        unitPrice: input.unitPrice,
      },
    ],
  });
  expect(purchase.status).toBe(201);
  const purchaseId = must(purchase.order as { id: string } | undefined, "purchase").id;

  const detail = await api(page, "GET", `/api/purchase/orders/${purchaseId}`);
  expect(detail.status).toBe(200);
  const lineId = must(
    (detail.order as { lines: { id: string }[] }).lines[0]?.id,
    "purchase line",
  );
  const receipt = await api(page, "POST", `/api/purchase/orders/${purchaseId}/receipts`, {
    lines: [{ lineId, quantity: input.quantity }],
  });
  expect(receipt.status).toBe(201);

  return { materialId, materialName: input.materialName };
}

test.beforeAll(() => {
  mkdirSync(RUN_DIR, { recursive: true });
});

test("I1-I3 balance, stock card, and direct count", async ({ page }) => {
  await resetFixture(page.request);
  await establishSession(page, DIRECTOR);
  const stamp = Date.now();
  const film = await receiveStock(page, {
    stamp,
    materialName: `Màng kiểm thẻ ${stamp}`,
    group: "film",
    unit: "meter",
    quantity: 100,
    unitPrice: 50_000,
  });
  const resin = await receiveStock(page, {
    stamp,
    materialName: `Hạt nhựa ${stamp}`,
    group: "chemical",
    kind: "resin",
    unit: "kg",
    quantity: 40,
    unitPrice: 30_000,
  });

  await page.goto("/inventory");
  await expect(page.getByTestId("inventory-page")).toBeVisible();
  await expect(page.getByTestId("inventory-tab-material")).toHaveAttribute("aria-selected", "true");

  const filmRow = page.getByTestId(`inventory-row-${film.materialId}`);
  await expect(filmRow).toBeVisible();
  await expect(filmRow).toContainText(film.materialName);
  await expect(filmRow).toContainText("100");
  await expect(filmRow).toContainText("Đủ hàng");

  await page.getByTestId("inventory-search").fill(film.materialName);
  await expect(filmRow).toBeVisible();
  await page.getByTestId("inventory-search").fill(`khong-co-${stamp}`);
  await expect(page.getByTestId("inventory-table")).toContainText("Chưa có dữ liệu");
  await page.getByTestId("inventory-search").fill("");
  await expect(filmRow).toBeVisible();

  await filmRow.click();
  const drawer = page.getByRole("dialog");
  await expect(drawer).toBeVisible();
  await expect(drawer).toContainText(film.materialName);
  const cardTable = page.getByTestId("inventory-card-table");
  await expect(cardTable).toContainText("Nhập hàng");
  await expect(cardTable).toContainText("+100");
  await expect(cardTable).toContainText("100");

  await page.getByTestId("inventory-adjust-open").click();
  await page.getByTestId("inventory-adjust-input").fill("95");
  await page.getByTestId("inventory-adjust-note").fill("Kiểm kê cuối ngày");
  await page.getByTestId("inventory-adjust-save").click();
  await expect(page.getByTestId("inventory-adjust-success")).toBeVisible();
  await expect(cardTable).toContainText("Điều chỉnh");
  await expect(cardTable).toContainText("-5");
  await expect(cardTable).toContainText("95");
  await page.getByRole("button", { name: "Đóng" }).click();
  await expect(drawer).toHaveCount(0);
  await expect(filmRow).toContainText("95");

  await filmRow.click();
  await page.getByTestId("inventory-adjust-open").click();
  await page.getByTestId("inventory-adjust-input").fill("95");
  await page.getByTestId("inventory-adjust-save").click();
  await expect(page.getByTestId("inventory-card-error")).toContainText(
    "Số thực tế trùng với số sổ sách",
  );
  await page.getByTestId("inventory-adjust-cancel").click();
  await page.getByRole("button", { name: "Đóng" }).click();

  await page.getByTestId("inventory-tab-blowing_machine").click();
  const resinRow = page.getByTestId(`inventory-row-${resin.materialId}`);
  await expect(resinRow).toBeVisible();
  await expect(resinRow).toContainText("40");
  await expect(resinRow).toContainText("Đủ hàng");

  await page.getByTestId("inventory-tab-pouch_ngcs").click();
  await expect(page.getByTestId("inventory-table")).toContainText("Chưa có dữ liệu");

  await page.getByTestId("inventory-tab-material").click();
  await expect(filmRow).toBeVisible();
  await page.screenshot({ path: path.join(RUN_DIR, "inventory-desktop.png") });
});

test("I-access the warehouse role is refused", async ({ page }) => {
  await resetFixture(page.request);
  await establishSession(page, WAREHOUSE);
  await page.goto("/inventory");
  await expect(page.getByTestId("screen-refusal")).toBeVisible();
  await expect(page.getByTestId("screen-refusal-message")).toBeVisible();
  await expect(page.getByTestId("inventory-page")).toHaveCount(0);
});
