import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

const eslint = new ESLint();

async function ruleIds(code, filePath) {
  const [result] = await eslint.lintText(code, { filePath });
  return result.messages.map((message) => message.ruleId);
}

describe("lint guardrails fire", () => {
  it("rejects a narrative comment and allows one that cites a business section", async () => {
    const banned = await ruleIds(
      "export const a = 1;\n// this used to live in v2\nexport const b = 2;\n",
      "src/modules/catalog/model/fixture.ts",
    );
    expect(banned).toContain("house/no-comments");

    const cited = await ruleIds(
      "// flow.md §2 owns the quantity ledger\nexport const a = 1;\n",
      "src/modules/catalog/model/fixture.ts",
    );
    expect(cited).toEqual([]);
  });

  it("rejects the useEffect import and call", async () => {
    const ids = await ruleIds(
      'import { useEffect } from "react";\nexport function f() { useEffect(() => {}, []); }\n',
      "src/modules/catalog/views/fixture.tsx",
    );
    expect(ids.filter((id) => id === "no-restricted-syntax").length).toBeGreaterThanOrEqual(2);
  });

  it("rejects process.env in browser code", async () => {
    const ids = await ruleIds(
      "export const key = process.env.SECRET;\n",
      "src/modules/catalog/views/fixture.ts",
    );
    expect(ids).toContain("no-restricted-properties");
  });
});
