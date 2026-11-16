import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { afterAll, describe, expect, it } from "vitest";

const gateScript = fileURLToPath(new URL("../../scripts/check-e2e-scope.mjs", import.meta.url));
const scopeScript = fileURLToPath(new URL("../../scripts/e2e-scope.mjs", import.meta.url));

interface ScopeResult {
  mode: string;
  specs: string[];
  reasons: string[];
}

interface ScopeModule {
  closure: (name: string, root?: string) => string[];
  resolve: (paths: string[], options?: { root?: string }) => ScopeResult;
}

const fixtures: string[] = [];

function write(root: string, relative: string, contents: string) {
  const full = path.join(root, relative);
  mkdirSync(path.dirname(full), { recursive: true });
  writeFileSync(full, contents);
}

function writeScopeTable(root: string, partnerSpecs: string, extraRows: string[] = []) {
  write(
    root,
    "docs/tech/e2e-scope.tsv",
    [
      `src/modules/catalog/views/partner/\tcatalog-partners.md\t${partnerSpecs}`,
      ...extraRows,
      "src/modules/catalog/\t-\tpartner-master.spec.ts",
      "src/modules/platform/\t-\tpartner-master.spec.ts",
      "docs/\t-\tNONE",
      "tests/unit/\t-\tNONE",
      "",
    ].join("\n"),
  );
}

function buildFixture(): string {
  const root = mkdtempSync(path.join(os.tmpdir(), "e2e-scope-"));
  fixtures.push(root);
  write(
    root,
    "src/modules/platform/manifest.ts",
    'export const manifest = { name: "platform", depends: [], ownedTables: [], docPath: "docs/business/glossary.md" } as const;\n',
  );
  write(
    root,
    "src/modules/catalog/manifest.ts",
    'export const manifest = { name: "catalog", depends: ["platform"], ownedTables: [], docPath: "docs/business/catalog.md" } as const;\n',
  );
  write(root, "src/modules/catalog/entry.tsx", 'export const routes = [{ path: "catalog", Component: CatalogPage }];\n');
  write(root, "src/modules/catalog/views/partner/Page.tsx", "export const Page = () => null;\n");
  write(root, "tests/e2e/partner-master.spec.ts", "export {};\n");
  write(root, "tests/unit/keep.ts", "export {};\n");
  write(
    root,
    "docs/features/README.md",
    [
      "# Feature map",
      "",
      "| Feature | Entry route (user POV) | Recipe | Specs | Drive |",
      "| :--- | :--- | :--- | :--- | :--- |",
      "| Partner master | `/catalog` | [catalog-partners.md](./catalog-partners.md) | `partner-master.spec.ts` | `pnpm test:e2e tests/e2e/partner-master.spec.ts` |",
      "",
    ].join("\n"),
  );
  write(
    root,
    "docs/features/catalog-partners.md",
    "# Partner master\n\nRun `pnpm test:e2e tests/e2e/partner-master.spec.ts`.\n",
  );
  writeScopeTable(root, "partner-master.spec.ts");
  return root;
}

function writeComposition(root: string) {
  write(
    root,
    "src/modules/catalog/entry.tsx",
    'import CatalogPage from "./views/CatalogPage.tsx";\n\nexport const routes = [{ path: "catalog", Component: CatalogPage }];\n',
  );
  write(
    root,
    "src/modules/catalog/views/CatalogPage.tsx",
    [
      'import { PartnerPage } from "./partner/Page.tsx";',
      'import { PartnerToolbar } from "./partner/Toolbar.tsx";',
      "",
      "export default function CatalogPage() {",
      "  return (",
      "    <>",
      "      <PartnerToolbar />",
      "      <PartnerPage />",
      "    </>",
      "  );",
      "}",
      "",
    ].join("\n"),
  );
  write(
    root,
    "src/modules/catalog/views/partner/Page.tsx",
    'import { PartnerForm } from "./Form.tsx";\n\nexport function PartnerPage() {\n  return <PartnerForm />;\n}\n',
  );
  write(root, "src/modules/catalog/views/partner/Toolbar.tsx", "export function PartnerToolbar() {\n  return null;\n}\n");
  write(root, "src/modules/catalog/views/partner/Form.tsx", "export function PartnerForm() {\n  return null;\n}\n");
}

function runGate(root: string) {
  return spawnSync(process.execPath, [gateScript, root], { encoding: "utf8" });
}

async function loadScope(): Promise<ScopeModule> {
  return (await import(pathToFileURL(scopeScript).href)) as ScopeModule;
}

afterAll(() => {
  for (const root of fixtures) rmSync(root, { recursive: true, force: true });
});

describe("e2e scope resolution", () => {
  it("selects a screen's own specs", async () => {
    const root = buildFixture();
    const scope = await loadScope();
    const result = scope.resolve(["src/modules/catalog/views/partner/Form.tsx"], { root });
    expect(result.mode).toBe("specs");
    expect(result.specs).toEqual(["partner-master.spec.ts"]);
  });

  it("selects the module closure for a module-level file", async () => {
    const root = buildFixture();
    const scope = await loadScope();
    expect(scope.closure("catalog", root)).toEqual(["partner-master.spec.ts"]);
    expect(scope.closure("platform", root)).toEqual(["partner-master.spec.ts"]);
    const result = scope.resolve(["src/modules/catalog/views/CatalogToolbar.tsx"], { root });
    expect(result.mode).toBe("specs");
    expect(result.specs).toEqual(["partner-master.spec.ts"]);
  });

  it("runs the full suite for an unknown path", async () => {
    const root = buildFixture();
    const scope = await loadScope();
    const result = scope.resolve(["lib/notes.ts"], { root });
    expect(result.mode).toBe("full");
    expect(result.specs).toEqual([]);
  });

  it("runs nothing for a docs path", async () => {
    const root = buildFixture();
    const scope = await loadScope();
    const result = scope.resolve(["docs/business/flow.md"], { root });
    expect(result.mode).toBe("none");
    expect(result.specs).toEqual([]);
  });

  it("selects a spec path itself", async () => {
    const root = buildFixture();
    const scope = await loadScope();
    const result = scope.resolve(["tests/e2e/partner-master.spec.ts"], { root });
    expect(result.mode).toBe("specs");
    expect(result.specs).toEqual(["partner-master.spec.ts"]);
  });

  it("selects an exact file row over its screen directory", async () => {
    const root = buildFixture();
    write(root, "src/modules/catalog/views/partner/Form.tsx", "export const PartnerForm = () => null;\n");
    writeScopeTable(root, "partner-master.spec.ts", ["src/modules/catalog/views/partner/Form.tsx\t-\tNONE"]);
    const scope = await loadScope();
    const result = scope.resolve(["src/modules/catalog/views/partner/Form.tsx"], { root });
    expect(result.mode).toBe("none");
    expect(result.specs).toEqual([]);
  });
});

describe("e2e scope gate", () => {
  it("passes a table that covers every screen, module, and spec", () => {
    const root = buildFixture();
    const result = runGate(root);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("e2e scope: 5 rows cover 1 specs over 1 screens");
  });

  it("fails on a screen directory with no row", () => {
    const root = buildFixture();
    write(root, "src/modules/catalog/views/employee/Page.tsx", "export const Page = () => null;\n");
    const result = runGate(root);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("src/modules/catalog/views/employee/: screen has no scope row");
  });

  it("fails on a spec that no row names", () => {
    const root = buildFixture();
    write(root, "tests/e2e/orphan.spec.ts", "export {};\n");
    const result = runGate(root);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("tests/e2e/orphan.spec.ts: no scope row names this spec");
  });

  it("fails when a screen row drops a spec its feature file names", () => {
    const root = buildFixture();
    write(root, "tests/e2e/partner-authority.spec.ts", "export {};\n");
    write(
      root,
      "docs/features/catalog-partners.md",
      "# Partner master\n\nRun `pnpm test:e2e tests/e2e/partner-master.spec.ts`.\n\nRun `pnpm test:e2e tests/e2e/partner-authority.spec.ts`.\n",
    );
    writeScopeTable(root, "partner-master.spec.ts,partner-authority.spec.ts");
    expect(runGate(root).status).toBe(0);

    writeScopeTable(root, "partner-master.spec.ts");
    const result = runGate(root);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(
      "docs/features/catalog-partners.md: spec partner-authority.spec.ts is named by the feature file but no screen row lists it",
    );
  });

  it("fails when a views-root file consumes a screen file with no exact row", () => {
    const root = buildFixture();
    write(root, "src/modules/catalog/views/partner/intents.ts", "export const partnerIntents = { create: 1 };\n");
    write(
      root,
      "src/modules/catalog/views/catalog-action.ts",
      'import { partnerIntents } from "./partner/intents.ts";\n\nexport const INTENTS = { ...partnerIntents };\n',
    );
    const result = runGate(root);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(
      "src/modules/catalog/views/catalog-action.ts: imports src/modules/catalog/views/partner/intents.ts",
    );
    expect(result.stderr).toContain("needs its own row selecting the full suite");
  });

  it("fails when a shared screen file's exact row drops a consumer screen's spec", () => {
    const root = buildFixture();
    write(root, "src/modules/catalog/views/partner/intents.ts", "export const partnerIntents = { create: 1 };\n");
    write(
      root,
      "src/modules/catalog/views/product/Page.tsx",
      'import { partnerIntents } from "../partner/intents.ts";\n\nexport const Page = () => partnerIntents;\n',
    );
    write(root, "tests/e2e/product-master.spec.ts", "export {};\n");
    write(
      root,
      "docs/features/catalog-products.md",
      "# Product\n\nRun `pnpm test:e2e tests/e2e/product-master.spec.ts`.\n",
    );
    const productRow = "src/modules/catalog/views/product/\tcatalog-products.md\tproduct-master.spec.ts";
    writeScopeTable(root, "partner-master.spec.ts", [
      productRow,
      "src/modules/catalog/views/partner/intents.ts\t-\tpartner-master.spec.ts,product-master.spec.ts",
    ]);
    expect(runGate(root).status).toBe(0);

    writeScopeTable(root, "partner-master.spec.ts", [
      productRow,
      "src/modules/catalog/views/partner/intents.ts\t-\tpartner-master.spec.ts",
    ]);
    const result = runGate(root);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(
      "src/modules/catalog/views/product/Page.tsx: imports src/modules/catalog/views/partner/intents.ts; its exact row drops product-master.spec.ts",
    );
  });

  it("passes when the route page imports and renders the screen's page and toolbar", async () => {
    const root = buildFixture();
    writeComposition(root);
    const result = runGate(root);
    expect(result.status).toBe(0);
    const scope = await loadScope();
    expect(scope.resolve(["src/modules/catalog/views/partner/Form.tsx"], { root }).specs).toEqual([
      "partner-master.spec.ts",
    ]);
  });
});
