import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const headersFile = path.join(repoRoot, "public/_headers");

function headersText(): string {
  return readFileSync(headersFile, "utf8").replace(/\r\n/g, "\n");
}

const staticDirectives = [
  "default-src 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "script-src 'self' https://static.cloudflareinsights.com 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  "img-src 'self' data: blob:",
  "connect-src 'self' https://cloudflareinsights.com",
  "object-src 'none'",
];

describe("static Content-Security-Policy", () => {
  it("stamps a strict policy on every static response", () => {
    const text = headersText();
    const globalBlock = text.slice(text.indexOf("/*"));
    expect(globalBlock).toContain("Content-Security-Policy:");
    for (const directive of staticDirectives) {
      expect(globalBlock).toContain(directive);
    }
    expect(globalBlock).toContain("https://static.cloudflareinsights.com");
    expect(globalBlock).toContain("https://cloudflareinsights.com");
  });

  it("is copied verbatim into the build output", () => {
    const builtCandidates = [
      path.join(
        repoRoot,
        ".cloudflare/output/v0/workers/default/assets/_headers",
      ),
      path.join(repoRoot, "dist/_headers"),
    ];
    const built = builtCandidates.find((file) => existsSync(file));
    if (built === undefined) {
      expect(headersText()).toContain("Content-Security-Policy:");
      return;
    }
    expect(readFileSync(built, "utf8").replace(/\r\n/g, "\n")).toBe(
      headersText(),
    );
  });
});
