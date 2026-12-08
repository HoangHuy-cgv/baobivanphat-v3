import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const MODULE_E2E_SPECS = {
  access: [
    "tests/e2e/first-sign-in.spec.ts",
    "tests/e2e/sign-in-lockout.spec.ts",
  ],
  cash: ["tests/e2e/money.spec.ts", "tests/e2e/money-opening-balances.spec.ts"],
  catalog: [
    "tests/e2e/catalog-screen-access.spec.ts",
    "tests/e2e/employee-master.spec.ts",
    "tests/e2e/material-master.spec.ts",
    "tests/e2e/partner-authority.spec.ts",
    "tests/e2e/partner-master.spec.ts",
    "tests/e2e/print-tool-master.spec.ts",
    "tests/e2e/product-bom.spec.ts",
    "tests/e2e/product-master.spec.ts",
  ],
  inventory: ["tests/e2e/inventory.spec.ts"],
  money: [
    "tests/e2e/money.spec.ts",
    "tests/e2e/money-opening-balances.spec.ts",
  ],
  production: [
    "tests/e2e/production-board.spec.ts",
    "tests/e2e/blowing-month-close.spec.ts",
  ],
  purchase: [
    "tests/e2e/purchase.spec.ts",
    "tests/e2e/purchase-drawer-money.spec.ts",
    "tests/e2e/purchase-tui-ngcs-guard.spec.ts",
    "tests/e2e/purchase-validation.spec.ts",
  ],
  sales: [
    "tests/e2e/sales.spec.ts",
    "tests/e2e/quotations.spec.ts",
    "tests/e2e/sales-edit-history.spec.ts",
    "tests/e2e/tool-charge.spec.ts",
  ],
  supply: ["tests/e2e/delivery.spec.ts", "tests/e2e/film-trades.spec.ts"],
};

export const PRINT_E2E_SPECS = [
  "tests/e2e/order-pdf-polish-proof.spec.ts",
  "tests/e2e/pdf-download.spec.ts",
  "tests/e2e/print-sheets.spec.ts",
];

export const FULL_MATRIX = { shardIndex: [1, 2, 3], shardTotal: [3] };
export const TARGETED_MATRIX = { shardIndex: [1], shardTotal: [1] };

const PRINT_VIEW_PATTERN = /^src\/modules\/platform\/views\/print\/.+$/;
const VIEW_PATTERN = /^src\/modules\/([^/]+)\/views\/.+$/;
const E2E_SPEC_PATTERN = /^tests\/e2e\/[^/]+\.spec\.ts$/;
const DOC_PATTERN = /^(?:docs\/|.*\.md$)/;

export function classifyBrowserScope(changedFiles) {
  const files = changedFiles.map((file) => file.trim()).filter(Boolean);
  if (files.length === 0) {
    return { mode: "full", matrix: FULL_MATRIX, specs: [] };
  }

  const modules = new Set();
  const specs = new Set();
  let hasRuntimeTarget = false;

  for (const file of files) {
    if (DOC_PATTERN.test(file)) {
      continue;
    }
    if (PRINT_VIEW_PATTERN.test(file)) {
      modules.add("platform:print");
      if (modules.size > 1) {
        return { mode: "full", matrix: FULL_MATRIX, specs: [] };
      }
      for (const spec of PRINT_E2E_SPECS) specs.add(spec);
      hasRuntimeTarget = true;
      continue;
    }
    const viewMatch = VIEW_PATTERN.exec(file);
    if (viewMatch) {
      const mod = viewMatch[1];
      const mapped = MODULE_E2E_SPECS[mod];
      if (!mapped) {
        return { mode: "full", matrix: FULL_MATRIX, specs: [] };
      }
      modules.add(mod);
      if (modules.size > 1) {
        return { mode: "full", matrix: FULL_MATRIX, specs: [] };
      }
      for (const spec of mapped) specs.add(spec);
      hasRuntimeTarget = true;
      continue;
    }
    if (E2E_SPEC_PATTERN.test(file)) {
      specs.add(file);
      hasRuntimeTarget = true;
      continue;
    }
    return { mode: "full", matrix: FULL_MATRIX, specs: [] };
  }

  const orderedSpecs = [...specs].sort();
  if (
    !hasRuntimeTarget ||
    orderedSpecs.length === 0 ||
    orderedSpecs.length > 8
  ) {
    return { mode: "full", matrix: FULL_MATRIX, specs: [] };
  }
  return { mode: "targeted", matrix: TARGETED_MATRIX, specs: orderedSpecs };
}

function main() {
  const args = process.argv.slice(2);
  const files =
    args.length > 0
      ? args
      : readFileSync(0, "utf8")
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter(Boolean);
  const result = classifyBrowserScope(files);
  process.stdout.write(`browser-mode=${result.mode}\n`);
  process.stdout.write(`browser-matrix=${JSON.stringify(result.matrix)}\n`);
  process.stdout.write(`browser-specs=${result.specs.join(" ")}\n`);
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  main();
}
