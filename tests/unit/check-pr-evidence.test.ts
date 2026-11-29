import { describe, expect, it } from "vitest";

import { checkEvidence } from "../../scripts/check-pr-evidence.mjs";

function body(overrides: Record<string, string> = {}): string {
  const lines = {
    "Điều kiện đúng đã chốt": "Người dùng thấy màn hình đúng sau khi bấm nút",
    Loại: "feature",
    "Bằng chứng": "exit 0; control-v3 snapshot .audit/evidence/sales.png",
    ...overrides,
  };
  return [
    "## Bằng chứng",
    "",
    ...Object.entries(lines).map(([label, value]) => `- ${label}: ${value}`),
    "",
    "## Tương tác",
    "",
    "- [x] PR này không đổi tương tác.",
  ].join("\n");
}

describe("check-pr-evidence", () => {
  it("accepts a feature with a real artifact target", () => {
    expect(checkEvidence(body())).toEqual([]);
  });

  it("rejects a self-report with no target", () => {
    const failures = checkEvidence(
      body({ "Bằng chứng": "đã chạy pnpm check và mọi thứ đều ổn" }),
    );
    expect(failures.join("\n")).toContain("target thật");
  });

  it("requires a failing-then-passing repro for a bug fix", () => {
    const failures = checkEvidence(body({ Loại: "bug-fix" }));
    expect(failures.join("\n")).toContain("Repro trước");
    expect(failures.join("\n")).toContain("Sau");
  });

  it("accepts a bug fix with the repro pair", () => {
    const text = body({
      Loại: "bug-fix",
      "Repro trước": "pnpm test:e2e sales.spec.ts -g @S1 → fail",
      Sau: "pnpm test:e2e sales.spec.ts -g @S1 → pass, exit 0",
    });
    expect(checkEvidence(text)).toEqual([]);
  });

  it("requires a before/after number for perf", () => {
    const failures = checkEvidence(body({ Loại: "perf" }));
    expect(failures.join("\n")).toContain("Số đo");
  });

  it("requires a pin for refactor", () => {
    const failures = checkEvidence(body({ Loại: "refactor" }));
    expect(failures.join("\n")).toContain("Pin");
  });

  it("keeps the interaction review gate", () => {
    const text = body().replace(
      "- [x] PR này không đổi tương tác.",
      "- [ ] PR này đổi màn hình hoặc hành vi người dùng → đã có ảnh trước/sau, và thêm nhãn `ui-reviewed` sau khi Huy xem.",
    );
    const failures = checkEvidence(text, { ui: true });
    expect(failures.join("\n")).toContain("Trước/Sau");
  });
});
