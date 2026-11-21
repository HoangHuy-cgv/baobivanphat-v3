import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { afterAll, describe, expect, it } from "vitest";

const gate = fileURLToPath(new URL("../../scripts/check-architecture.mjs", import.meta.url));
const fixtures: string[] = [];

function buildFixture(
  alphaIndex: string,
  alphaCss = "",
  extra: Record<string, string> = {},
) {
  const root = mkdtempSync(path.join(os.tmpdir(), "arch-gate-"));
  fixtures.push(root);
  const files: Record<string, string> = {
    "src/modules/alpha/manifest.ts": `export const manifest = { name: "alpha", depends: ["beta"], ownedTables: [] } as const;`,
    "src/modules/beta/manifest.ts": `export const manifest = { name: "beta", depends: [], ownedTables: [] } as const;`,
    "src/modules/beta/public.ts": `export const beta = "beta";`,
    "src/modules/beta/public.css": `.beta-published { color: black; }\n`,
    "src/modules/beta/entry.tsx": `import "./public.css";\nexport const entry = "beta";\n`,
    "src/modules/beta/model/x.ts": `export const x = "x";\n`,
    "src/modules/beta/views/kit.css": `.beta-internal { color: black; }\n`,
    "src/modules/alpha/index.ts": alphaIndex,
    "src/modules/alpha/screens.css": alphaCss,
    ...extra,
  };
  for (const [rel, contents] of Object.entries(files)) {
    const full = path.join(root, rel);
    mkdirSync(path.dirname(full), { recursive: true });
    writeFileSync(full, contents);
  }
  return root;
}

function runGate(root: string) {
  return spawnSync(process.execPath, [gate, root], { encoding: "utf8" });
}

afterAll(() => {
  for (const root of fixtures) rmSync(root, { recursive: true, force: true });
});

describe("architecture gate stale depends edge", () => {
  it("accepts a fixture whose declared edge its code imports", () => {
    const root = buildFixture(`import { beta } from "../beta/public.ts";\nexport const alpha = beta;\n`);
    const result = runGate(root);
    expect(result.status).toBe(0);
    expect(result.stderr).toBe("");
  });

  it("rejects a fixture whose declared edge nothing imports as stale", () => {
    const root = buildFixture(`export const alpha = "alpha";\n`);
    const result = runGate(root);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('"beta"');
  });
});

describe("architecture gate public.css surface", () => {
  it("accepts a cross-module stylesheet import of the published surface", () => {
    const root = buildFixture(`export const alpha = "alpha";\n`, `@import "../beta/public.css";\n`);
    const result = runGate(root);
    expect(result.status).toBe(0);
    expect(result.stderr).toBe("");
  });

  it("rejects a cross-module stylesheet import that bypasses the published surface", () => {
    const root = buildFixture(
      `export const alpha = "alpha";\n`,
      `/* screens */\n@import "../beta/views/kit.css";\n`,
    );
    const result = runGate(root);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("beta/public.css");
    expect(result.stderr).toContain("src/modules/alpha/screens.css:2");
  });

  it("rejects the url() form of a bypassing import", () => {
    const root = buildFixture(
      `export const alpha = "alpha";\n`,
      `@import url("../beta/views/kit.css");\n`,
    );
    const result = runGate(root);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('imports "beta/views/kit.css"');
  });
});

describe("architecture gate stylesheet at-rules", () => {
  it("rejects an extensionless @use of another module's internals", () => {
    const root = buildFixture(`export const alpha = "alpha";\n`, `@use "../beta/views/kit";\n`);
    const result = runGate(root);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('imports "beta/views/kit"');
    expect(result.stderr).toContain("beta/public.css");
  });

  it("accepts an extensionless @use of the published stylesheet", () => {
    const root = buildFixture(`export const alpha = "alpha";\n`, `@use "../beta/public";\n`);
    const result = runGate(root);
    expect(result.status).toBe(0);
    expect(result.stderr).toBe("");
  });

  it("accepts a @forward of the published stylesheet", () => {
    const root = buildFixture(`export const alpha = "alpha";\n`, "", {
      "src/modules/alpha/theme.scss": `@forward "../beta/public";\n`,
    });
    const result = runGate(root);
    expect(result.status).toBe(0);
    expect(result.stderr).toBe("");
  });

  it("rejects a bypassing @use inside a .scss file", () => {
    const root = buildFixture(`export const alpha = "alpha";\n`, "", {
      "src/modules/alpha/theme.scss": `/* theme */\n@use "../beta/views/kit";\n`,
    });
    const result = runGate(root);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("src/modules/alpha/theme.scss:2");
    expect(result.stderr).toContain("beta/public.css");
  });
});

describe("architecture gate design tokens", () => {
  const PUBLISHED = `import { beta } from "../beta/public.ts";\nexport const alpha = beta;\n`;

  it("rejects a token declared in :root outside the owner", () => {
    const root = buildFixture(PUBLISHED, `:root { --probe: 1px; }\n`);
    const result = runGate(root);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('design token "--probe"');
    expect(result.stderr).toContain("src/modules/alpha/screens.css:1");
    expect(result.stderr).toContain("src/modules/platform/public.css");
  });

  it("rejects a token declared on an element selector outside the owner", () => {
    const root = buildFixture(PUBLISHED, `/* screens */\n.card { --probe: 1px; }\n`);
    const result = runGate(root);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('design token "--probe"');
    expect(result.stderr).toContain("src/modules/alpha/screens.css:2");
  });

  it("accepts reading a token and a BEM modifier", () => {
    const root = buildFixture(PUBLISHED, `.card--link:hover { color: var(--primary); }\n`);
    const result = runGate(root);
    expect(result.status).toBe(0);
    expect(result.stderr).toBe("");
  });
});

describe("architecture gate tests surface", () => {
  const PUBLISHED = `import { beta } from "../beta/public.ts";\nexport const alpha = beta;\n`;

  it("rejects a test importing another module's internals", () => {
    const root = buildFixture(PUBLISHED, "", {
      "tests/e2e/probe.spec.ts": `import "../../src/modules/beta/model/x.ts";\n`,
    });
    const result = runGate(root);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('imports "beta/model/x.ts"');
    expect(result.stderr).toContain("tests/e2e/probe.spec.ts:1");
    expect(result.stderr).not.toContain("stale");
  });

  it("accepts a test importing the published module surface", () => {
    const root = buildFixture(PUBLISHED, "", {
      "tests/e2e/probe.spec.ts": `import { beta } from "../../src/modules/beta/public.ts";\nexport const probe = beta;\n`,
    });
    const result = runGate(root);
    expect(result.status).toBe(0);
    expect(result.stderr).toBe("");
  });
});

describe("architecture gate stylesheet entry", () => {
  const PUBLISHED = `import { beta } from "../beta/public.ts";\nexport const alpha = beta;\n`;

  it("rejects a view importing its own stylesheet instead of the entry", () => {
    const root = buildFixture(PUBLISHED, "", {
      "src/modules/alpha/views/Page.tsx": `import "./page.css";\nexport const page = "page";\n`,
      "src/modules/alpha/views/page.css": `.page { color: black; }\n`,
    });
    const result = runGate(root);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("src/modules/alpha/views/Page.tsx:1");
    expect(result.stderr).toContain('imports stylesheet "./page.css"');
    expect(result.stderr).toContain("Only src/modules/alpha/entry.tsx may import a stylesheet");
  });
});

describe("architecture gate stylesheet loaded", () => {
  const PUBLISHED = `import { beta } from "../beta/public.ts";\nexport const alpha = beta;\n`;

  it("rejects a published stylesheet its entry never loads", () => {
    const root = buildFixture(PUBLISHED, "", {
      "src/modules/alpha/public.css": `.alpha-published { color: black; }\n`,
      "src/modules/alpha/entry.tsx": `export const entry = "alpha";\n`,
    });
    const result = runGate(root);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("src/modules/alpha/public.css exists");
    expect(result.stderr).toContain('does not import "./public.css"');
  });

  it("accepts a published stylesheet its entry loads once", () => {
    const root = buildFixture(PUBLISHED, "", {
      "src/modules/alpha/public.css": `@import "./views/kit.css";\n`,
      "src/modules/alpha/views/kit.css": `.alpha-kit { color: black; }\n`,
      "src/modules/alpha/entry.tsx": `import "./public.css";\nexport const entry = "alpha";\n`,
    });
    const result = runGate(root);
    expect(result.status).toBe(0);
    expect(result.stderr).toBe("");
  });
});

describe("architecture gate drawer chrome and footer hygiene", () => {
  const PUBLISHED = `import { beta } from "../beta/public.ts";\nexport const alpha = beta;\n`;

  it("rejects module CSS overriding drawer chrome selectors", () => {
    const root = buildFixture(PUBLISHED, `.drawer-header__close { color: red; }\n.button--code { color: red; }\n`);
    const result = runGate(root);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('styles drawer chrome ".drawer-header__close"');
    expect(result.stderr).toContain('styles drawer chrome ".button--code"');
  });

  it("rejects Hủy bỏ and dead drawer-footer--right in TSX views", () => {
    const root = buildFixture(PUBLISHED, "", {
      "src/modules/alpha/views/BadDrawer.tsx": `export function Bad() { return <div className="drawer-footer drawer-footer--right"><button>Hủy bỏ</button></div>; }\n`,
    });
    const result = runGate(root);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('uses "Hủy bỏ"');
    expect(result.stderr).toContain('uses dead class "drawer-footer--right"');
  });

  it("rejects action/close inside .drawer-footer while allowing it outside and handling self-closing divs", () => {
    const badRoot = buildFixture(PUBLISHED, "", {
      "src/modules/alpha/views/CloseInFooter.tsx": `export function Bad() { return <div className="drawer-footer"><button>{labelFor("action", "close")}</button></div>; }\n`,
    });
    const badResult = runGate(badRoot);
    expect(badResult.status).not.toBe(0);
    expect(badResult.stderr).toContain('action/close ("Đóng") inside .drawer-footer');

    const okRoot = buildFixture(PUBLISHED, "", {
      "src/modules/alpha/views/CleanDrawer.tsx": `export function Ok() { return <div><div className="drawer-footer"><div /><button>{labelFor("action", "cancel")}</button></div><button aria-label={labelFor("action", "close")}>x</button></div>; }\n`,
    });
    const okResult = runGate(okRoot);
    expect(okResult.status).toBe(0);
    expect(okResult.stderr).toBe("");
  });
});

describe("architecture gate no-machine-code-view", () => {
  const PUBLISHED = `import { beta } from "../beta/public.ts";\nexport const alpha = beta;\n`;

  it("rejects machine code renders in view JSX and visible props", () => {
    const root = buildFixture(PUBLISHED, "", {
      "src/modules/alpha/views/BadOrder.tsx": [
        `export function BadOrder({ order, quote }: { order: { code: string; quotationCode: string }; quote: { convertedOrderCode: string } }) {`,
        `  return (`,
        `    <div title={order.code}>`,
        `      <span>{order.code}</span>`,
        `      <span>{\`Doc \${order.quotationCode}\`}</span>`,
        `      <input placeholder={quote.convertedOrderCode} />`,
        `    </div>`,
        `  );`,
        `}`,
      ].join("\n"),
    });
    const result = runGate(root);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("src/modules/alpha/views/BadOrder.tsx:3");
    expect(result.stderr).toContain("src/modules/alpha/views/BadOrder.tsx:4");
    expect(result.stderr).toContain("src/modules/alpha/views/BadOrder.tsx:5");
    expect(result.stderr).toContain("src/modules/alpha/views/BadOrder.tsx:6");
  });

  it("allows data-testid, query helpers, and print paths with .code", () => {
    const root = buildFixture(PUBLISHED, "", {
      "src/modules/alpha/views/GoodOrder.tsx": [
        `export function GoodOrder({ rows }: { rows: { id: string; code: string; name: string }[] }) {`,
        `  const filtered = rows.filter((r) => [r.name, r.code].join("").includes("a"));`,
        `  return (`,
        `    <ul>`,
        `      {filtered.map((row) => (`,
        `        <li key={row.code} data-testid={\`row-\${row.code}\`}>{row.name}</li>`,
        `      ))}`,
        `    </ul>`,
        `  );`,
        `}`,
      ].join("\n"),
      "src/modules/alpha/views/PrintOrderPage.tsx": `export function Print({ order }: { order: { code: string } }) { return <div>{order.code}</div>; }\n`,
    });
    const result = runGate(root);
    expect(result.status).toBe(0);
    expect(result.stderr).toBe("");
  });
});

describe("architecture gate no-stt-column", () => {
  const PUBLISHED = `import { beta } from "../beta/public.ts";\nexport const alpha = beta;\n`;

  it("rejects STT ordinal headers in views", () => {
    const root = buildFixture(PUBLISHED, "", {
      "src/modules/alpha/views/SttTable.tsx": `export function SttTable() { return <table><thead><tr><th>STT</th></tr></thead></table>; }\n`,
    });
    const result = runGate(root);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("src/modules/alpha/views/SttTable.tsx:1");
    expect(result.stderr).toContain("STT ordinal column");
  });

  it("rejects STT ordinal headers written as expression or mixed case", () => {
    const root = buildFixture(PUBLISHED, "", {
      "src/modules/alpha/views/SttExprTable.tsx": `export function SttExprTable() { return <table><thead><tr><th>{"STT"}</th></tr></thead></table>; }\n`,
      "src/modules/alpha/views/SttMixedTable.tsx": `export function SttMixedTable() { return <table><thead><tr><th>Stt</th></tr></thead></table>; }\n`,
    });
    const result = runGate(root);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("src/modules/alpha/views/SttExprTable.tsx:1");
    expect(result.stderr).toContain("src/modules/alpha/views/SttMixedTable.tsx:1");
    expect(result.stderr).toContain("STT ordinal column");
  });
});

describe("architecture gate drawer-bans", () => {
  const PUBLISHED = `import { beta } from "../beta/public.ts";\nexport const alpha = beta;\n`;

  it("rejects h4, section, drawer-section, boxed classes, and nested drawer overflow-y", () => {
    const root = buildFixture(
      PUBLISHED,
      [
        `.quote-boxed-row { border: 1px solid #ccc; }`,
        `.quote-scroll { overflow-y: auto; }`,
      ].join("\n"),
      {
        "src/modules/alpha/views/BadDrawer.tsx": [
          `export function BadDrawer() {`,
          `  return (`,
          `    <section className="drawer-section">`,
          `      <h4>Title</h4>`,
          `      <div className="sales-readonly-box">Locked</div>`,
          `    </section>`,
          `  );`,
          `}`,
        ].join("\n"),
      },
    );
    const result = runGate(root);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("src/modules/alpha/views/BadDrawer.tsx:3");
    expect(result.stderr).toContain("src/modules/alpha/views/BadDrawer.tsx:4");
    expect(result.stderr).toContain("src/modules/alpha/views/BadDrawer.tsx:5");
    expect(result.stderr).toContain('declares banned boxed selector ".quote-boxed-row"');
    expect(result.stderr).toContain('adds nested drawer "overflow-y: auto"');
  });

  it("allows flat drawer divs, page-level catalog sections, and table scroll wrappers", () => {
    const root = buildFixture(
      PUBLISHED,
      [
        `.page--sales .catalog-section .table-wrap--scroll { overflow-y: auto; }`,
        `.drawer-view__body { overflow-y: auto; }`,
      ].join("\n"),
      {
        "src/modules/alpha/views/PageFrame.tsx": [
          `export function PageFrame({ Drawer }: { Drawer: (p: { children: unknown }) => unknown }) {`,
          `  return (`,
          `    <section className="catalog-section">`,
          `      <Drawer><div className="sales-details">Clean</div></Drawer>`,
          `    </section>`,
          `  );`,
          `}`,
        ].join("\n"),
      },
    );
    const result = runGate(root);
    expect(result.status).toBe(0);
    expect(result.stderr).toBe("");
  });
});

describe("architecture gate root-module-discovery", () => {
  const PUBLISHED = `import { beta } from "../beta/public.ts";\nexport const alpha = beta;\n`;
  const DISCOVERY = `const modules = import.meta.glob("../src/modules/*/routes.ts", { eager: true });\nexport default modules;\n`;

  it("rejects a manual module import in api/index.ts", () => {
    const root = buildFixture(PUBLISHED, "", {
      "api/index.ts": `${DISCOVERY}import { x } from "../src/modules/beta/model/x.ts";\nexport const probe = x;\n`,
    });
    const result = runGate(root);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("api/index.ts");
    expect(result.stderr).toContain('registers module "src/modules/beta/model/x.ts"');
  });

  it("rejects a manual module import in app/main.tsx", () => {
    const root = buildFixture(PUBLISHED, "", {
      "app/main.tsx": `${DISCOVERY}export { x } from "../src/modules/beta/model/x.ts";\n`,
    });
    const result = runGate(root);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("app/main.tsx");
    expect(result.stderr).toContain('registers module "src/modules/beta/model/x.ts"');
  });

  it("rejects a root file with no import.meta.glob", () => {
    const root = buildFixture(PUBLISHED, "", {
      "api/index.ts": `import { beta } from "../src/modules/platform/public.ts";\nexport default beta;\n`,
    });
    const result = runGate(root);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("does not discover modules with import.meta.glob");
  });

  it("accepts a root file that discovers modules with import.meta.glob", () => {
    const root = buildFixture(PUBLISHED, "", {
      "api/index.ts": `${DISCOVERY}import { beta } from "../src/modules/platform/public.ts";\nexport const probe = beta;\n`,
      "app/main.tsx": `${DISCOVERY}import { beta } from "../src/modules/platform/public.ts";\nimport "../src/modules/platform/public.css";\nexport const probe = beta;\n`,
    });
    const result = runGate(root);
    expect(result.status).toBe(0);
    expect(result.stderr).toBe("");
  });
});

describe("architecture gate shared-drawer-print", () => {
  const PUBLISHED = `import { beta } from "../beta/public.ts";\nexport const alpha = beta;\n`;

  it("rejects a custom print button in a drawer view", () => {
    const root = buildFixture(PUBLISHED, "", {
      "src/modules/alpha/views/CustomPrint.tsx": `export function CustomPrint() { return <Drawer onClose={() => {}}><button className="sales-print">In</button></Drawer>; }\n`,
    });
    const result = runGate(root);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("src/modules/alpha/views/CustomPrint.tsx:1");
    expect(result.stderr).toContain("renders a custom print button");
  });

  it("rejects a direct window.print button in a drawer", () => {
    const root = buildFixture(PUBLISHED, "", {
      "src/modules/alpha/views/DirectPrint.tsx": `export function DirectPrint() { return <Drawer onClose={() => {}}><button onClick={() => window.print()}>In</button></Drawer>; }\n`,
    });
    const result = runGate(root);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("calls window.print outside a <Drawer onPrint> prop");
  });

  it("accepts onPrint passed to the shared Drawer", () => {
    const root = buildFixture(PUBLISHED, "", {
      "src/modules/alpha/views/SharedPrint.tsx": `export function SharedPrint() { return <Drawer onPrint={() => window.print()} onClose={() => {}}><div>Body</div></Drawer>; }\n`,
      "src/modules/alpha/views/ConditionalPrint.tsx": `export function ConditionalPrint({ ready }: { ready: boolean }) { return <Drawer onPrint={ready ? () => window.print() : undefined} onClose={() => {}}><div>Body</div></Drawer>; }\n`,
    });
    const result = runGate(root);
    expect(result.status).toBe(0);
    expect(result.stderr).toBe("");
  });
});

describe("architecture gate cloudflare-checkout-state", () => {
  const PUBLISHED = `import { beta } from "../beta/public.ts";\nexport const alpha = beta;\n`;

  it("rejects a .gitignore that does not ignore .cloudflare/", () => {
    const root = buildFixture(PUBLISHED, "", {
      ".gitignore": "node_modules/\n",
      ".cloudflare/state/miniflare/x.sqlite": "x",
    });
    const result = runGate(root);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("does not ignore .cloudflare/");
  });

  it("rejects a tracked file under .cloudflare/", () => {
    const root = buildFixture(PUBLISHED, "", {
      ".gitignore": ".cloudflare/\n",
      ".cloudflare/state/miniflare/x.sqlite": "x",
    });
    spawnSync("git", ["init", "-q"], { cwd: root });
    spawnSync("git", ["add", "-f", ".cloudflare/state/miniflare/x.sqlite"], { cwd: root });
    const result = runGate(root);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain(".cloudflare/");
    expect(result.stderr).toContain("stays untracked");
  });

  it("accepts an ignored, untracked .cloudflare/", () => {
    const root = buildFixture(PUBLISHED, "", {
      ".gitignore": ".cloudflare/\n",
      ".cloudflare/state/miniflare/x.sqlite": "x",
    });
    const result = runGate(root);
    expect(result.status).toBe(0);
    expect(result.stderr).toBe("");
  });
});

describe("architecture gate column-alignment-parity", () => {
  const PUBLISHED = `import { beta } from "../beta/public.ts";\nexport const alpha = beta;\n`;

  it("rejects inline textAlign on a table header", () => {
    const root = buildFixture(PUBLISHED, "", {
      "src/modules/alpha/views/InlineTh.tsx": `export function InlineTh() { return <table><thead><tr><th style={{ textAlign: "center" }}>Name</th></tr></thead><tbody><tr><td>A</td></tr></tbody></table>; }\n`,
    });
    const result = runGate(root);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("src/modules/alpha/views/InlineTh.tsx:1");
    expect(result.stderr).toContain("uses inline textAlign on a table cell");
  });

  it("rejects inline textAlign on a table cell", () => {
    const root = buildFixture(PUBLISHED, "", {
      "src/modules/alpha/views/InlineTd.tsx": `export function InlineTd() { return <table><thead><tr><th>Name</th></tr></thead><tbody><tr><td style={{ textAlign: "right" }}>A</td></tr></tbody></table>; }\n`,
    });
    const result = runGate(root);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("src/modules/alpha/views/InlineTd.tsx:1");
    expect(result.stderr).toContain("uses inline textAlign on a table cell");
  });

  it("rejects a column alignment mismatch in CatalogTable", () => {
    const root = buildFixture(PUBLISHED, "", {
      "src/modules/alpha/views/MismatchCatalog.tsx": `export function MismatchCatalog() { return <CatalogTable testId="mismatch" headers={[<th>Name</th>, <th className="num">Price</th>]}><tr><td>Item</td><td className="center">100</td></tr></CatalogTable>; }\n`,
    });
    const result = runGate(root);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("src/modules/alpha/views/MismatchCatalog.tsx:1");
    expect(result.stderr).toContain("column 2 cell alignment");
  });

  it("rejects a column alignment mismatch in a standard table", () => {
    const root = buildFixture(PUBLISHED, "", {
      "src/modules/alpha/views/MismatchTable.tsx": `export function MismatchTable() { return <table><thead><tr><th>Name</th><th className="num">Price</th></tr></thead><tbody><tr><td>Item</td><td>100</td></tr></tbody></table>; }\n`,
    });
    const result = runGate(root);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("src/modules/alpha/views/MismatchTable.tsx:1");
    expect(result.stderr).toContain("column 2 cell alignment");
  });

  it("accepts aligned tables with matching column classes and skips colspan rows", () => {
    const root = buildFixture(PUBLISHED, "", {
      "src/modules/alpha/views/AlignedTable.tsx": `export function AlignedTable() { return <table><thead><tr><th>Name</th><th className="num">Price</th><th className="center">Status</th></tr></thead><tbody><tr><td>Item</td><td className="num">100</td><td className="center">OK</td></tr><tr><td colSpan={3}>Empty</td></tr></tbody></table>; }\n`,
      "src/modules/alpha/views/AlignedCatalog.tsx": `export function AlignedCatalog() { return <CatalogTable testId="aligned" headers={[<th>Name</th>, <th className="num">Price</th>, <th className="center">Status</th>]}><tr><td>Item</td><td className="num">100</td><td className="center">OK</td></tr></CatalogTable>; }\n`,
    });
    const result = runGate(root);
    expect(result.status).toBe(0);
    expect(result.stderr).toBe("");
  });
});
