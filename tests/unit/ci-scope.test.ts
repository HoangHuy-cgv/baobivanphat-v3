import { describe, expect, it } from "vitest";
import {
  classifyBrowserScope,
  FULL_MATRIX,
  TARGETED_MATRIX,
} from "../../scripts/ci-scope.mjs";
import { browserShardFailures } from "../../scripts/cloudflare/deploy-gate.mjs";
import { buildPrBody, detectUiChange } from "../../scripts/pr-open.mjs";
import { checkEvidence } from "../../scripts/check-pr-evidence.mjs";

describe("ci-scope", () => {
  it("targets single-module view changes and matching e2e specs", () => {
    const result = classifyBrowserScope([
      "src/modules/sales/views/SalesFrame.tsx",
      "src/modules/sales/views/OrderEdit.tsx",
      "src/modules/sales/views/sales.css",
      "tests/e2e/quotations.spec.ts",
    ]);
    expect(result.mode).toBe("targeted");
    expect(result.matrix).toEqual(TARGETED_MATRIX);
    expect(result.specs).toEqual([
      "tests/e2e/quotations.spec.ts",
      "tests/e2e/sales-edit-history.spec.ts",
      "tests/e2e/sales.spec.ts",
      "tests/e2e/tool-charge.spec.ts",
    ]);
  });

  it("ignores docs alongside a single-module view change", () => {
    const result = classifyBrowserScope([
      "src/modules/inventory/views/InventoryPage.tsx",
      "docs/business/inventory.md",
    ]);
    expect(result.mode).toBe("targeted");
    expect(result.specs).toEqual(["tests/e2e/inventory.spec.ts"]);
  });

  it("falls back to full 3-shard matrix across multiple modules", () => {
    const result = classifyBrowserScope([
      "src/modules/sales/views/SalesFrame.tsx",
      "src/modules/purchase/views/PurchasePage.tsx",
    ]);
    expect(result.mode).toBe("full");
    expect(result.matrix).toEqual(FULL_MATRIX);
    expect(result.specs).toEqual([]);
  });

  it("targets platform print view changes to print specs on one shard", () => {
    const result = classifyBrowserScope([
      "src/modules/platform/views/print/OrderPrint.tsx",
      "src/modules/platform/views/print/typst-template.ts",
    ]);
    expect(result.mode).toBe("targeted");
    expect(result.matrix).toEqual(TARGETED_MATRIX);
    expect(result.specs).toEqual([
      "tests/e2e/order-pdf-polish-proof.spec.ts",
      "tests/e2e/pdf-download.spec.ts",
      "tests/e2e/print-sheets.spec.ts",
    ]);
    expect(
      classifyBrowserScope([
        "src/modules/platform/views/print/OrderPrint.tsx",
        "src/modules/sales/views/SalesFrame.tsx",
      ]).mode,
    ).toBe("full");
  });

  it("falls back to full 3-shard matrix for shared platform views or non-view code", () => {
    expect(
      classifyBrowserScope(["src/modules/platform/views/Shell.tsx"]).mode,
    ).toBe("full");
    expect(
      classifyBrowserScope(["src/modules/sales/domain/pricing.ts"]).mode,
    ).toBe("full");
    expect(classifyBrowserScope(["api/routes/sales.ts"]).mode).toBe("full");
    expect(classifyBrowserScope(["drizzle/0010_add_col.sql"]).mode).toBe(
      "full",
    );
  });

  it("produces targeted single-shard check name accepted by deploy-gate", () => {
    expect(
      browserShardFailures([
        {
          name: "browser (1, 1)",
          conclusion: "success",
          started_at: "2026-12-06T00:00:00Z",
        },
      ]),
    ).toEqual([]);
    expect(
      browserShardFailures([
        {
          name: "browser (1, 1)",
          conclusion: "failure",
          started_at: "2026-12-06T00:00:00Z",
        },
      ]),
    ).toEqual(["browser"]);
  });
});

describe("pr-open helpers", () => {
  it("detects UI changes matching check.yml", () => {
    expect(detectUiChange(["src/modules/sales/views/SalesFrame.tsx"])).toBe(
      true,
    );
    expect(
      detectUiChange(["scripts/ci-scope.mjs", "tests/unit/ci-scope.test.ts"]),
    ).toBe(false);
  });

  it("builds a UI PR body that passes checkEvidence using a tracked test path", () => {
    const body = buildPrBody({
      type: "bug-fix",
      doneCheck: "Dòng trục in hiển thị đủ số lượng và đơn giá",
      evidence: "pnpm check:fast + tests/e2e/quotations.spec.ts",
      repro: "Trước sửa chỉ hiện gạch ngang ở cột số lượng và đơn giá",
      after: "Sau sửa hiện đủ 2 trục và 2.500.000 đ",
      beforeAfter: "Trước: ảnh lỗi Sếp gửi / Sau: ảnh chụp dòng trục in mới",
      ui: true,
    });
    expect(checkEvidence(body, { ui: true, root: process.cwd() })).toEqual([]);
  });

  it("builds a non-UI PR body that passes checkEvidence", () => {
    const body = buildPrBody({
      type: "ci",
      doneCheck:
        "Targeted single-module UI E2E chạy 1 shard và pass deploy-gate",
      evidence: "pnpm check:fast + tests/unit/ci-scope.test.ts",
      ui: false,
    });
    expect(checkEvidence(body, { ui: false, root: process.cwd() })).toEqual([]);
  });
});
