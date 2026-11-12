import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const LIMIT = 400;
const EXTENSIONS = new Set([".ts", ".tsx", ".mjs", ".js"]);
const SKIP = new Set(["node_modules", ".git", ".cloudflare", ".audit", "test-results", "dist"]);
const TEST_FILE = /\.test\.(ts|tsx|mjs|js)$/;

// #SIZE_CEILING: existing legacy files above 400 lines cannot grow; once refactored <= 400 lines, remove them here.
const GRANDFATHERED = new Map([
  ["src/modules/sales/service/quotations.ts", 986],
  ["src/modules/money/service/vouchers.ts", 948],
  ["src/modules/sales/views/QuotationFormDrawer.tsx", 755],
  ["src/modules/sales/views/QuotationFrame.tsx", 696],
  ["src/modules/catalog/service/products.ts", 689],
  ["src/modules/sales/views/OrderEdit.tsx", 674],
  ["src/modules/sales/views/SalesFrame.tsx", 673],
  ["src/modules/sales/service/orders.ts", 633],
  ["src/modules/sales/service/update.ts", 562],
  ["src/modules/sales/views/quotation-frame.ts", 549],
  ["src/modules/sales/views/frame.ts", 539],
  ["src/modules/catalog/model/product.ts", 525],
  ["src/modules/sales/model/order.ts", 522],
  ["src/modules/sales/views/OrderWorkspacePanel.tsx", 446],
]);

function walk(dir, found = []) {
  const full = path.join(root, dir);
  let entries;
  try {
    entries = readdirSync(full);
  } catch {
    return found;
  }
  for (const name of entries) {
    if (SKIP.has(name)) continue;
    const child = path.join(full, name);
    const stat = statSync(child);
    if (stat.isDirectory()) {
      walk(path.join(dir, name), found);
    } else if (EXTENSIONS.has(path.extname(name)) && !TEST_FILE.test(name)) {
      found.push(path.join(dir, name).replaceAll("\\", "/"));
    }
  }
  return found;
}

const scopes = ["app", "api", "scripts", "src/modules"];
const files = scopes.flatMap((scope) => walk(scope));
const seen = new Set(files);
const failures = [];

for (const file of files) {
  const lines = readFileSync(path.join(root, file), "utf8").split("\n").length;
  const ceiling = GRANDFATHERED.get(file);
  if (ceiling !== undefined) {
    if (lines > ceiling) {
      failures.push(
        `${file}: ${lines} lines exceeds grandfathered ceiling (${ceiling}). Split new code into a separate file.`,
      );
    } else if (lines <= LIMIT) {
      failures.push(
        `${file}: dropped to ${lines} <= ${LIMIT} lines. Remove it from GRANDFATHERED in scripts/check-size.mjs.`,
      );
    }
  } else if (lines > LIMIT) {
    failures.push(`${file}: ${lines} lines (limit ${LIMIT}). Move excess into a smaller file or module.`);
  }
}

for (const file of GRANDFATHERED.keys()) {
  if (!seen.has(file)) {
    failures.push(`${file}: no longer exists; remove it from GRANDFATHERED in scripts/check-size.mjs.`);
  }
}

if (failures.length > 0) {
  console.error("Size check failed:\n" + failures.map((f) => `- ${f}`).join("\n"));
  process.exit(1);
}

console.log(
  `All ${files.length} production files respect size ceilings (${GRANDFATHERED.size} grandfathered in src/modules).`,
);
