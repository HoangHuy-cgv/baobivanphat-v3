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

  it("rejects a foreign-repo CI run URL", () => {
    const failures = checkEvidence(
      body({ "Bằng chứng": "https://github.com/other/repo/actions/runs/123 head abcdef1" }),
    );
    expect(failures.join("\n")).toContain("ngoài repo");
  });

  it("rejects a foreign host URL even next to a valid artifact path", () => {
    const failures = checkEvidence(
      body({
        "Bằng chứng":
          "control-v3 snapshot .audit/evidence/sales.png, xem thêm https://example.com/report",
      }),
    );
    expect(failures.join("\n")).toContain("ngoài repo");
  });

  it("rejects a same-repo CI run URL without a SHA", () => {
    const failures = checkEvidence(
      body({
        "Bằng chứng":
          "pnpm check exit 0, https://github.com/HoangHuy-cgv/baobivanphat-v3/actions/runs/46807319852",
      }),
    );
    expect(failures.join("\n")).toContain("thiếu head SHA");
  });

  it("rejects a CI run URL whose SHA mismatches PR_HEAD_SHA", () => {
    const text = body({
      "Bằng chứng":
        "vitest run, https://github.com/HoangHuy-cgv/baobivanphat-v3/actions/runs/46807319852 head deadbee",
    });
    const failures = checkEvidence(text, { headSha: "abcdef1234567890" });
    expect(failures.join("\n")).toContain("không khớp PR_HEAD_SHA");
  });

  it("rejects a red CI run when the inspector is active", () => {
    const text = body({
      "Bằng chứng":
        "vitest run, https://github.com/HoangHuy-cgv/baobivanphat-v3/actions/runs/46807319852 head abcdef1",
    });
    const failures = checkEvidence(text, {
      headSha: "abcdef1",
      runInspector: () => ({ conclusion: "failure", headSha: "abcdef1" }),
    });
    expect(failures.join("\n")).toContain("chưa success");
  });

  it("rejects a CI run the inspector cannot open", () => {
    const text = body({
      "Bằng chứng":
        "vitest run, https://github.com/HoangHuy-cgv/baobivanphat-v3/actions/runs/1 head abcdef1",
    });
    const failures = checkEvidence(text, {
      headSha: "abcdef1",
      runInspector: () => {
        throw new Error("not found");
      },
    });
    expect(failures.join("\n")).toContain("không mở được");
  });

  it("accepts a green same-repo CI run matching PR_HEAD_SHA", () => {
    const text = body({
      "Bằng chứng":
        "vitest run, https://github.com/HoangHuy-cgv/baobivanphat-v3/actions/runs/46807319852 head abcdef1",
    });
    expect(
      checkEvidence(text, {
        headSha: "abcdef1",
        runInspector: () => ({ conclusion: "success", headSha: "abcdef1" }),
      }),
    ).toEqual([]);
  });

  it("falls back to format-only check without an inspector", () => {
    const saved = process.env.GH_TOKEN;
    delete process.env.GH_TOKEN;
    try {
      const text = body({
        "Bằng chứng":
          "vitest run, https://github.com/HoangHuy-cgv/baobivanphat-v3/actions/runs/46807319852 head abcdef1",
      });
      expect(checkEvidence(text, { headSha: "abcdef1" })).toEqual([]);
    } finally {
      if (saved !== undefined) process.env.GH_TOKEN = saved;
    }
  });

  it("accepts artifact paths under each allowed root", () => {
    for (const target of [
      ".audit/evidence/sales.png",
      "/srv/dev/artifacts/ci-merge-rerun/proof.md",
      "Shared/artifacts/proof.md",
    ]) {
      expect(checkEvidence(body({ "Bằng chứng": `pnpm check exit 0, ${target}` }))).toEqual([]);
    }
  });

  it("rejects a bare exit code with no artifact path or CI run", () => {
    const failures = checkEvidence(body({ "Bằng chứng": "pnpm check exit 0" }));
    expect(failures.join("\n")).toContain("target thật");
  });
});
