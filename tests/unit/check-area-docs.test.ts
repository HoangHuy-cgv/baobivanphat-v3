import { describe, expect, it } from "vitest";

import { checkAreaDocs } from "../../scripts/check-area-docs.mjs";

describe("check-area-docs", () => {
  it("passes when only the instruction file changed", () => {
    expect(checkAreaDocs(["src/modules/AGENTS.md"])).toEqual([]);
  });

  it("fails when module code changed without the instruction file", () => {
    const failures = checkAreaDocs(["src/modules/sales/views/QuotationFrame.tsx"]);
    expect(failures.join("\n")).toContain("src/modules/AGENTS.md");
  });

  it("passes when module code changed with the instruction file", () => {
    expect(
      checkAreaDocs(["src/modules/sales/views/QuotationFrame.tsx", "src/modules/AGENTS.md"]),
    ).toEqual([]);
  });

  it("ignores proof logs under docs/proof/", () => {
    expect(checkAreaDocs(["docs/proof/token-cleanup/check.log"])).toEqual([]);
  });

  it("fails when a rule doc changed without the docs instruction file", () => {
    const failures = checkAreaDocs(["docs/business/flow.md"]);
    expect(failures.join("\n")).toContain("docs/AGENTS.md");
  });

  it("passes for files outside every watched area", () => {
    expect(checkAreaDocs(["scripts/check.mjs", "AGENTS.md"])).toEqual([]);
  });
});
