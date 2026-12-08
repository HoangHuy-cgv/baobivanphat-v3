import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "../..");

function readSource(relative: string): string {
  return readFileSync(path.join(root, relative), "utf8");
}

function devSessionPositions(source: string): number[] {
  const needle = "/api/dev/session";
  const positions: number[] = [];
  let from = 0;
  while (true) {
    const index = source.indexOf(needle, from);
    if (index === -1) return positions;
    positions.push(index);
    from = index + needle.length;
  }
}

function expectDevGated(relative: string): void {
  const source = readSource(relative);
  const positions = devSessionPositions(source);
  expect(
    positions.length,
    `${relative} should keep its dev-session call site`,
  ).toBeGreaterThan(0);
  for (const index of positions) {
    const guardWindow = source.slice(Math.max(0, index - 200), index);
    expect(
      guardWindow.includes("import.meta.env.DEV"),
      `${relative} calls /api/dev/session without an import.meta.env.DEV guard`,
    ).toBe(true);
  }
}

function listJsFiles(dir: string): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) found.push(...listJsFiles(full));
    else if (full.endsWith(".js")) found.push(full);
  }
  return found;
}

const clientAssetsDir = path.join(
  root,
  ".cloudflare/output/v0/workers/default/assets",
);

describe("production skips POST /api/dev/session", () => {
  it("gates the main.tsx dev-session warmup behind import.meta.env.DEV", () => {
    expectDevGated("app/main.tsx");
  });

  it("gates the shellLoader 401 dev-session retry behind import.meta.env.DEV", () => {
    expectDevGated("src/modules/access/views/ShellLayout.tsx");
  });

  describe.runIf(existsSync(clientAssetsDir))(
    "production client bundle",
    () => {
      it("contains no /api/dev/session call", () => {
        const files = listJsFiles(clientAssetsDir);
        expect(files.length, "expected built client js assets").toBeGreaterThan(
          0,
        );
        for (const file of files) {
          expect(
            readFileSync(file, "utf8"),
            path.relative(root, file),
          ).not.toContain("/api/dev/session");
        }
      });
    },
  );
});
